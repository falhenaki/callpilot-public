import Stripe from "stripe";
import { TIER_SECONDS, type Tier } from "./accounts";
import { getStripeSecretKey } from "./secrets";

/**
 * The secret key is fetched from SSM at runtime (see lib/secrets.ts), so the
 * client can't be built at module load. It's rebuilt only when the key itself
 * changes, so a rotation is picked up without a redeploy.
 */
let cached: { key: string; client: Stripe } | null = null;

export async function stripe(): Promise<Stripe> {
  const key = await getStripeSecretKey();
  if (!cached || cached.key !== key) cached = { key, client: new Stripe(key) };
  return cached.client;
}

export interface PlanDef {
  tier: Exclude<Tier, "none" | "trial" | "comped">;
  priceId: string;
  /** Call-time granted per period, in seconds (1 token = 300s). */
  seconds: number;
}

/**
 * The three self-serve subscription plans, keyed by Stripe price ID (from env).
 * Granted minutes come from TIER_SECONDS so the bundle size is defined once.
 */
export function plans(): PlanDef[] {
  return [
    { tier: "starter", priceId: process.env.STRIPE_PRICE_STARTER ?? "", seconds: TIER_SECONDS.starter }, // 60 min
    { tier: "pro", priceId: process.env.STRIPE_PRICE_PRO ?? "", seconds: TIER_SECONDS.pro }, // 180 min
    { tier: "scale", priceId: process.env.STRIPE_PRICE_SCALE ?? "", seconds: TIER_SECONDS.scale }, // 800 min
  ];
}

export function planForPriceId(priceId: string | undefined): PlanDef | undefined {
  if (!priceId) return undefined;
  return plans().find((p) => p.priceId === priceId);
}

export function planForTier(tier: string): PlanDef | undefined {
  return plans().find((p) => p.tier === tier);
}
