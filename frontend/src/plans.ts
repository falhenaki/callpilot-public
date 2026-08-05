import type { Tier } from "./types";

/**
 * Pricing model: per-minute subscription bundles with a minimum billable
 * length per call. Each call bills max(MIN_BILLABLE_MINUTES, actual minutes),
 * which recovers the fixed per-task cost on short calls while letting long
 * calls pay for themselves. Premium features are gated to paid tiers.
 *
 * Free entry point: every new account gets a couple of free calls to try it.
 * After that you subscribe to a paid plan and get its full monthly bundle — the
 * free calls are a taster, not a discount on the plan. No standalone free tier.
 */
export const MIN_BILLABLE_MINUTES = 2;
/** New accounts get this many free calls before they need to subscribe. */
export const FREE_TRIAL_CALLS = 2;

export interface PlanCard {
  tier: Exclude<Tier, "none" | "comped">;
  name: string;
  price: string;
  period: string;
  minutes: string;
  blurb: string;
  features: string[];
  /** Small value-anchor pill, e.g. "3× the minutes of Starter". */
  valueNote?: string;
  /** Shown as a badge, e.g. the free-calls trial. */
  trial?: string;
  /** When set, the card leads with "Free" and the price renders as fine print. */
  freeLead?: boolean;
  highlight?: boolean;
}

export const PLAN_CARDS: PlanCard[] = [
  {
    tier: "starter",
    name: "Starter",
    price: "$19",
    period: "/mo",
    minutes: "60 minutes / month",
    blurb: "For the errands you’d rather hand off than make yourself.",
    trial: "Free trial",
    freeLead: true,
    features: [
      "Side-by-side call reports",
      "Call recordings & transcripts",
      "Negotiation on every call",
      "Per-task minute budgets",
    ],
  },
  {
    tier: "pro",
    name: "Pro",
    price: "$49",
    period: "/mo",
    minutes: "180 minutes / month",
    valueNote: "3× the minutes of Starter",
    blurb: "Shop around in bulk — quotes, bookings, and price checks.",
    highlight: true,
    features: [
      "Everything in Starter",
      "Call up to 5 numbers with one prompt",
      "Scheduled & recurring calls",
    ],
  },
  {
    tier: "scale",
    name: "Scale",
    price: "$199",
    period: "/mo",
    minutes: "800 minutes / month",
    valueNote: "Over 4× the minutes of Pro",
    blurb: "High-volume outreach for power users and small teams.",
    features: [
      "Everything in Pro",
      "Call up to 10 numbers at once",
    ],
  },
];

export const TIER_LABELS: Record<Tier, string> = {
  none: "No plan",
  trial: "Trial",
  starter: "Starter",
  pro: "Pro",
  scale: "Scale",
  comped: "Comped (unlimited)",
};

export const ENTERPRISE_EMAIL =
  (import.meta.env.VITE_ENTERPRISE_EMAIL as string | undefined) ?? "sales@example.com";
