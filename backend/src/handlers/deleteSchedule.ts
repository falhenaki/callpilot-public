import type {
  APIGatewayProxyEventV2WithJWTAuthorizer,
  APIGatewayProxyResultV2,
} from "aws-lambda";
import { getIdentity, UnauthorizedError } from "../lib/auth";
import { deleteSchedule } from "../lib/ddb";
import { badRequest, json, serverError, unauthorized } from "../lib/http";

/** DELETE /schedules/{scheduleId} — cancel a schedule (owner only by key). */
export async function handler(
  event: APIGatewayProxyEventV2WithJWTAuthorizer,
): Promise<APIGatewayProxyResultV2> {
  try {
    const { userId } = getIdentity(event);
    const scheduleId = event.pathParameters?.scheduleId;
    if (!scheduleId) return badRequest("scheduleId is required");
    await deleteSchedule(userId, scheduleId);
    return json(200, { ok: true });
  } catch (err) {
    if (err instanceof UnauthorizedError) return unauthorized();
    return serverError(err);
  }
}
