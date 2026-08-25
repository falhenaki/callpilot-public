import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from "aws-lambda";
import type Stripe from "stripe";
import {
  findAccountByStripeCustomer,
  setSubscription,
  STARTER_TRIAL_SECONDS,
  TIER_SECONDS,
  type Tier,
} from "../lib/accounts";
import { claimStripeEvent, releaseStripeEvent } from "../lib/ddb";
import { json } from "../lib/http";
import { planForPriceId, stripe } from "../lib/stripe";

/**
 * `current_period_end` lives on the Subscription in older Stripe API versions
 * and on the subscription item in newer ones — read whichever is present.
 */
function periodEndIso(sub: Stripe.Subscription): string | undefined {
  const s = sub as unknown as {
    current_period_end?: number;
    items?: { data?: { current_period_end?: number }[] };
  };
  const epoch = s.current_period_end ?? s.items?.data?.[0]?.current_period_end;
  return epoch ? new Date(epoch * 1000).toISOString() : undefined;
}

/**
 * POST /webhooks/stripe — keep the local subscription state in sync with
 * Stripe. Public route; authenticity is enforced via the signature.
 */
export async function handler(event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> {
  const rawBody = event.isBase64Encoded
    ? Buffer.from(event.body ?? "", "base64").toString("utf8")
    : (event.body ?? "");
  const signature = event.headers["stripe-signature"];
  const secret = process.env.STRIPE_WEBHOOK_SECRET ?? "";

  let stripeEvent: Stripe.Event;
  try {
    stripeEvent = stripe().webhooks.constructEvent(rawBody, signature ?? "", secret);
  } catch (err) {
    console.warn("Stripe signature verification failed", err);
    return json(400, { error: "Invalid signature" });
  }

  // Stripe delivers at least once and retries whenever we answer 5xx, so the
  // same event can arrive more than once. Several handlers below reset usage —
  // replaying one would hand the account another free bundle of call minutes.
  if (!(await claimStripeEvent(stripeEvent.id))) {
    console.info(`Skipping duplicate delivery of ${stripeEvent.type} (${stripeEvent.id})`);
    return json(200, { received: true, duplicate: true });
  }

  try {
    switch (stripeEvent.type) {
      case "checkout.session.completed": {
        const session = stripeEvent.data.object as Stripe.Checkout.Session;
        const userId = session.client_reference_id ?? session.metadata?.userId;
        const customerId = typeof session.customer === "string" ? session.customer : session.customer?.id;
        if (!userId || !customerId) break;

        // Resolve the purchased plan from the subscription's price.
        const subId = typeof session.subscription === "string" ? session.subscription : session.subscription?.id;
        let tier: Tier = "starter";
        let seconds = TIER_SECONDS.starter;
        let periodEnd: string | null = null;
        if (subId) {
          const sub = await stripe().subscriptions.retrieve(subId);
          const plan = planForPriceId(sub.items.data[0]?.price.id);
          if (plan) {
            tier = plan.tier;
            // Starter-Free while trialing (small quota); full bundle otherwise.
            seconds =
              sub.status === "trialing" && plan.tier === "starter"
                ? STARTER_TRIAL_SECONDS
                : plan.seconds;
          }
          periodEnd = periodEndIso(sub) ?? null;
        }

        await setSubscription(userId, {
          tier,
          secondsQuota: seconds,
          comped: false,
          resetUsage: true,
          stripeCustomerId: customerId,
          stripeSubscriptionId: subId ?? null,
          currentPeriodEnd: periodEnd,
        });
        break;
      }

      case "invoice.paid": {
        // A real payment — trial converting to paid, or a renewal. Grant the
        // full bundle for the tier and reset usage. Skip the $0 invoice Stripe
        // issues at trial start (no charge yet → keep the Starter-Free quota).
        const invoice = stripeEvent.data.object as Stripe.Invoice;
        if ((invoice.amount_paid ?? 0) <= 0) break;
        const customerId = typeof invoice.customer === "string" ? invoice.customer : invoice.customer?.id;
        if (!customerId) break;
        const account = await findAccountByStripeCustomer(customerId);
        if (!account || account.comped) break;
        const periodEnd = invoice.lines.data[0]?.period?.end;
        await setSubscription(account.userId, {
          tier: account.tier,
          secondsQuota: TIER_SECONDS[account.tier], // full bundle now they're paying
          resetUsage: true,
          currentPeriodEnd: periodEnd ? new Date(periodEnd * 1000).toISOString() : undefined,
        });
        break;
      }

      case "customer.subscription.updated": {
        const sub = stripeEvent.data.object as Stripe.Subscription;
        const customerId = typeof sub.customer === "string" ? sub.customer : sub.customer.id;
        const account = await findAccountByStripeCustomer(customerId);
        if (!account || account.comped) break;
        const plan = planForPriceId(sub.items.data[0]?.price.id);
        const updTier = plan?.tier ?? account.tier;
        const updSeconds = plan
          ? sub.status === "trialing" && plan.tier === "starter"
            ? STARTER_TRIAL_SECONDS
            : plan.seconds
          : account.secondsQuota;
        await setSubscription(account.userId, {
          tier: updTier,
          secondsQuota: updSeconds,
          stripeSubscriptionId: sub.id,
          currentPeriodEnd: periodEndIso(sub) ?? null,
        });
        break;
      }

      case "customer.subscription.deleted": {
        const sub = stripeEvent.data.object as Stripe.Subscription;
        const customerId = typeof sub.customer === "string" ? sub.customer : sub.customer.id;
        const account = await findAccountByStripeCustomer(customerId);
        if (!account || account.comped) break;
        await setSubscription(account.userId, {
          tier: "none",
          secondsQuota: 0,
          stripeSubscriptionId: null,
          currentPeriodEnd: null,
        });
        break;
      }

      default:
        break;
    }
  } catch (err) {
    // Genuinely retryable failure: drop the claim so Stripe's redelivery is
    // processed rather than skipped as a duplicate, then ask for the retry.
    console.error(`Error handling ${stripeEvent.type}`, err);
    try {
      await releaseStripeEvent(stripeEvent.id);
    } catch (releaseErr) {
      console.error(`Failed to release claim on ${stripeEvent.id}`, releaseErr);
    }
    return json(500, { error: "Handler error" });
  }

  return json(200, { received: true });
}
