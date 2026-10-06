import {
  getCallsForTask,
  getTask,
  listCallingCalls,
  listChargePendingCalls,
} from "../lib/ddb";
import { dispatchQueuedCalls, healCallQueue } from "../lib/calls";
import { endLiveCall, HangupUnsupportedError } from "../lib/elevenlabs";
import { chargePendingCalls, reconcileTask } from "../lib/sync";

// A little grace so we don't cut off exactly at the boundary.
const GRACE_SECONDS = 10;

/**
 * EventBridge-scheduled monitor (runs ~every minute). Four jobs:
 *  1. Hang up any in-progress call that has exceeded its time budget.
 *  2. Drive reconciliation for every active task — so completed, no-answer, and
 *     over-budget calls advance to a report even if no browser is polling.
 *  3. Keep the dial queue moving: reap leaked call slots and dial queued calls
 *     into whatever is free — the backstop for a call-ended webhook that never
 *     arrived.
 *  4. Charge calls whose deduction never settled, so a failed charge on a
 *     finished call is recovered instead of lost.
 */
export async function handler(): Promise<void> {
  // Job 1 is time-critical — every minute an over-budget call keeps running is
  // money — so it starts from the indexed in-flight query and never waits on
  // the pending-charge Scan, which is read further down.
  const calls = await listCallingCalls();
  const now = Date.now();

  // 1. Enforce per-call time budgets.
  for (const call of calls) {
    if (!call.callSid || !call.startedAt || call.budgetSecs == null) continue;
    const elapsed = (now - new Date(call.startedAt).getTime()) / 1000;
    if (elapsed < call.budgetSecs + GRACE_SECONDS) continue;
    try {
      console.log(`sweep: ending call ${call.callId} (elapsed ${Math.round(elapsed)}s ≥ ${call.budgetSecs}s)`);
      await endLiveCall(call.callSid, call.provider ?? "twilio");
    } catch (err) {
      // A SIP-trunk call has no hangup path, so the budget cannot be enforced
      // and the call runs to the agent's own 600s cap. Every call takes the
      // trunk now (see chooseProvider), so this is the expected outcome, not a
      // fault: warn rather than error, or the SweepCallsFn log-errors alarm
      // fires on routine traffic.
      if (err instanceof HangupUnsupportedError) {
        console.warn(
          `sweep: budget not enforced for call ${call.callId} (task ${call.taskId}) — ${err.message}`,
        );
      } else {
        console.error(`sweep: hangup failed for ${call.callId}`, err);
      }
    }
  }

  // 2. Reconcile each affected task (browser-independent completion).
  const taskIds = [...new Set(calls.map((c) => c.taskId))];
  await Promise.all(
    taskIds.map(async (taskId) => {
      try {
        const task = await getTask(taskId);
        if (task) await reconcileTask(task, await getCallsForTask(taskId));
      } catch (err) {
        console.error(`sweep: reconcile failed for task ${taskId}`, err);
      }
    }),
  );

  // 3. Drain the dial queue. `calls` was read before reconciliation, so it is a
  // superset of what is still live — the reaper only ever errs towards keeping
  // a slot. Runs before the charge retries so a slow Scan cannot hold up dials.
  try {
    await healCallQueue(calls);
    await dispatchQueuedCalls();
  } catch (err) {
    console.error("sweep: queue dispatch failed", err);
  }

  // 4. Settle any charge that didn't land when its call finished.
  const pending = await listChargePendingCalls();
  if (pending.length > 0) await chargePendingCalls(pending);
}
