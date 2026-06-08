import { InvokeCommand, LambdaClient } from "@aws-sdk/client-lambda";
import type {
  APIGatewayProxyEventV2WithJWTAuthorizer,
  APIGatewayProxyResultV2,
} from "aws-lambda";
import { getIdentity, UnauthorizedError } from "../lib/auth";
import { getCallsForTask, getTask, updateCall, updateTaskIfStatus } from "../lib/ddb";
import { hangupTwilioCall } from "../lib/elevenlabs";
import { badRequest, forbidden, json, notFound, serverError, unauthorized } from "../lib/http";
import { TERMINAL_CALL_STATUSES } from "../lib/types";

const lambda = new LambdaClient({});

/** POST /tasks/{taskId}/calls/{callId}/cancel — hang up an in-progress call. */
export async function handler(
  event: APIGatewayProxyEventV2WithJWTAuthorizer,
): Promise<APIGatewayProxyResultV2> {
  try {
    const { userId } = getIdentity(event);
    const taskId = event.pathParameters?.taskId;
    const callId = event.pathParameters?.callId;
    if (!taskId || !callId) return badRequest("taskId and callId are required");

    const task = await getTask(taskId);
    if (!task) return notFound("Task not found");
    if (task.userId !== userId) return forbidden("This task belongs to another account");

    const call = (await getCallsForTask(taskId)).find((c) => c.callId === callId);
    if (!call) return notFound("Call not found");
    if (call.status !== "calling") return json(200, { ok: true, alreadyEnded: true });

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
    return json(200, { ok: true });
  } catch (err) {
    if (err instanceof UnauthorizedError) return unauthorized();
    return serverError(err);
  }
}
