import type {
  APIGatewayProxyEventV2WithJWTAuthorizer,
  APIGatewayProxyResultV2,
} from "aws-lambda";
import { getIdentity, UnauthorizedError } from "../lib/auth";
import { CallNotFoundError, cancelCallForUser } from "../lib/cancel";
import { badRequest, forbidden, json, notFound, serverError, unauthorized } from "../lib/http";
import { TaskForbiddenError, TaskNotFoundError } from "../lib/taskRead";

/** POST /tasks/{taskId}/calls/{callId}/cancel — hang up an in-progress call. */
export async function handler(
  event: APIGatewayProxyEventV2WithJWTAuthorizer,
): Promise<APIGatewayProxyResultV2> {
  try {
    const { userId } = getIdentity(event);
    const taskId = event.pathParameters?.taskId;
    const callId = event.pathParameters?.callId;
    if (!taskId || !callId) return badRequest("taskId and callId are required");

    return json(200, await cancelCallForUser(userId, taskId, callId));
  } catch (err) {
    if (err instanceof UnauthorizedError) return unauthorized();
    if (err instanceof TaskNotFoundError || err instanceof CallNotFoundError) {
      return notFound(err.message);
    }
    if (err instanceof TaskForbiddenError) return forbidden(err.message);
    return serverError(err);
  }
}
