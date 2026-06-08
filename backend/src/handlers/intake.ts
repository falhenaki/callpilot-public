import type {
  APIGatewayProxyEventV2WithJWTAuthorizer,
  APIGatewayProxyResultV2,
} from "aws-lambda";
import { getIdentity, UnauthorizedError } from "../lib/auth";
import { type IntakeTurn, runIntake } from "../lib/claude";
import { badRequest, json, serverError, unauthorized } from "../lib/http";

interface IntakeRequest {
  history?: IntakeTurn[];
}

/**
 * POST /intake — drive the conversational task-builder. Send the running
 * history; get back the assistant's next question (with clickable options)
 * or a finalized task ready to hand to POST /tasks.
 */
export async function handler(
  event: APIGatewayProxyEventV2WithJWTAuthorizer,
): Promise<APIGatewayProxyResultV2> {
  try {
    getIdentity(event); // require auth
    let body: IntakeRequest = {};
    if (event.body) {
      try {
        const raw = event.isBase64Encoded
          ? Buffer.from(event.body, "base64").toString("utf8")
          : event.body;
        body = JSON.parse(raw) as IntakeRequest;
      } catch {
        return badRequest("Invalid JSON body");
      }
    }

    const history = (body.history ?? []).filter(
      (t): t is IntakeTurn =>
        (t?.role === "user" || t?.role === "assistant") && typeof t?.content === "string",
    );
    if (history.length > 40) return badRequest("Conversation too long");

    const result = await runIntake(history);
    return json(200, result);
  } catch (err) {
    if (err instanceof UnauthorizedError) return unauthorized();
    return serverError(err);
  }
}
