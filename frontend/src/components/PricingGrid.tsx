import { ENTERPRISE_EMAIL, PLAN_CARDS } from "../plans";
import type { Tier } from "../types";

interface Props {
  showActions?: boolean;
  currentTier?: Tier;
  busyTier?: string | null;
  onSubscribe?: (tier: string) => void;
}

/** Reusable 4-up pricing grid (3 self-serve plans + Enterprise quote). */
export default function PricingGrid({ showActions = true, currentTier, busyTier, onSubscribe }: Props) {
  return (
    <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-4">
      {PLAN_CARDS.map((plan) => {
        const isCurrent = currentTier === plan.tier;
        return (
          <div
            key={plan.tier}
            className={`flex flex-col rounded-2xl border bg-white p-6 ${
              plan.highlight ? "border-emerald-400 shadow-sm ring-1 ring-emerald-200" : "border-stone-200"
            }`}
          >
            {plan.highlight && (
              <span className="mb-2 inline-block w-fit rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-700">
                Most popular
              </span>
            )}
            <h3 className="font-semibold">{plan.name}</h3>
            <p className="mt-1 text-2xl font-bold">{plan.price}</p>
            <p className="mt-1 text-sm font-medium text-emerald-700">{plan.calls}</p>
            <p className="mt-2 flex-1 text-sm text-stone-600">{plan.blurb}</p>
            {showActions && (
              <button
                disabled={isCurrent || busyTier === plan.tier}
                onClick={() => onSubscribe?.(plan.tier)}
                className="mt-4 rounded-lg bg-emerald-600 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:cursor-default disabled:bg-stone-200 disabled:text-stone-500"
              >
                {isCurrent ? "Current plan" : busyTier === plan.tier ? "Redirecting…" : "Choose plan"}
              </button>
            )}
          </div>
        );
      })}

      {/* Enterprise */}
      <div className="flex flex-col rounded-2xl border border-stone-900 bg-stone-900 p-6 text-white">
        <h3 className="font-semibold">Enterprise</h3>
        <p className="mt-1 text-2xl font-bold">Custom</p>
        <p className="mt-1 text-sm font-medium text-emerald-300">Unlimited minutes</p>
        <p className="mt-2 flex-1 text-sm text-stone-300">
          Volume pricing, dedicated numbers, and onboarding for teams. Tell us what you need.
        </p>
        {showActions && (
          <a
            href={`mailto:${ENTERPRISE_EMAIL}?subject=CallPilot%20Enterprise%20quote`}
            className="mt-4 rounded-lg bg-white py-2 text-center text-sm font-semibold text-stone-900 hover:bg-stone-100"
          >
            Request a quote
          </a>
        )}
      </div>
    </div>
  );
}
