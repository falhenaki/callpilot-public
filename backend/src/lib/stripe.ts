import Stripe from "stripe";
import { TIER_SECONDS, type Tier } from "./accounts";

let cached: Stripe | null = null;

export function stripe(): Stripe {
  if (cached) return cached;
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("Missing STRIPE_SECRET_KEY");
  cached = new Stripe(key);
  return cached;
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
