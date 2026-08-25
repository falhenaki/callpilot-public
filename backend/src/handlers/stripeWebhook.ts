import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from "aws-lambda";
import type Stripe from "stripe";
import {
  findAccountByStripeCustomer,
  setSubscription,
  STARTER_TRIAL_SECONDS,
  TIER_SECONDS,
  type Tier,
} from "../lib/accounts";
import {
  claimStripeEvent,
  completeStripeEvent,
  releaseStripeEvent,
  type StripeEventClaim,
} from "../lib/ddb";
import { json } from "../lib/http";
import { getStripeWebhookSecret } from "../lib/secrets";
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

  // Resolved OUTSIDE the try below: that catch means "the caller sent a bad
  // signature" and answers 400. A missing parameter name or an SSM failure is
  // ours, not the caller's — it must throw so Stripe retries and ops sees it,
  // rather than being reported back as an invalid signature.
  // (constructEvent verifies the HMAC locally; the client is only needed for
  // the API call further down.)
  const secret = await getStripeWebhookSecret();
  const client = await stripe();

  let stripeEvent: Stripe.Event;
  try {
    stripeEvent = client.webhooks.constructEvent(rawBody, signature ?? "", secret);
  } catch (err) {
    console.warn("Stripe signature verification failed", err);
    return json(400, { error: "Invalid signature" });
  }

  // Stripe delivers at least once and retries whenever we answer 5xx, so the
  // same event can arrive more than once. Several handlers below reset usage —
  // replaying one would hand the account another free bundle of call minutes.
  let claim: StripeEventClaim;
  try {
    claim = await claimStripeEvent(stripeEvent.id);
  } catch (err) {
    // Couldn't even reach the marker (throttle, transient DDB failure). Don't
    // process blind — let Stripe retry.
    console.error(`Failed to claim ${stripeEvent.id}`, err);
    return json(500, { error: "Claim failed" });
  }
  if (claim.outcome === "completed") {
    console.info(`Skipping duplicate delivery of ${stripeEvent.type} (${stripeEvent.id})`);
    return json(200, { received: true, duplicate: true });
  }
  if (claim.outcome === "in_flight") {
    // Another delivery is mid-flight. Its outcome is unknown, so acking here
    // could lose the event — ask Stripe to come back once the lease settles.
    console.warn(`${stripeEvent.id} is already being processed — asking for a retry`);
    return json(500, { error: "Event already in flight" });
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
          const sub = await client.subscriptions.retrieve(subId);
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
          resetUsageFor: stripeEvent.id,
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
          resetUsageFor: stripeEvent.id,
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
    // Genuinely retryable failure. The switch bodies are multi-step, so part of
    // the work may already have landed — the retry is safe because the grants
    // themselves are keyed by event id. Drop our lease so Stripe's redelivery
    // runs now rather than waiting the lease out.
    console.error(`Error handling ${stripeEvent.type}`, err);
    try {
      await releaseStripeEvent(stripeEvent.id, claim.token);
    } catch (releaseErr) {
      console.error(`Failed to release claim on ${stripeEvent.id}`, releaseErr);
    }
    return json(500, { error: "Handler error" });
  }

  try {
    if (!(await completeStripeEvent(stripeEvent.id, claim.token))) {
      console.warn(`Lease on ${stripeEvent.id} was stolen before it completed`);
    }
  } catch (err) {
    // Handling succeeded; only the bookkeeping failed. Ack anyway — a 500 would
    // buy a redundant retry of work that already landed. Without the durable
    // marker the lease just ages out, so a delivery parked on `in_flight` may
    // re-run this event; that is wasted work, not a double grant, because the
    // grants are keyed per event and every other case sets absolute state.
    console.error(`Failed to record ${stripeEvent.id} as handled`, err);
  }

  return json(200, { received: true });
}
