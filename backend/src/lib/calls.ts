import { getAccount, secondsRemaining } from "./accounts";
import { getCallsForTask, updateCall, updateTask } from "./ddb";
import { startOutboundCall } from "./elevenlabs";
import type { Task } from "./types";

function substitute(template: string, businessName: string): string {
  return template.replaceAll("{{business_name}}", businessName);
}

// Hard ceiling per call (also bounded by the agent's own max_duration).
const MAX_CALL_SECONDS = 600;
const MIN_CALL_SECONDS = 20;

/**
 * Place the outbound calls for a planned task. Gives each call a time budget
 * derived from the account's remaining minutes (the monitor ends calls that
 * exceed it), and advances the task to `calling` (or `failed`). Quota is charged
 * by actual duration when each call completes — not here.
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
    await updateTask(task.taskId, {
      status: "failed",
      error: "You're out of call minutes. Top up on the Billing page.",
    });
    return;
  }

  // Split the spendable budget across the pending calls so concurrent calls
  // can't collectively overspend. The spendable amount is the account's
  // remaining balance, further capped by the user's per-task budget if set.
  const spendable = task.budgetSecs != null ? Math.min(remaining, task.budgetSecs) : remaining;
  const perCall = comped ? undefined : Math.min(MAX_CALL_SECONDS, Math.floor(spendable / pending.length));
  const startedAt = new Date().toISOString();

  let launched = 0;
  for (const call of pending) {
    try {
      // Arabic calls are served by the agent's `ar` language preset (Saudi
      // "Sultan" voice + multilingual model). A per-call voice override would
      // replace the preset's voice, so only pass the task's voice for languages
      // that don't have a preset of their own.
      const usesLanguagePreset = task.language === "ar";
      const { conversationId, callSid } = await startOutboundCall({
        toNumber: call.phoneNumber,
        prompt: substitute(task.plan.agentPrompt, call.businessName),
        firstMessage: substitute(task.plan.firstMessage, call.businessName),
        voiceId: usesLanguagePreset ? undefined : task.voiceId,
        language: task.language,
      });
      await updateCall(task.taskId, call.callId, {
        status: "calling",
        conversationId,
        callSid: callSid ?? undefined,
        budgetSecs: perCall,
        startedAt,
      });
      launched += 1;
    } catch (err) {
      console.error(`launchTaskCalls: call ${call.callId} failed`, err);
      await updateCall(task.taskId, call.callId, {
        status: "failed",
        error: err instanceof Error ? err.message : "Failed to start call",
      });
    }
  }

  await updateTask(
    task.taskId,
    launched > 0 ? { status: "calling" } : { status: "failed", error: "All calls failed to start" },
  );
}
