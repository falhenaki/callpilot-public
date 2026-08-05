import type {
  APIGatewayProxyEventV2WithJWTAuthorizer,
  APIGatewayProxyResultV2,
} from "aws-lambda";
import { getIdentity, UnauthorizedError } from "../lib/auth";
import { badRequest, forbidden, json, notFound, serverError, unauthorized } from "../lib/http";
import { getTaskBundle, TaskForbiddenError, TaskNotFoundError } from "../lib/taskRead";

/** GET /tasks/{taskId} — task + calls + report bundle (owner only). */
export async function handler(
  event: APIGatewayProxyEventV2WithJWTAuthorizer,
): Promise<APIGatewayProxyResultV2> {
  try {
    const { userId } = getIdentity(event);
    const taskId = event.pathParameters?.taskId;
    if (!taskId) return badRequest("taskId is required");

    const { task, calls, report } = await getTaskBundle(userId, taskId);
    return json(200, { task, calls, report });
  } catch (err) {
    if (err instanceof UnauthorizedError) return unauthorized();
    if (err instanceof TaskNotFoundError) return notFound(err.message);
    if (err instanceof TaskForbiddenError) return forbidden(err.message);
    return serverError(err);
  }
}
