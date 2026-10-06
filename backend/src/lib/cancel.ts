import { InvokeCommand, LambdaClient } from "@aws-sdk/client-lambda";
import { getCallsForTask, getTask, updateCall, updateCallIfStatus, updateTaskIfStatus } from "./ddb";
import { endLiveCall, HangupUnsupportedError } from "./elevenlabs";
import { UserFacingError } from "./errors";
import { TaskForbiddenError, TaskNotFoundError } from "./taskRead";
import { TERMINAL_CALL_STATUSES } from "./types";

const lambda = new LambdaClient({});

export class CallNotFoundError extends UserFacingError {}

export interface CancelResult {
  ok: true;
  alreadyEnded?: true;
  /**
   * The call is still live: its provider offers no hangup API, so nothing was
   * cancelled and the call keeps its `calling` status. `message` explains why.
   */
  hangupUnsupported?: true;
  /** Human-readable outcome, set when it is not simply "cancelled". */
  message?: string;
}

/** Shown to the user (and the MCP client) when a SIP-trunk call cannot be ended. */
const HANGUP_UNSUPPORTED_MESSAGE =
  "This call is on the SIP trunk and can't be ended early — it will stop on its own at " +
  "the 10-minute cap.";

/**
 * Owner-checked hang-up of an in-progress call (or removal of a queued one),
 * shared by the cancel HTTP handler and the MCP cancel_call tool. If it was the task's last in-flight
 * call, advances the task to report generation. Callers need Twilio creds and
 * REPORT_FUNCTION_NAME in their environment.
 */
export async function cancelCallForUser(
  userId: string,
  taskId: string,
  callId: string,
): Promise<CancelResult> {
  const task = await getTask(taskId);
  if (!task) throw new TaskNotFoundError("Task not found");
  if (task.userId !== userId) throw new TaskForbiddenError("This task belongs to another account");

  const call = (await getCallsForTask(taskId)).find((c) => c.callId === callId);
  if (!call) throw new CallNotFoundError("Call not found");
  if (call.status !== "calling" && call.status !== "queued") return { ok: true, alreadyEnded: true };

  if (call.status === "queued") {
    // Not dialled yet, so there is nothing to hang up — just take it out of the
    // queue. Conditional: a dispatcher may be dialling it this very moment.
    const removed = await updateCallIfStatus(taskId, callId, "queued", {
      status: "failed",
      error: "Cancelled by you.",
    });
    if (!removed) return { ok: true, message: "This call has just been dialled — cancel it again to end it." };
  }

  if (call.status === "calling" && !call.conversationId) {
    // Claimed and being dialled this moment. Marking it cancelled now would free
    // its slot while the dial still goes out, leaving a live call nobody tracks.
    // Within seconds it either has a conversation id (and cancels normally) or
    // has failed to dial.
    return { ok: true, message: "This call is being dialled right now — try again in a moment." };
  }

  if (call.status === "calling" && call.callSid) {
    try {
      await endLiveCall(call.callSid, call.provider ?? "twilio");
    } catch (err) {
      if (err instanceof HangupUnsupportedError) {
        // The call is genuinely still running. Marking it cancelled would lie to
        // the user, stop the sweeper watching it (it only follows `calling`
        // calls) and start the report on a call still in progress — so leave the
        // row untouched and say so.
        console.warn(`cancelCall: cannot hang up ${callId}`, err);
        return { ok: true, hangupUnsupported: true, message: HANGUP_UNSUPPORTED_MESSAGE };
      }
      console.error(`cancelCall: hangup failed for ${callId}`, err);
    }
  }
  if (call.status === "calling") {
    await updateCall(taskId, callId, { status: "failed", error: "Cancelled by you." });
  }

  // If that was the last in-flight call, advance the task to its report.
  const fresh = await getCallsForTask(taskId);
  if (fresh.every((c) => TERMINAL_CALL_STATUSES.includes(c.status))) {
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
  return { ok: true };
}
