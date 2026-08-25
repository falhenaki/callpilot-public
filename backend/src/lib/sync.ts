import { InvokeCommand, LambdaClient } from "@aws-sdk/client-lambda";
import { chargeCall, getAccount } from "./accounts";
import { getCallsForTask, updateCall, updateTaskIfStatus } from "./ddb";
import { getConversation } from "./elevenlabs";
import { hasSpeech } from "./transcript";
import { TERMINAL_CALL_STATUSES, type Call, type Task, type TranscriptTurn } from "./types";

const lambda = new LambdaClient({});

// An unanswered call rings ~30–60s then stops; if it hasn't connected after
// this, treat it as no-answer. STUCK is a safety net past the 10-min agent cap.
const NO_ANSWER_SECS = 90;
const STUCK_SECS = 660;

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
  // Same rule as the post-call webhook: with no account record we can't tell
  // comped from billable, so leave the call uncharged (and the once-only guard
  // unspent) rather than bill a phantom account.
  const canCharge = account !== null;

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
                ...(hasSpeech(conv.transcript) ? {} : { error: "Call did not complete." }),
              });
              if (canCharge) {
                await chargeCall(task.userId, task.taskId, call.callId, conv.durationSecs, comped);
              }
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
            ...(conv.failed && !hasSpeech(conv.transcript)
              ? { error: "Call was not answered or failed" }
              : {}),
          });
          if (canCharge) {
            await chargeCall(task.userId, task.taskId, call.callId, conv.durationSecs, comped);
          }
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
