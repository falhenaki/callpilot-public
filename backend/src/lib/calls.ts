import { InvokeCommand, LambdaClient } from "@aws-sdk/client-lambda";
import { getAccount, secondsRemaining } from "./accounts";
import {
  acquireCallSlot,
  failUndialledCall,
  getCallSlotHolders,
  getCallsForTask,
  getTask,
  listQueuedCalls,
  releaseCallSlot,
  updateCall,
  updateCallIfStatus,
  updateTask,
  updateTaskIfStatus,
} from "./ddb";
import {
  ProviderCapacityError,
  sipTrunkAvailable,
  startOutboundCall,
  type TelephonyProvider,
} from "./elevenlabs";
import { userMessage } from "./errors";
import { TERMINAL_CALL_STATUSES, type Call, type Task } from "./types";

const lambda = new LambdaClient({});

function substitute(template: string, businessName: string): string {
  return template.replaceAll("{{business_name}}", businessName);
}

// Hard ceiling per call (also bounded by the agent's own max_duration).
const MAX_CALL_SECONDS = 600;
const MIN_CALL_SECONDS = 20;

const COULD_NOT_CONNECT = "We couldn't connect this call. Please try again.";
const OUT_OF_MINUTES = "You're out of call minutes. Top up on the Billing page.";

// How many times a call the provider turned away for capacity goes back in the
// queue before it is failed. Each retry waits for the next drain (a call ending
// or the every-minute sweep), so this is minutes of patience, not a tight loop.
const MAX_DIAL_ATTEMPTS = 8;

// Each further call of a task queues as if it had arrived this much later than
// the one before it. A 10-call task therefore spreads over five minutes of
// queue, and a single call from someone else slots in after that task's first
// call or two instead of behind all ten. Keys are still timestamps, so nothing
// waits forever: every queued call eventually becomes the oldest.
const FAIRNESS_STEP_MS = 30_000;

// One page of the queue per round; a run can place at most `cap` calls.
const QUEUE_PAGE = 50;
const MAX_DISPATCH_ROUNDS = 5;

// A slot whose call is not in flight is leaked once it is older than this — long
// enough to cover the gap between taking a slot and the call showing up as
// `calling` in the (eventually consistent) in-flight index.
const SLOT_ORPHAN_GRACE_MS = 2 * 60_000;
// No call outlives the agent's 600s cap plus reconciliation's stuck-call net, so
// a slot this old is leaked whatever the index says.
const SLOT_MAX_AGE_MS = 20 * 60_000;
// A call claimed for dialling gets its conversation id within seconds.
const UNDIALLED_GRACE_MS = 2 * 60_000;

/** Sort key for the dial queue: earlier sorts first. See FAIRNESS_STEP_MS. */
export function queueKey(enqueuedAtMs: number, positionInTask: number, callId: string): string {
  const at = enqueuedAtMs + positionInTask * FAIRNESS_STEP_MS;
  return `${String(at).padStart(15, "0")}#${callId}`;
}

/**
 * Pick the telephony path for a task's calls: always the SIP trunk.
 *
 * Keypad presses only reach the far end over the trunk. On Twilio Native
 * `play_keypad_touch_tone` returns `play_dtmf_success` while the IVR sits
 * unresponsive (A/B verified — see internal notes), so a
 * menu-guarded number is simply unreachable there.
 *
 * This used to route on `plan.expectsPhoneMenu`, a per-task guess by the
 * planner. The guess was wrong often enough to strand real calls on the path
 * that cannot navigate a menu — clinics and small practices read as "direct
 * line" and then answered with an IVR — so the guess is gone and everything
 * takes the trunk.
 *
 * The trade-off: a trunk call has no provider hangup API (see `endLiveCall`),
 * so neither `sweepCalls` nor the user's Cancel button can force-end one; it
 * runs to the agent's own 600s cap. The agent's own `end_call` tool does work
 * on the trunk (verified — internal notes), so an ordinary call
 * still ends when the conversation does. What is lost is only the server-side
 * backstop, and an unnavigable call was going to burn its budget anyway.
 */
export function chooseProvider(): TelephonyProvider {
  if (!sipTrunkAvailable()) {
    console.warn(
      "launchTaskCalls: no SIP trunk configured (ELEVENLABS_SIP_PHONE_NUMBER_ID); falling " +
        "back to Twilio, where keypad presses will not reach the far end",
    );
    return "twilio";
  }
  return "sip_trunk";
}

/**
 * Queue the calls of a planned task and dial as many as there are free slots
 * for. The rest stay `queued` and are dialled by `dispatchQueuedCalls` as slots
 * free up — the provider allows only so many concurrent calls, and anything
 * dialled past that is rejected outright (2026-10-06: 131 of 180 calls lost).
 * Quota is charged by actual duration when each call completes — not here.
 */
export async function launchTaskCalls(task: Task): Promise<void> {
  if (!task.plan) throw new Error("launchTaskCalls: task has no plan");

  const calls = await getCallsForTask(task.taskId);
  const pending = calls.filter((c) => c.status === "pending");
  if (pending.length === 0) return;

  const account = await getAccount(task.userId);
  const comped = account?.comped ?? false;
  const remaining = account ? secondsRemaining(account) : 0;
  if (account && !comped && remaining < MIN_CALL_SECONDS) {
    await updateTask(task.taskId, { status: "failed", error: OUT_OF_MINUTES });
    return;
  }

  // The task is `calling` before any of its calls is visible in the queue: a
  // dispatcher already running elsewhere may read them the instant they land.
  await updateTask(task.taskId, { status: "calling" });

  const now = Date.now();
  const queuedAt = new Date(now).toISOString();
  const queued: Call[] = [];
  await Promise.all(
    pending.map(async (call, i) => {
      const attrs = { status: "queued" as const, queuedAt, queueKey: queueKey(now, i, call.callId) };
      // Conditional, so a second launch of the same task cannot re-queue a
      // call the first one has already dialled.
      if (await updateCallIfStatus(task.taskId, call.callId, "pending", attrs)) {
        queued.push({ ...call, ...attrs });
      }
    }),
  );

  try {
    // The queue index is eventually consistent, so hand over the calls just
    // written rather than rely on reading them back.
    await dispatchQueuedCalls({ hint: queued });
  } catch (err) {
    // The calls are safely queued; the sweep drains them within a minute.
    console.error(`launchTaskCalls: dispatch failed for task ${task.taskId}`, err);
  }
}

export interface DispatchOptions {
  /** Queued calls the caller already knows about (merged with the queue read). */
  hint?: Call[];
  /**
   * Stop after this many dial attempts, successful or not — for callers on a
   * short timeout: a failed attempt can take as long as a good one.
   */
  maxAttempts?: number;
}

/**
 * Drain the dial queue: take queued calls in order and dial each one that can
 * get a slot, stopping at the cap. Runs when a task launches, when a call ends
 * (`elevenLabsWebhook`) and every minute (`sweepCalls`); any number of these may
 * run at once — the slot is the lock. Returns how many calls were dialled.
 */
export async function dispatchQueuedCalls(opts: DispatchOptions = {}): Promise<number> {
  const maxAttempts = opts.maxAttempts ?? Number.POSITIVE_INFINITY;
  const seen = new Set<string>();
  let hint = opts.hint ?? [];
  let dialled = 0;
  let attempts = 0;

  for (let round = 0; round < MAX_DISPATCH_ROUNDS; round++) {
    const byId = new Map<string, Call>();
    for (const call of [...hint, ...(await listQueuedCalls(QUEUE_PAGE))]) {
      if (!seen.has(call.callId)) byId.set(call.callId, call);
    }
    hint = [];
    const page = [...byId.values()].sort((a, b) => (a.queueKey ?? "").localeCompare(b.queueKey ?? ""));
    if (page.length === 0) break;

    for (const call of page) {
      if (attempts >= maxAttempts) return dialled;
      seen.add(call.callId);
      const claim = await acquireCallSlot(call.callId);
      if (claim === "full") return dialled;
      if (claim === "held") continue;
      attempts += 1;
      const outcome = await dialQueuedCall(call);
      if (outcome === "dialled") dialled += 1;
      // The provider is fuller than our own count says — stop rather than burn
      // the retries of every call behind this one.
      if (outcome === "provider_full") return dialled;
    }
  }
  return dialled;
}

type DialOutcome = "dialled" | "failed" | "skipped" | "provider_full";

/** Dial one queued call. The caller has already taken its slot. */
async function dialQueuedCall(call: Call): Promise<DialOutcome> {
  const { taskId, callId } = call;
  let claimed = false;
  try {
    const task = await getTask(taskId);
    if (task?.status === "planning") {
      // Read before its launch finished marking it `calling` — not ours to
      // fail. Leave it queued; the next run dials it.
      await releaseCallSlot(callId);
      return "skipped";
    }
    if (!task?.plan || task.status !== "calling") {
      return (await failQueuedCall(call, "queued", COULD_NOT_CONNECT)) ? "failed" : "skipped";
    }

    // Budgeted now, not at launch: a queued call may be dialled minutes later,
    // after its siblings have spent part of the balance.
    const account = await getAccount(task.userId);
    const comped = account?.comped ?? false;
    const remaining = account ? secondsRemaining(account) : 0;
    if (account && !comped && remaining < MIN_CALL_SECONDS) {
      return (await failQueuedCall(call, "queued", OUT_OF_MINUTES)) ? "failed" : "skipped";
    }
    // Split what is spendable across the task's calls that have yet to finish,
    // so they can't collectively overspend. Spendable is the account balance,
    // further capped by what is left of the user's per-task budget if set.
    const siblings = await getCallsForTask(taskId);
    const open = siblings.filter((c) => !TERMINAL_CALL_STATUSES.includes(c.status)).length || 1;
    const used = siblings.reduce((sum, c) => sum + (c.durationSecs ?? 0), 0);
    const spendable =
      task.budgetSecs != null ? Math.min(remaining, Math.max(0, task.budgetSecs - used)) : remaining;
    const budgetSecs = comped ? undefined : Math.min(MAX_CALL_SECONDS, Math.floor(spendable / open));
    const provider = chooseProvider();

    // Claim before dialling: the queue read can be stale, and a call that was
    // already dialled must never be dialled twice. `startedAt` is the real dial
    // time — the no-answer window and the budget monitor both count from it.
    claimed = await updateCallIfStatus(taskId, callId, "queued", {
      status: "calling",
      provider,
      budgetSecs,
      startedAt: new Date().toISOString(),
    });
    if (!claimed) {
      await releaseCallSlot(callId);
      return "skipped";
    }

    try {
      // task.voiceId is already language-matched at creation time
      // (resolveVoiceForLanguage). When unset, the agent's defaults apply:
      // Brian for English, the `ar` language preset (Sara) for Arabic. When
      // set, the per-call override replaces the default/preset voice.
      const { conversationId, callSid } = await startOutboundCall({
        toNumber: call.phoneNumber,
        prompt: substitute(task.plan.agentPrompt, call.businessName),
        firstMessage: substitute(task.plan.firstMessage, call.businessName),
        voiceId: task.voiceId,
        language: task.language,
        provider,
      });
      await updateCall(taskId, callId, { conversationId, callSid: callSid ?? undefined });
      return "dialled";
    } catch (err) {
      const atCapacity = err instanceof ProviderCapacityError;
      const attempts = (call.dialAttempts ?? 0) + 1;
      if (atCapacity && attempts < MAX_DIAL_ATTEMPTS && call.queueKey) {
        // Back to its place in the queue, not the back of it.
        console.warn(
          `dispatch: provider at capacity, re-queueing call ${callId} (attempt ${attempts}/${MAX_DIAL_ATTEMPTS})`,
          err,
        );
        // Only if it is still ours: never put back a call that was ended
        // while the dial was out.
        await updateCallIfStatus(taskId, callId, "calling", {
          status: "queued",
          queueKey: call.queueKey,
          dialAttempts: attempts,
        });
        await releaseCallSlot(callId);
        return "provider_full";
      }
      // The provider's response is logged, not shown: `call.error` renders in
      // the UI, so it holds copy rather than an ElevenLabs/Twilio payload.
      console.error(`dispatch: call ${callId} failed`, err);
      await failQueuedCall(call, "calling", userMessage(err, COULD_NOT_CONNECT));
      return atCapacity ? "provider_full" : "failed";
    }
  } catch (err) {
    console.error(`dispatch: call ${callId} could not be processed`, err);
    // Unclaimed, the call is still queued and only the slot needs returning.
    // Claimed, the sweep's undialled-call check and slot reaper clean up.
    if (!claimed) await releaseCallSlot(callId).catch(() => {});
    return "failed";
  }
}

/**
 * Fail a call (which frees its slot) and move its task on if that was the last
 * one. Conditional on the status this dispatcher believes the call is in: the
 * queue read it came from can be stale, and a call that has since been dialled,
 * finished or cancelled must not be overwritten. Returns false when it was not
 * ours to fail; the slot this dispatcher took is handed back either way.
 */
async function failQueuedCall(call: Call, expected: "queued" | "calling", error: string): Promise<boolean> {
  const failed = await updateCallIfStatus(call.taskId, call.callId, expected, { status: "failed", error });
  if (!failed) {
    await releaseCallSlot(call.callId);
    return false;
  }
  await finishTaskIfDone(call.taskId);
  return true;
}

/**
 * Advance a task whose calls have all ended: to its report, or straight to
 * `failed` when no call was ever dialled. A task with a queued call is not done.
 */
async function finishTaskIfDone(taskId: string): Promise<void> {
  const calls = await getCallsForTask(taskId);
  if (!calls.every((c) => TERMINAL_CALL_STATUSES.includes(c.status))) return;
  if (!calls.some((c) => c.conversationId)) {
    await updateTaskIfStatus(taskId, "calling", { status: "failed", error: "All calls failed to start" });
    return;
  }
  const transitioned = await updateTaskIfStatus(taskId, "calling", { status: "generating_report" });
  if (transitioned) {
    await lambda.send(
      new InvokeCommand({
        FunctionName: process.env.REPORT_FUNCTION_NAME,
        InvocationType: "Event",
        Payload: JSON.stringify({ taskId }),
      }),
    );
  }
}

/**
 * Sweep-side self-healing for the queue. `inFlight` is every call currently
 * `calling`.
 *  - A call claimed for dialling that never got a conversation id (its
 *    dispatcher died mid-dial) is failed: it may or may not have rung, and
 *    re-dialling risks phoning the same business twice.
 *  - A slot whose call is no longer in flight is released, so a missed release
 *    costs capacity for a couple of minutes instead of for good.
 */
export async function healCallQueue(inFlight: Call[], now = Date.now()): Promise<void> {
  for (const call of inFlight) {
    if (call.conversationId || !call.startedAt) continue;
    if (now - new Date(call.startedAt).getTime() < UNDIALLED_GRACE_MS) continue;
    if (await failUndialledCall(call.taskId, call.callId, COULD_NOT_CONNECT)) {
      console.warn(`sweep: call ${call.callId} (task ${call.taskId}) was claimed but never dialled — failed it`);
      await finishTaskIfDone(call.taskId);
    }
  }

  const live = new Set(inFlight.map((c) => c.callId));
  const holders = (await getCallSlotHolders()) ?? {};
  for (const [callId, acquiredAt] of Object.entries(holders)) {
    const age = now - acquiredAt;
    const leaked = age > SLOT_MAX_AGE_MS || (age > SLOT_ORPHAN_GRACE_MS && !live.has(callId));
    if (leaked && (await releaseCallSlot(callId))) {
      console.warn(`sweep: released leaked call slot ${callId} (held ${Math.round(age / 1000)}s)`);
    }
  }
}
