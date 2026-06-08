import { getCallsForTask, getTask, listCallingCalls } from "../lib/ddb";
import { hangupTwilioCall } from "../lib/elevenlabs";
import { reconcileTask } from "../lib/sync";

// A little grace so we don't cut off exactly at the boundary.
const GRACE_SECONDS = 10;

/**
 * EventBridge-scheduled monitor (runs ~every minute). Two jobs:
 *  1. Hang up any in-progress call that has exceeded its time budget.
 *  2. Drive reconciliation for every active task — so completed, no-answer, and
 *     over-budget calls advance to a report even if no browser is polling.
 */
export async function handler(): Promise<void> {
  const calls = await listCallingCalls();
  if (calls.length === 0) return;

  const now = Date.now();

  // 1. Enforce per-call time budgets.
  for (const call of calls) {
    if (!call.callSid || !call.startedAt || call.budgetSecs == null) continue;
    const elapsed = (now - new Date(call.startedAt).getTime()) / 1000;
    if (elapsed < call.budgetSecs + GRACE_SECONDS) continue;
    try {
      console.log(`sweep: ending call ${call.callId} (elapsed ${Math.round(elapsed)}s ≥ ${call.budgetSecs}s)`);
      await hangupTwilioCall(call.callSid);
    } catch (err) {
      console.error(`sweep: hangup failed for ${call.callId}`, err);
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
}
