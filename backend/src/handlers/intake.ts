import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from "aws-lambda";
import { type IntakeLocale, type IntakeTurn, isIntakeLocale, runIntake } from "../lib/claude";
import { badRequest, json, serverError } from "../lib/http";

interface IntakeRequest {
  history?: IntakeTurn[];
  /** UI language the caller is reading; the assistant replies in it. */
  locale?: string;
}

/**
 * POST /intake — drive the conversational task-builder. Public (no auth) so a
 * visitor can describe the call they want before signing up; registration
 * happens implicitly when they go to place the call. The history cap and the
 * API-level throttle bound abuse of this paid LLM endpoint.
 */
export async function handler(event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> {
  try {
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

    const locale: IntakeLocale = isIntakeLocale(body.locale) ? body.locale : "en";
    const result = await runIntake(history, locale);
    return json(200, result);
  } catch (err) {
    return serverError(err);
  }
}
