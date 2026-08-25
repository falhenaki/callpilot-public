import type {
  APIGatewayProxyEventV2WithJWTAuthorizer,
  APIGatewayProxyResultV2,
} from "aws-lambda";
import { getOrCreateAccount } from "../lib/accounts";
import { getIdentity, UnauthorizedError } from "../lib/auth";
import { badRequest, json, parseBody, serverError, unauthorized } from "../lib/http";
import { planForTier, stripe } from "../lib/stripe";

interface CheckoutRequest {
  tier?: string;
}

/** POST /billing/checkout — create a Stripe Checkout session for a plan. */
export async function handler(
  event: APIGatewayProxyEventV2WithJWTAuthorizer,
): Promise<APIGatewayProxyResultV2> {
  try {
    const { userId, email } = getIdentity(event);

    let body: CheckoutRequest;
    try {
      body = parseBody<CheckoutRequest>(event.body, event.isBase64Encoded);
    } catch {
      return badRequest("Invalid JSON body");
    }

    const plan = planForTier(body.tier ?? "");
    if (!plan) return badRequest("Unknown plan");
    if (!plan.priceId) return serverError(new Error(`Stripe price not configured for ${plan.tier}`));

    const account = await getOrCreateAccount(userId, email);
    const appUrl = (process.env.APP_URL ?? "").replace(/\/$/, "");

    const session = await (await stripe()).checkout.sessions.create({
      mode: "subscription",
      line_items: [{ price: plan.priceId, quantity: 1 }],
      client_reference_id: userId,
      ...(account.stripeCustomerId
        ? { customer: account.stripeCustomerId }
        : { customer_email: email || undefined }),
      subscription_data: {
        metadata: { userId },
        // Starter starts as a free trial (card collected, not charged). It
        // converts to paid Starter when the trial ends.
        ...(plan.tier === "starter" ? { trial_period_days: 7 } : {}),
      },
      // Always collect a payment method, even during the trial.
      payment_method_collection: "always",
      metadata: { userId, tier: plan.tier },
      success_url: `${appUrl}/billing?status=success`,
      cancel_url: `${appUrl}/billing?status=cancelled`,
      allow_promotion_codes: true,
    });

    return json(200, { url: session.url });
  } catch (err) {
    if (err instanceof UnauthorizedError) return unauthorized();
    return serverError(err);
  }
}
