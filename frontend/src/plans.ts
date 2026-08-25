import type { ListKey, StringKey } from "./i18n";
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

/**
 * Prices and tiers are data; everything readable is a message-catalogue key —
 * run `name`/`minutes`/`blurb`/`valueNote`/`trial`/`period` through `t()` and
 * `features` through `tList()`.
 */
export interface PlanCard {
  tier: Exclude<Tier, "none" | "comped">;
  name: StringKey;
  price: string;
  period: StringKey;
  minutes: StringKey;
  blurb: StringKey;
  features: ListKey;
  /** Small value-anchor pill, e.g. "3× the minutes of Starter". */
  valueNote?: StringKey;
  /** Shown as a badge, e.g. the free-calls trial. */
  trial?: StringKey;
  /** When set, the card leads with "Free" and the price renders as fine print. */
  freeLead?: boolean;
  highlight?: boolean;
}

export const PLAN_CARDS: PlanCard[] = [
  {
    tier: "starter",
    name: "plans.starter.name",
    price: "$19",
    period: "plans.period",
    minutes: "plans.starter.minutes",
    blurb: "plans.starter.blurb",
    trial: "plans.starter.trial",
    freeLead: true,
    features: "plans.starter.features",
  },
  {
    tier: "pro",
    name: "plans.pro.name",
    price: "$49",
    period: "plans.period",
    minutes: "plans.pro.minutes",
    valueNote: "plans.pro.valueNote",
    blurb: "plans.pro.blurb",
    highlight: true,
    features: "plans.pro.features",
  },
  {
    tier: "scale",
    name: "plans.scale.name",
    price: "$199",
    period: "plans.period",
    minutes: "plans.scale.minutes",
    valueNote: "plans.scale.valueNote",
    blurb: "plans.scale.blurb",
    features: "plans.scale.features",
  },
];

export const TIER_LABELS: Record<Tier, StringKey> = {
  none: "tier.none",
  trial: "tier.trial",
  starter: "tier.starter",
  pro: "tier.pro",
  scale: "tier.scale",
  comped: "tier.comped",
};

export const ENTERPRISE_EMAIL =
  (import.meta.env.VITE_ENTERPRISE_EMAIL as string | undefined) ?? "sales@example.com";
