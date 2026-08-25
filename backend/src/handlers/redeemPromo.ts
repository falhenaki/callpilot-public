import { timingSafeEqual } from "node:crypto";
import type {
  APIGatewayProxyEventV2WithJWTAuthorizer,
  APIGatewayProxyResultV2,
} from "aws-lambda";
import { getOrCreateAccount, setSubscription, TIER_SECONDS } from "../lib/accounts";
import { getIdentity, UnauthorizedError } from "../lib/auth";
import { badRequest, json, parseBody, serverError, unauthorized } from "../lib/http";
import {
  getPromoCode,
  PromoAlreadyRedeemedError,
  PromoExhaustedError,
  redeemPromoCode,
} from "../lib/promos";
import { getAdminPromoCode } from "../lib/secrets";

interface PromoRequest {
  code?: string;
}

function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a, "utf8");
  const bb = Buffer.from(b, "utf8");
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

/**
 * POST /billing/promo — redeem a code. Two kinds:
 * - the admin comp code (SSM /callpilot/admin-promo-code, never returned to clients),
 *   which fully comps the account;
 * - trial promo codes (DDB items minted with scripts/create-promo.mjs), which
 *   grant a limited bundle of call minutes to accounts without a plan.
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
    if (!provided) return badRequest("Enter a code");

    // An unreadable comp code must not take the trial codes below down with
    // it — this endpoint serves both — so the redemption falls through to the
    // DDB-backed path. But we can no longer tell whether `provided` IS the
    // comp code, so a miss down there must not be reported as "invalid": the
    // flag turns that into a 503 instead.
    let expected = "";
    let compCodeUnavailable = false;
    try {
      expected = await getAdminPromoCode();
    } catch (err) {
      compCodeUnavailable = true;
      console.error("ERROR: admin comp code unavailable", err);
    }

    if (expected && safeEqual(provided, expected)) {
      await getOrCreateAccount(userId, email);
      await setSubscription(userId, {
        tier: "comped",
        secondsQuota: TIER_SECONDS.comped,
        comped: true,
        // Each admin redemption is deliberately its own grant — re-running it
        // must be able to restore a comp that later drifted off.
        resetUsageFor: `ADMIN_COMP#${new Date().toISOString()}`,
      });
      return json(200, { ok: true, tier: "comped" });
    }

    // Not the admin code — try the DDB-backed trial codes.
    const promo = await getPromoCode(provided);
    if (!promo) {
      if (compCodeUnavailable) {
        return json(503, { error: "Couldn't check that code right now. Please try again shortly." });
      }
      return json(403, { error: "That code isn't valid." });
    }
    if (promo.expiresAt && new Date(promo.expiresAt).getTime() < Date.now()) {
      return json(403, { error: "That code has expired." });
    }

    const account = await getOrCreateAccount(userId, email);
    if (account.comped || (account.tier !== "none" && account.tier !== "trial")) {
      return badRequest("Trial codes only apply to accounts without an active plan.");
    }

    try {
      await redeemPromoCode(promo.code, userId, email);
    } catch (err) {
      if (err instanceof PromoAlreadyRedeemedError || err instanceof PromoExhaustedError) {
        return json(403, { error: err.message });
      }
      throw err;
    }

    // A second trial code stacks on top of unused trial minutes rather than
    // resetting usage, so codes can't be used to wipe consumption history.
    const quota =
      account.tier === "trial"
        ? (account.secondsQuota ?? 0) + promo.grantSeconds
        : promo.grantSeconds;
    await setSubscription(userId, {
      tier: "trial",
      secondsQuota: quota,
      comped: false,
      // Keyed by code, so re-running a redemption can't wipe usage twice.
      resetUsageFor: account.tier !== "trial" ? `PROMO#${promo.code}` : undefined,
    });

    return json(200, {
      ok: true,
      tier: "trial",
      grantedMinutes: Math.round(promo.grantSeconds / 60),
    });
  } catch (err) {
    if (err instanceof UnauthorizedError) return unauthorized();
    return serverError(err);
  }
}
