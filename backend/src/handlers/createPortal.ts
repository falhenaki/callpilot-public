import type {
  APIGatewayProxyEventV2WithJWTAuthorizer,
  APIGatewayProxyResultV2,
} from "aws-lambda";
import { getOrCreateAccount } from "../lib/accounts";
import { getIdentity, UnauthorizedError } from "../lib/auth";
import { json, paymentRequired, serverError, unauthorized } from "../lib/http";
import { stripe } from "../lib/stripe";

/** POST /billing/portal — open the Stripe customer portal to manage/cancel. */
export async function handler(
  event: APIGatewayProxyEventV2WithJWTAuthorizer,
): Promise<APIGatewayProxyResultV2> {
  try {
    const { userId, email } = getIdentity(event);
    const account = await getOrCreateAccount(userId, email);
    if (!account.stripeCustomerId) {
      return paymentRequired("No billing account yet — subscribe to a plan first.");
    }

    const appUrl = (process.env.APP_URL ?? "").replace(/\/$/, "");
    const session = await (await stripe()).billingPortal.sessions.create({
      customer: account.stripeCustomerId,
      return_url: `${appUrl}/billing`,
    });
    return json(200, { url: session.url });
  } catch (err) {
    if (err instanceof UnauthorizedError) return unauthorized();
    return serverError(err);
  }
}
