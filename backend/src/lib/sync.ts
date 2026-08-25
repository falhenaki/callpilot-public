import { InvokeCommand, LambdaClient } from "@aws-sdk/client-lambda";
import { chargeCall, chargePendingMarker, getAccount } from "./accounts";
import {
  getCallsForTask,
  getTask,
  updateCall,
  updateTaskIfStatus,
  writeOffChargePending,
} from "./ddb";
import { getConversation } from "./elevenlabs";
import { hasSpeech } from "./transcript";
import { TERMINAL_CALL_STATUSES, type Call, type Task, type TranscriptTurn } from "./types";

const lambda = new LambdaClient({});

// An unanswered call rings ~30–60s then stops; if it hasn't connected after
// this, treat it as no-answer. STUCK is a safety net past the 10-min agent cap.
const NO_ANSWER_SECS = 90;
const STUCK_SECS = 660;

// How long a charge stays retryable. Past this the account it belongs to either
// exists or never will, and an item that can never settle would otherwise sit in
// the sweep's scan forever.
const CHARGE_RETRY_WINDOW_MS = 24 * 60 * 60 * 1000;

// The pending set is unbounded (a bad deploy can strand a whole batch), and each
// retry is a transaction plus two reads, so fan out a few at a time rather than
// all at once — the sweep shares its table capacity with live calls.
const CHARGE_RETRY_CONCURRENCY = 5;

export interface ReconcileResult {
  changed: boolean;
  /** Partial transcripts for calls still in progress, keyed by callId (live view). */
  live: Record<string, TranscriptTurn[]>;
}

/**
 * Reconcile a task's in-flight calls against ElevenLabs. Completed calls get
 * their transcript/summary stored, are marked done, and have their billable
 * duration deducted from the account (once, via `chargeCall`). In-progress
 * calls return their partial transcript for a live view. When every call is
 * terminal, report generation is kicked off. Safe to run on every poll.
 */
export async function reconcileTask(task: Task, calls: Call[]): Promise<ReconcileResult> {
  if (task.status !== "calling") return { changed: false, live: {} };

  const account = await getAccount(task.userId);
  const comped = account?.comped ?? false;

  let changed = false;
  const live: Record<string, TranscriptTurn[]> = {};

  await Promise.all(
    calls
      .filter((c) => c.status === "calling" && c.conversationId)
      .map(async (call) => {
        try {
          const conv = await getConversation(call.conversationId!);
          if (!conv) return;

          if (!conv.terminal) {
            const baseline = call.startedAt ?? call.createdAt;
            const elapsed = baseline ? (Date.now() - new Date(baseline).getTime()) / 1000 : 0;
            // Unanswered calls sit in "initiated" forever — fail them after a ring window.
            if (!conv.connected && elapsed > NO_ANSWER_SECS) {
              await updateCall(task.taskId, call.callId, {
                status: "failed",
                error: "No answer — the call wasn't picked up.",
                durationSecs: 0,
              });
              changed = true;
              return;
            }
            // Safety net: a connected call stuck non-terminal far past the cap.
            if (elapsed > STUCK_SECS) {
              await updateCall(task.taskId, call.callId, {
                status: hasSpeech(conv.transcript) ? "completed" : "failed",
                transcript: conv.transcript,
                summary: conv.summary,
                durationSecs: conv.durationSecs,
                ...chargePendingMarker(conv.durationSecs, comped),
                ...(hasSpeech(conv.transcript) ? {} : { error: "Call did not complete." }),
              });
              await chargeCall(task.userId, task.taskId, call.callId, conv.durationSecs, comped);
              changed = true;
              return;
            }
            live[call.callId] = conv.transcript;
            return;
          }
          await updateCall(task.taskId, call.callId, {
            status: conv.failed ? "failed" : "completed",
            transcript: conv.transcript,
            summary: conv.summary,
            durationSecs: conv.durationSecs,
            ...chargePendingMarker(conv.durationSecs, comped),
            ...(conv.failed && !hasSpeech(conv.transcript)
              ? { error: "Call was not answered or failed" }
              : {}),
          });
          await chargeCall(task.userId, task.taskId, call.callId, conv.durationSecs, comped);
          changed = true;
        } catch (err) {
          console.error(`reconcile: call ${call.callId} failed`, err);
        }
      }),
  );

  if (changed) {
    const fresh = await getCallsForTask(task.taskId);
    const allDone = fresh.every((c) => TERMINAL_CALL_STATUSES.includes(c.status));
    if (allDone) {
      const transitioned = await updateTaskIfStatus(task.taskId, "calling", {
        status: "generating_report",
      });
      if (transitioned) {
        await lambda.send(
          new InvokeCommand({
            FunctionName: process.env.REPORT_FUNCTION_NAME,
            InvocationType: "Event",
            Payload: JSON.stringify({ taskId: task.taskId }),
          }),
        );
      }
    }
  }

  return { changed, live };
}

/**
 * Retry calls whose charge never settled — the deduction failed, or the account
 * wasn't readable when the call finished. Charging is transactional and guarded
 * by the call item itself, so a retry after an ambiguous failure either charges
 * a call that was never charged or is refused; it can't double-charge. Driven by
 * the sweep, which is what makes a terminal-but-unbilled call recoverable.
 * Retries are bounded by CHARGE_RETRY_WINDOW_MS so a charge that can never
 * settle is dropped loudly instead of being retried every minute forever.
 */
export async function chargePendingCalls(calls: Call[]): Promise<void> {
  const queue = [...calls];
  const workers = Math.min(CHARGE_RETRY_CONCURRENCY, queue.length);
  await Promise.all(
    Array.from({ length: workers }, async () => {
      for (let call = queue.shift(); call; call = queue.shift()) {
        await settlePendingCall(call);
      }
    }),
  );
}

async function settlePendingCall(call: Call): Promise<void> {
  try {
    const owedSince = new Date(call.updatedAt).getTime();
    if (Date.now() - owedSince > CHARGE_RETRY_WINDOW_MS) {
      // Forfeited revenue: alarmed on this literal, and stamped on the call
      // item by writeOffChargePending so it can be found again afterwards.
      console.error(
        `sweep: BILLING WRITE-OFF — giving up on the charge for call ${call.callId} ` +
          `(task ${call.taskId}), ${call.durationSecs ?? 0}s owed since ${call.updatedAt}`,
      );
      await writeOffChargePending(call.taskId, call.callId);
      return;
    }
    const task = await getTask(call.taskId);
    if (!task) return;
    const account = await getAccount(task.userId);
    const result = await chargeCall(
      task.userId,
      call.taskId,
      call.callId,
      call.durationSecs,
      account?.comped ?? false,
    );
    if (result === "charged") {
      console.log(`sweep: charged pending call ${call.callId} (task ${call.taskId})`);
    }
  } catch (err) {
    console.error(`sweep: pending charge failed for ${call.callId}`, err);
  }
}
