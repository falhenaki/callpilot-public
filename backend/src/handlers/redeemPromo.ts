import { timingSafeEqual } from "node:crypto";
import type {
  APIGatewayProxyEventV2WithJWTAuthorizer,
  APIGatewayProxyResultV2,
} from "aws-lambda";
import { getOrCreateAccount, setSubscription, TIER_SECONDS } from "../lib/accounts";
import { getIdentity, UnauthorizedError } from "../lib/auth";
import { badRequest, json, parseBody, serverError, unauthorized } from "../lib/http";

interface PromoRequest {
  code?: string;
}

function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a, "utf8");
  const bb = Buffer.from(b, "utf8");
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

/**
 * POST /billing/promo — redeem the admin comp code to bypass payment.
 * The code lives in ADMIN_PROMO_CODE (never returned to clients).
 */
export async function handler(
  event: APIGatewayProxyEventV2WithJWTAuthorizer,
): Promise<APIGatewayProxyResultV2> {
  try {
    const { userId, email } = getIdentity(event);

    let body: PromoRequest;
    try {
      body = parseBody<PromoRequest>(event.body, event.isBase64Encoded);
    } catch {
      return badRequest("Invalid JSON body");
    }

    const provided = body.code?.trim() ?? "";
    const expected = process.env.ADMIN_PROMO_CODE ?? "";
    if (!provided) return badRequest("Enter a code");
    if (!expected || !safeEqual(provided, expected)) {
      return json(403, { error: "That code isn't valid." });
    }

    await getOrCreateAccount(userId, email);
    await setSubscription(userId, {
      tier: "comped",
      secondsQuota: TIER_SECONDS.comped,
      comped: true,
      resetUsage: true,
    });

    return json(200, { ok: true, tier: "comped" });
  } catch (err) {
    if (err instanceof UnauthorizedError) return unauthorized();
    return serverError(err);
  }
}
