import type {
  APIGatewayProxyEventV2WithJWTAuthorizer,
  APIGatewayProxyResultV2,
} from "aws-lambda";
import { getIdentity, UnauthorizedError } from "../lib/auth";
import { listSchedulesForUser } from "../lib/ddb";
import { json, serverError, unauthorized } from "../lib/http";

/** GET /schedules — the caller's schedules. */
export async function handler(
  event: APIGatewayProxyEventV2WithJWTAuthorizer,
): Promise<APIGatewayProxyResultV2> {
  try {
    const { userId } = getIdentity(event);
    const schedules = await listSchedulesForUser(userId);
    schedules.sort((a, b) => a.nextRunAt.localeCompare(b.nextRunAt));
    return json(200, schedules);
  } catch (err) {
    if (err instanceof UnauthorizedError) return unauthorized();
    return serverError(err);
  }
}
