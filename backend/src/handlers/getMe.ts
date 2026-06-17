import type {
  APIGatewayProxyEventV2WithJWTAuthorizer,
  APIGatewayProxyResultV2,
} from "aws-lambda";
import { getOrCreateAccount } from "../lib/accounts";
import { getIdentity, UnauthorizedError } from "../lib/auth";
import { json, serverError, unauthorized } from "../lib/http";

/** GET /me — the caller's account + quota. */
export async function handler(
  event: APIGatewayProxyEventV2WithJWTAuthorizer,
): Promise<APIGatewayProxyResultV2> {
  try {
    const { userId, email, name } = getIdentity(event);
    const account = await getOrCreateAccount(userId, email, name);
    const secondsLeft = account.comped
      ? null
      : Math.max(0, (account.secondsQuota ?? 0) - (account.secondsUsed ?? 0));
    return json(200, {
      userId: account.userId,
      email: account.email,
      name: account.name ?? null,
      callbackNumber: account.callbackNumber ?? null,
      knowledge: account.knowledge ?? null,
      tier: account.tier,
      comped: account.comped,
      secondsQuota: account.secondsQuota ?? 0,
      secondsUsed: account.secondsUsed ?? 0,
      secondsRemaining: secondsLeft,
      minutesRemaining: secondsLeft === null ? null : Math.floor(secondsLeft / 60),
      currentPeriodEnd: account.currentPeriodEnd ?? null,
      hasSubscription: Boolean(account.stripeSubscriptionId),
    });
  } catch (err) {
    if (err instanceof UnauthorizedError) return unauthorized();
    return serverError(err);
  }
}
