import type {
  APIGatewayProxyEventV2WithJWTAuthorizer,
  APIGatewayProxyResultV2,
} from "aws-lambda";
import { getIdentity, UnauthorizedError } from "../lib/auth";
import { listTasksForUser } from "../lib/ddb";
import { json, serverError, unauthorized } from "../lib/http";

/** GET /tasks — only the caller's tasks. */
export async function handler(
  event: APIGatewayProxyEventV2WithJWTAuthorizer,
): Promise<APIGatewayProxyResultV2> {
  try {
    const { userId } = getIdentity(event);
    return json(200, await listTasksForUser(userId));
  } catch (err) {
    if (err instanceof UnauthorizedError) return unauthorized();
    return serverError(err);
  }
}
