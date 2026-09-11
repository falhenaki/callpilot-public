import { getAccount, secondsRemaining } from "./accounts";
import { getCallsForTask, updateCall, updateTask } from "./ddb";
import { sipTrunkAvailable, startOutboundCall, type TelephonyProvider } from "./elevenlabs";
import { userMessage } from "./errors";
import type { Task } from "./types";

function substitute(template: string, businessName: string): string {
  return template.replaceAll("{{business_name}}", businessName);
}

// Hard ceiling per call (also bounded by the agent's own max_duration).
const MAX_CALL_SECONDS = 600;
const MIN_CALL_SECONDS = 20;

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
 * Place the outbound calls for a planned task. Gives each call a time budget
 * derived from the account's remaining minutes and advances the task to
 * `calling` (or `failed`). Quota is charged by actual duration when each call
 * completes — not here.
 *
 * `budgetSecs` is recorded for reporting, but on the SIP trunk it is advisory:
 * `sweepCalls` has no way to hang up a trunk call, so the agent's 600s cap is
 * the real ceiling. See `chooseProvider`.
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
  const provider = chooseProvider();

  let launched = 0;
  for (const call of pending) {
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
      await updateCall(task.taskId, call.callId, {
        status: "calling",
        conversationId,
        callSid: callSid ?? undefined,
        provider,
        budgetSecs: perCall,
        startedAt,
      });
      launched += 1;
    } catch (err) {
      // The provider's response is logged, not shown: `call.error` renders in
      // the UI, so it holds copy rather than an ElevenLabs/Twilio payload.
      console.error(`launchTaskCalls: call ${call.callId} failed`, err);
      await updateCall(task.taskId, call.callId, {
        status: "failed",
        error: userMessage(err, "We couldn't connect this call. Please try again."),
      });
    }
  }

  await updateTask(
    task.taskId,
    launched > 0 ? { status: "calling" } : { status: "failed", error: "All calls failed to start" },
  );
}
