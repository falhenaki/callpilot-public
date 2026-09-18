import type {
  APIGatewayProxyEventV2WithJWTAuthorizer,
  APIGatewayProxyResultV2,
} from "aws-lambda";
import { getIdentity, UnauthorizedError } from "../lib/auth";
import { CallNotFoundError } from "../lib/cancel";
import { badRequest, forbidden, json, notFound, serverError, unauthorized } from "../lib/http";
import { getRecordingLink, RecordingNotReadyError } from "../lib/recordings";
import { TaskForbiddenError, TaskNotFoundError } from "../lib/taskRead";

/**
 * GET /tasks/{taskId}/calls/{callId}/audio — a short-lived presigned S3 link to
 * the call recording (mp3), as `{ url, expiresAt, bytes, contentType }`.
 *
 * This used to return the mp3 itself as a base64 body. A Lambda response is
 * capped at 6 MB, so any recording past ~4.5 MB failed in the Lambda runtime
 * and API Gateway answered a bare 500 — the handler never even logged it.
 */
export async function handler(
  event: APIGatewayProxyEventV2WithJWTAuthorizer,
): Promise<APIGatewayProxyResultV2> {
  try {
    const { userId } = getIdentity(event);
    const taskId = event.pathParameters?.taskId;
    const callId = event.pathParameters?.callId;
    if (!taskId || !callId) return badRequest("taskId and callId are required");

    return json(200, await getRecordingLink(userId, taskId, callId, "inline"));
  } catch (err) {
    if (err instanceof UnauthorizedError) return unauthorized();
    if (
      err instanceof TaskNotFoundError ||
      err instanceof CallNotFoundError ||
      err instanceof RecordingNotReadyError
    ) {
      return notFound(err.message);
    }
    if (err instanceof TaskForbiddenError) return forbidden(err.message);
    return serverError(err);
  }
}
