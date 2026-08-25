import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
  DynamoDBDocumentClient,
  GetCommand,
  TransactWriteCommand,
} from "@aws-sdk/lib-dynamodb";
import { UserFacingError } from "./errors";

const TABLE_NAME = process.env.TABLE_NAME ?? "";

const doc = DynamoDBDocumentClient.from(new DynamoDBClient({}), {
  marshallOptions: { removeUndefinedValues: true },
});

/**
 * Trial promo codes are DDB items minted out-of-band (scripts/create-promo.mjs)
 * and redeemed via POST /billing/promo. Each grants a fixed bundle of call
 * seconds to accounts that don't have a plan yet. Layout:
 *   PK PROMO#<CODE> / SK META           — the code itself (this shape)
 *   PK PROMO#<CODE> / SK USER#<userId>  — one redemption marker per redeemer
 */
export interface PromoCode {
  code: string;
  /** Call seconds granted on redemption. */
  grantSeconds: number;
  maxRedemptions: number;
  redemptions: number;
  /** ISO time after which the code stops working. */
  expiresAt?: string;
  note?: string;
  createdAt: string;
}

/** Codes are stored and matched uppercase; input is normalized here. */
export function normalizePromoCode(code: string): string {
  return code.trim().toUpperCase();
}

export class PromoExhaustedError extends UserFacingError {}
export class PromoAlreadyRedeemedError extends UserFacingError {}

export async function getPromoCode(code: string): Promise<PromoCode | null> {
  const res = await doc.send(
    new GetCommand({
      TableName: TABLE_NAME,
      Key: { PK: `PROMO#${normalizePromoCode(code)}`, SK: "META" },
    }),
  );
  if (!res.Item) return null;
  const { PK, SK, type, ...rest } = res.Item;
  return rest as unknown as PromoCode;
}

/**
 * Atomically consume one redemption of the code for this user: bumps the
 * counter only while under maxRedemptions, and writes a per-user marker so the
 * same account can never redeem the same code twice.
 */
export async function redeemPromoCode(code: string, userId: string, email: string): Promise<void> {
  const normalized = normalizePromoCode(code);
  const now = new Date().toISOString();
  try {
    await doc.send(
      new TransactWriteCommand({
        TransactItems: [
          {
            Update: {
              TableName: TABLE_NAME,
              Key: { PK: `PROMO#${normalized}`, SK: "META" },
              UpdateExpression: "ADD redemptions :one",
              ConditionExpression: "attribute_exists(PK) AND redemptions < maxRedemptions",
              ExpressionAttributeValues: { ":one": 1 },
            },
          },
          {
            Put: {
              TableName: TABLE_NAME,
              Item: {
                PK: `PROMO#${normalized}`,
                SK: `USER#${userId}`,
                type: "promo_redemption",
                userId,
                email,
                redeemedAt: now,
              },
              ConditionExpression: "attribute_not_exists(PK)",
            },
          },
        ],
      }),
    );
  } catch (err) {
    const reasons =
      err && typeof err === "object" && "CancellationReasons" in err
        ? ((err as { CancellationReasons?: { Code?: string }[] }).CancellationReasons ?? [])
        : [];
    if (reasons[1]?.Code === "ConditionalCheckFailed") {
      throw new PromoAlreadyRedeemedError("You've already used this code.");
    }
    if (reasons[0]?.Code === "ConditionalCheckFailed") {
      throw new PromoExhaustedError("That code has reached its redemption limit.");
    }
    throw err;
  }
}
