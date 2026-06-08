import Stripe from "stripe";
import type { Tier } from "./accounts";

let cached: Stripe | null = null;

export function stripe(): Stripe {
  if (cached) return cached;
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("Missing STRIPE_SECRET_KEY");
  cached = new Stripe(key);
  return cached;
}

export interface PlanDef {
  tier: Exclude<Tier, "none" | "comped">;
  priceId: string;
  /** Call-time granted per period, in seconds (1 token = 300s). */
  seconds: number;
}

const TOKEN = 300;

/** The three self-serve subscription plans, keyed by Stripe price ID (from env). */
export function plans(): PlanDef[] {
  return [
    { tier: "starter", priceId: process.env.STRIPE_PRICE_STARTER ?? "", seconds: 10 * TOKEN }, // 50 min
    { tier: "pro", priceId: process.env.STRIPE_PRICE_PRO ?? "", seconds: 100 * TOKEN }, // 500 min
    { tier: "scale", priceId: process.env.STRIPE_PRICE_SCALE ?? "", seconds: 1000 * TOKEN }, // 5000 min
  ];
}

export function planForPriceId(priceId: string | undefined): PlanDef | undefined {
  if (!priceId) return undefined;
  return plans().find((p) => p.priceId === priceId);
}

export function planForTier(tier: string): PlanDef | undefined {
  return plans().find((p) => p.tier === tier);
}
