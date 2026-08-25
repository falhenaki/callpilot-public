import { InvokeCommand, LambdaClient } from "@aws-sdk/client-lambda";
import { getCallsForTask, getTask, updateCall, updateTaskIfStatus } from "./ddb";
import { hangupTwilioCall } from "./elevenlabs";
import { UserFacingError } from "./errors";
import { TaskForbiddenError, TaskNotFoundError } from "./taskRead";
import { TERMINAL_CALL_STATUSES } from "./types";

const lambda = new LambdaClient({});

export class CallNotFoundError extends UserFacingError {}

export interface CancelResult {
  ok: true;
  alreadyEnded?: true;
}

/**
 * Owner-checked hang-up of an in-progress call, shared by the cancel HTTP
 * handler and the MCP cancel_call tool. If it was the task's last in-flight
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
  if (call.status !== "calling") return { ok: true, alreadyEnded: true };

  if (call.callSid) {
    try {
      await hangupTwilioCall(call.callSid);
    } catch (err) {
      console.error(`cancelCall: hangup failed for ${callId}`, err);
    }
  }
  await updateCall(taskId, callId, { status: "failed", error: "Cancelled by you." });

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
