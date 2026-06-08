import type { Tier } from "./types";

export interface PlanCard {
  tier: Exclude<Tier, "none" | "comped">;
  name: string;
  price: string;
  calls: string;
  blurb: string;
  highlight?: boolean;
}

export const PLAN_CARDS: PlanCard[] = [
  {
    tier: "starter",
    name: "Starter",
    price: "$9/mo",
    calls: "50 minutes / month",
    blurb: "For the occasional errand you'd rather not make yourself.",
  },
  {
    tier: "pro",
    name: "Pro",
    price: "$39/mo",
    calls: "500 minutes / month",
    blurb: "Shop around in bulk — quotes, bookings, and price checks.",
    highlight: true,
  },
  {
    tier: "scale",
    name: "Scale",
    price: "$199/mo",
    calls: "5,000 minutes / month",
    blurb: "High-volume outreach for power users and small teams.",
  },
];

export const TIER_LABELS: Record<Tier, string> = {
  none: "No plan",
  starter: "Starter",
  pro: "Pro",
  scale: "Scale",
  comped: "Comped (unlimited)",
};

export const ENTERPRISE_EMAIL =
  (import.meta.env.VITE_ENTERPRISE_EMAIL as string | undefined) ?? "sales@example.com";
