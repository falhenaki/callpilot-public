import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
  DynamoDBDocumentClient,
  GetCommand,
  QueryCommand,
  TransactWriteCommand,
  UpdateCommand,
} from "@aws-sdk/lib-dynamodb";
import { callKey, clearChargePending } from "./ddb";

const TABLE_NAME = process.env.TABLE_NAME ?? "";

const doc = DynamoDBDocumentClient.from(new DynamoDBClient({}), {
  marshallOptions: { removeUndefinedValues: true },
});

export type Tier = "none" | "trial" | "starter" | "pro" | "scale" | "comped";

export interface Account {
  userId: string;
  email: string;
  /** Customer profile the voice agent can use on calls (e.g. to book under a name). */
  name?: string;
  callbackNumber?: string;
  /** Reusable knowledge/context applied to every call (account-level KB). */
  knowledge?: string;
  tier: Tier;
  /** Seconds of call time allowed in the current billing period (1 token = 300s). */
  secondsQuota: number;
  /** Seconds of call time consumed in the current billing period. */
  secondsUsed: number;
  /** True for promo-comped accounts — bypasses quota entirely. */
  comped: boolean;
  stripeCustomerId?: string;
  stripeSubscriptionId?: string;
  currentPeriodEnd?: string;
  createdAt: string;
  updatedAt: string;
}

/** 1 token = 5 minutes = 300 seconds. Plans grant whole tokens. */
export const TOKEN_SECONDS = 300;

/**
 * Per-minute billing with a minimum billable length per call. Each call is
 * charged max(MIN_BILLABLE_SECONDS, actual seconds), so a 40-second call counts
 * as 2 minutes — recovering the fixed per-task cost on short calls.
 */
export const MIN_BILLABLE_SECONDS = 120;

/** Seconds a call draws from the balance, applying the 2-minute minimum. */
export function billableSeconds(actualSecs: number): number {
  return Math.max(MIN_BILLABLE_SECONDS, Math.round(actualSecs));
}

/**
 * Quota during the Starter free trial (Starter-Free) — roughly two calls. A
 * card is required to start the trial (Stripe collects it but doesn't charge
 * during the trial window); when the trial converts to paid (Starter-Paid),
 * the webhook grants the full Starter bundle. New accounts start at 0 — no
 * calls without a card on file.
 */
export const STARTER_TRIAL_SECONDS = 10 * 60;

export const TIER_SECONDS: Record<Tier, number> = {
  none: 0,
  trial: 60 * 60, // default trial-code grant; the actual grant comes from the promo item
  starter: 60 * 60, //  60 min
  pro: 180 * 60, //    180 min
  scale: 800 * 60, //  800 min
  comped: 1_000_000 * TOKEN_SECONDS,
};

function accountKey(userId: string) {
  return { PK: `USER#${userId}`, SK: "ACCOUNT" };
}

function clean(item: Record<string, unknown>): Account {
  const { PK, SK, GSI2PK, type, usageResetEvents, ...rest } = item;
  return rest as unknown as Account;
}

/**
 * Fetch the account, creating a default (tier `none`, 0 quota) on first access.
 * `name` (from the Cognito sign-up attribute) seeds the profile on creation, and
 * backfills an existing account that predates name collection / was created lazily.
 */
export async function getOrCreateAccount(
  userId: string,
  email: string,
  name?: string,
): Promise<Account> {
  const cleanName = name?.trim() || undefined;
  const existing = await getAccount(userId);
  if (existing) {
    // Backfill the name once we know it but it was never stored (e.g. account
    // auto-created before the name reached us, or pre-dates name collection).
    // Targeted update so we never clobber callbackNumber / knowledge, and
    // if_not_exists guards against a name set concurrently.
    if (cleanName && !existing.name) {
      await doc.send(
        new UpdateCommand({
          TableName: TABLE_NAME,
          Key: accountKey(userId),
          UpdateExpression: "SET #name = if_not_exists(#name, :name), updatedAt = :now",
          ExpressionAttributeNames: { "#name": "name" },
          ExpressionAttributeValues: { ":name": cleanName, ":now": new Date().toISOString() },
        }),
      );
      return { ...existing, name: cleanName };
    }
    return existing;
  }

  const now = new Date().toISOString();
  const account: Account = {
    userId,
    email,
    name: cleanName,
    tier: "none",
    secondsQuota: 0, // no calls until a card is on file (Starter trial)
    secondsUsed: 0,
    comped: false,
    createdAt: now,
    updatedAt: now,
  };
  // Conditional put avoids clobbering a record created by a concurrent request.
  await doc.send(
    new UpdateCommand({
      TableName: TABLE_NAME,
      Key: accountKey(userId),
      UpdateExpression:
        "SET #type = :type, userId = :userId, email = if_not_exists(email, :email), tier = if_not_exists(tier, :tier), secondsQuota = if_not_exists(secondsQuota, :zero), secondsUsed = if_not_exists(secondsUsed, :zero), comped = if_not_exists(comped, :false), createdAt = if_not_exists(createdAt, :now), updatedAt = :now" +
        (cleanName ? ", #name = if_not_exists(#name, :name)" : ""),
      ExpressionAttributeNames: { "#type": "type", ...(cleanName ? { "#name": "name" } : {}) },
      ExpressionAttributeValues: {
        ":type": "account",
        ":userId": userId,
        ":email": email,
        ":tier": "none",
        ":zero": 0,
        ":false": false,
        ":now": now,
        ...(cleanName ? { ":name": cleanName } : {}),
      },
    }),
  );
  return (await getAccount(userId)) ?? account;
}

export async function getAccount(userId: string): Promise<Account | null> {
  const res = await doc.send(new GetCommand({ TableName: TABLE_NAME, Key: accountKey(userId) }));
  return res.Item ? clean(res.Item) : null;
}

export async function findAccountByStripeCustomer(customerId: string): Promise<Account | null> {
  const res = await doc.send(
    new QueryCommand({
      TableName: TABLE_NAME,
      IndexName: "GSI2",
      KeyConditionExpression: "GSI2PK = :pk",
      ExpressionAttributeValues: { ":pk": `STRIPE#${customerId}` },
      Limit: 1,
    }),
  );
  const item = res.Items?.[0];
  return item ? clean(item) : null;
}

/**
 * Apply a subscription change (from Stripe) or a promo comp.
 *
 * Returns false when `resetUsageFor` names a grant this account has already
 * applied, in which case *nothing* is written. Skipping the whole update (not
 * just the reset) is deliberate: a replay carries the same tier/quota/period
 * values it originally did, so re-applying them would only risk clobbering a
 * newer event's values with stale ones.
 */
export async function setSubscription(
  userId: string,
  attrs: {
    tier: Tier;
    secondsQuota: number;
    comped?: boolean;
    /**
     * Zero `secondsUsed`, keyed by the grant doing it (the Stripe event id, or
     * `PROMO#<code>`). The key — not a bare boolean — is the whole point: it
     * makes the reset idempotent per grant, so a Stripe redelivery can't hand
     * out a second bundle of call minutes. Omit to leave usage untouched.
     */
    resetUsageFor?: string;
    stripeCustomerId?: string;
    stripeSubscriptionId?: string | null;
    currentPeriodEnd?: string | null;
  },
): Promise<boolean> {
  const names: Record<string, string> = { "#tier": "tier", "#type": "type" };
  const values: Record<string, unknown> = {
    ":tier": attrs.tier,
    ":quota": attrs.secondsQuota,
    ":type": "account",
    ":now": new Date().toISOString(),
  };
  const sets = ["#tier = :tier", "secondsQuota = :quota", "#type = :type", "updatedAt = :now"];
  const adds: string[] = [];

  if (attrs.resetUsageFor) {
    values[":zero"] = 0;
    sets.push("secondsUsed = :zero");
    // Remember every grant applied, not just the most recent one: two grants
    // can land seconds apart (checkout.session.completed then invoice.paid),
    // and a retry of the older one must still be recognised as already applied.
    // ~35 bytes per grant, one grant per billing period — centuries away from
    // the 400KB item limit.
    values[":grant"] = attrs.resetUsageFor;
    values[":grantSet"] = new Set([attrs.resetUsageFor]);
    adds.push("usageResetEvents :grantSet");
  }
  if (attrs.comped !== undefined) {
    values[":comped"] = attrs.comped;
    sets.push("comped = :comped");
  }
  if (attrs.stripeCustomerId) {
    values[":cust"] = attrs.stripeCustomerId;
    values[":gsi2"] = `STRIPE#${attrs.stripeCustomerId}`;
    sets.push("stripeCustomerId = :cust", "GSI2PK = :gsi2");
  }
  if (attrs.stripeSubscriptionId !== undefined) {
    values[":sub"] = attrs.stripeSubscriptionId ?? null;
    sets.push("stripeSubscriptionId = :sub");
  }
  if (attrs.currentPeriodEnd !== undefined) {
    values[":cpe"] = attrs.currentPeriodEnd ?? null;
    sets.push("currentPeriodEnd = :cpe");
  }

  // Apply the grant only if this account hasn't already recorded it.
  const guard = attrs.resetUsageFor
    ? "attribute_not_exists(usageResetEvents) OR NOT contains(usageResetEvents, :grant)"
    : undefined;

  try {
    await doc.send(
      new UpdateCommand({
        TableName: TABLE_NAME,
        Key: accountKey(userId),
        UpdateExpression:
          `SET ${sets.join(", ")}` + (adds.length ? ` ADD ${adds.join(", ")}` : ""),
        ExpressionAttributeNames: names,
        ExpressionAttributeValues: values,
        ...(guard ? { ConditionExpression: guard } : {}),
      }),
    );
    return true;
  } catch (err) {
    if (err instanceof Error && err.name === "ConditionalCheckFailedException") {
      console.info(`Grant ${attrs.resetUsageFor} already applied to ${userId} — skipping`);
      return false;
    }
    throw err;
  }
}

/** Update the customer profile (name / callback number / knowledge) used on calls. */
export async function updateProfile(
  userId: string,
  attrs: { name?: string; callbackNumber?: string; knowledge?: string },
): Promise<void> {
  await doc.send(
    new UpdateCommand({
      TableName: TABLE_NAME,
      Key: accountKey(userId),
      UpdateExpression: "SET #name = :name, callbackNumber = :cb, knowledge = :kn, updatedAt = :now",
      ExpressionAttributeNames: { "#name": "name" },
      ExpressionAttributeValues: {
        ":name": attrs.name ?? null,
        ":cb": attrs.callbackNumber ?? null,
        ":kn": attrs.knowledge ?? null,
        ":now": new Date().toISOString(),
      },
    }),
  );
}

/**
 * Attributes to write on the update that finalizes a billable call, marking the
 * charge as owed. `chargeCall` clears the marker when billing settles, so a
 * charge that fails (or finds no account yet) is retried by the sweep instead of
 * being lost the moment the call goes terminal.
 */
export function chargePendingMarker(
  durationSecs: number | undefined,
  comped: boolean,
): { chargePending?: boolean } {
  return !comped && durationSecs ? { chargePending: true } : {};
}

/**
 * Outcome of a charge attempt.
 * - `charged` — the seconds were deducted by this attempt.
 * - `already-charged` — another path got there first; nothing owed.
 * - `not-billable` — comped account or no call time to charge.
 * - `pending` — nothing could be settled yet (the account record isn't readable,
 *   or the write failed); the call keeps its `chargePending` marker and the
 *   sweep retries it.
 */
export type ChargeResult = "charged" | "already-charged" | "not-billable" | "pending";

/** True when a transaction was cancelled by the condition on the given item. */
function conditionFailedOn(err: unknown, index: number): boolean {
  const reasons = (err as { CancellationReasons?: { Code?: string }[] }).CancellationReasons;
  return reasons?.[index]?.Code === "ConditionalCheckFailed";
}

/** Drop the retry marker on a call that is settled; never fatal to the charge. */
async function settle(taskId: string, callId: string): Promise<void> {
  await clearChargePending(taskId, callId).catch((err) =>
    console.error(`chargeCall: could not settle ${taskId}/${callId}`, err),
  );
}

/**
 * Charge one finished call against the account's quota — the single entry point
 * for call billing, so every path (poll-driven reconcile, the ElevenLabs
 * post-call webhook, and the sweep's retry, whichever wins the race) charges the
 * same amount exactly once.
 *
 * The guard and the deduction are one transaction: marking the call charged and
 * adding the seconds either both apply or neither does. That makes a retry safe
 * whatever went wrong — a second attempt after an ambiguous failure is refused
 * by the call's own condition if the first one landed, so seconds can never be
 * charged twice, and never silently lost either. Both items must already exist,
 * so a stale key can't upsert a phantom call or account.
 */
export async function chargeCall(
  userId: string,
  taskId: string,
  callId: string,
  durationSecs: number | undefined,
  comped: boolean,
): Promise<ChargeResult> {
  // Comped accounts bypass quota whatever the call ran to, so any marker on the
  // call is stale and safe to drop.
  if (comped) {
    await settle(taskId, callId);
    return "not-billable";
  }

  // Having no duration is only *this* caller's view of the call: the webhook's
  // duration is optional metadata and reconcile's can be absent too, while
  // another path may already have marked the call pending off a real one.
  // Clearing here would drop that charge for good, so leave the marker alone —
  // the sweep reads the duration off the call item itself and settles it there.
  if (!durationSecs) return "not-billable";

  const secs = billableSeconds(durationSecs);
  try {
    await doc.send(
      new TransactWriteCommand({
        TransactItems: [
          {
            Update: {
              TableName: TABLE_NAME,
              Key: callKey(taskId, callId),
              UpdateExpression: "SET charged = :true, chargedSecs = :secs REMOVE chargePending",
              ConditionExpression:
                "attribute_exists(SK) AND (attribute_not_exists(charged) OR charged = :false)",
              ExpressionAttributeValues: { ":true": true, ":false": false, ":secs": secs },
            },
          },
          {
            Update: {
              TableName: TABLE_NAME,
              Key: accountKey(userId),
              UpdateExpression: "ADD secondsUsed :secs SET updatedAt = :now",
              ConditionExpression: "attribute_exists(SK)",
              ExpressionAttributeValues: { ":secs": secs, ":now": new Date().toISOString() },
            },
          },
        ],
      }),
    );
    return "charged";
  } catch (err) {
    // The call already carries a charge (or no longer exists) — settled either
    // way, so drop the marker rather than retrying forever.
    if (conditionFailedOn(err, 0)) {
      await settle(taskId, callId);
      return "already-charged";
    }
    // No account row to charge, or the write failed. Nothing was deducted (the
    // transaction is all-or-nothing), so leave the marker for the sweep.
    if (conditionFailedOn(err, 1)) {
      console.warn(`chargeCall: no account ${userId} for call ${taskId}/${callId} — retrying later`);
    } else {
      console.error(`chargeCall: charge failed for ${taskId}/${callId} — retrying later`, err);
    }
    return "pending";
  }
}

export function secondsRemaining(account: Account): number {
  if (account.comped) return Number.POSITIVE_INFINITY;
  return Math.max(0, (account.secondsQuota ?? 0) - (account.secondsUsed ?? 0));
}

/** Pro-and-above (or comped). Gates premium features below. */
export function isProOrAbove(account: Account): boolean {
  return account.comped || account.tier === "pro" || account.tier === "scale";
}

/**
 * How many numbers one task may call with a single prompt. Single-number on
 * Free/Starter; multi-number is the Pro-and-above "shop around" capability.
 */
export function maxBusinessesPerTask(account: Account): number {
  if (account.comped || account.tier === "scale") return 10;
  if (account.tier === "pro") return 5;
  return 1; // free trial + starter
}

/**
 * Scheduling, recurring calls, and calling multiple numbers with one prompt are
 * Pro-and-above features. Free trial and Starter place a single call on demand.
 */
export function canSchedule(account: Account): boolean {
  return isProOrAbove(account);
}
