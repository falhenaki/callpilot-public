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
 * Pick the telephony path for a task's calls.
 *
 * Keypad presses only reach the far end over the SIP trunk (they are silently
 * dropped on Twilio Native — see internal notes), so a task the
 * planner expects to hit a phone menu is unnavigable on Twilio and must go over
 * the trunk.
 *
 * The catch is that a SIP-trunk call cannot be hung up mid-flight — there is no
 * provider API for it — so the per-call budget stops being enforceable and the
 * call runs to the agent's own 600s cap. We therefore only take the trunk when
 * a full-length call is already affordable (comped, or budget >= the cap).
 * Otherwise we stay on Twilio and accept that the menu will defeat the agent,
 * because overspending a user's balance is the worse failure.
 */
export function chooseProvider(task: Task, perCallSecs: number | undefined): TelephonyProvider {
  if (!task.plan?.expectsPhoneMenu) return "twilio";
  if (!sipTrunkAvailable()) {
    console.warn(
      `launchTaskCalls: task ${task.taskId} expects a phone menu but no SIP trunk is ` +
        "configured (ELEVENLABS_SIP_PHONE_NUMBER_ID); keypad presses will not reach the far end",
    );
    return "twilio";
  }
  const affordsFullCall = perCallSecs === undefined || perCallSecs >= MAX_CALL_SECONDS;
  if (!affordsFullCall) {
    console.warn(
      `launchTaskCalls: task ${task.taskId} expects a phone menu but its per-call budget ` +
        `(${perCallSecs}s) is under the ${MAX_CALL_SECONDS}s cap; staying on Twilio because a ` +
        "SIP-trunk call cannot be ended early",
    );
    return "twilio";
  }
  return "sip_trunk";
}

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
  const provider = chooseProvider(task, perCall);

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
