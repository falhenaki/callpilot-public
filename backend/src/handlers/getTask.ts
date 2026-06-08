import type {
  APIGatewayProxyEventV2WithJWTAuthorizer,
  APIGatewayProxyResultV2,
} from "aws-lambda";
import { getIdentity, UnauthorizedError } from "../lib/auth";
import { getCallsForTask, getReport, getTask } from "../lib/ddb";
import { reconcileTask } from "../lib/sync";
import { badRequest, forbidden, json, notFound, serverError, unauthorized } from "../lib/http";

/** GET /tasks/{taskId} — task + calls + report bundle (owner only). */
export async function handler(
  event: APIGatewayProxyEventV2WithJWTAuthorizer,
): Promise<APIGatewayProxyResultV2> {
  try {
    const { userId } = getIdentity(event);
    const taskId = event.pathParameters?.taskId;
    if (!taskId) return badRequest("taskId is required");

    let task = await getTask(taskId);
    if (!task) return notFound("Task not found");
    if (task.userId !== userId) return forbidden("This task belongs to another account");

    let calls = await getCallsForTask(taskId);

    // Self-heal + live transcript: if the task is mid-call, poll ElevenLabs.
    // Finished calls advance the task; in-progress calls return a partial
    // transcript we attach for a live view.
    if (task.status === "calling") {
      try {
        const { changed, live } = await reconcileTask(task, calls);
        if (changed) {
          const [freshTask, freshCalls] = await Promise.all([
            getTask(taskId),
            getCallsForTask(taskId),
          ]);
          if (freshTask) task = freshTask;
          calls = freshCalls;
        }
        // Overlay live partial transcripts onto still-calling calls.
        calls = calls.map((c) =>
          c.status === "calling" && live[c.callId] ? { ...c, transcript: live[c.callId] } : c,
        );
      } catch (err) {
        // Reconciliation is best-effort — never fail the read because of it.
        console.error("reconcileTask failed", err);
      }
    }

    const report = await getReport(taskId);
    calls.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    return json(200, { task, calls, report });
  } catch (err) {
    if (err instanceof UnauthorizedError) return unauthorized();
    return serverError(err);
  }
}
