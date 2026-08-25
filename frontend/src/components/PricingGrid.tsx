import { Check, TrendingUp } from "lucide-react";
import { ENTERPRISE_EMAIL, FREE_TRIAL_CALLS, MIN_BILLABLE_MINUTES, PLAN_CARDS } from "../plans";
import type { Tier } from "../types";
import { useI18n } from "@/i18n";
import { BorderBeam } from "@/components/ui/border-beam";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface Props {
  showActions?: boolean;
  currentTier?: Tier;
  busyTier?: string | null;
  onSubscribe?: (tier: string) => void;
}

/** Per-minute subscription bundles (Starter's first month is free) + Enterprise quote. */
export default function PricingGrid({ showActions = true, currentTier, busyTier, onSubscribe }: Props) {
  const { t, tList } = useI18n();
  return (
    <div className="space-y-4">
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {PLAN_CARDS.map((plan) => {
          const isCurrent = currentTier === plan.tier;
          return (
            <div
              key={plan.tier}
              className={cn(
                "relative flex flex-col overflow-hidden rounded-2xl border bg-card/50 p-6 backdrop-blur-sm transition-colors",
                plan.highlight
                  ? "border-primary/40 bg-card/60 shadow-[var(--glow-soft)]"
                  : "border-border/70 hover:border-primary/30",
              )}
            >
              {plan.highlight && (
                <BorderBeam
                  size={70}
                  duration={8}
                  colorFrom="oklch(0.82 0.162 168)"
                  colorTo="oklch(0.78 0.128 210)"
                />
              )}
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold tracking-tight">{t(plan.name)}</h3>
                {plan.highlight ? (
                  <span className="telemetry rounded-full border border-primary/30 bg-primary/10 px-2 py-0.5 text-primary">
                    {t("grid.mostPopular")}
                  </span>
                ) : plan.trial ? (
                  <span className="telemetry rounded-full border border-primary/30 bg-primary/10 px-2 py-0.5 text-primary">
                    {t(plan.trial)}
                  </span>
                ) : null}
              </div>

              {plan.freeLead ? (
                <>
                  <div className="mt-4 flex items-baseline gap-2">
                    <span className="font-mono text-3xl font-semibold tracking-tight tabular-nums">
                      {t("grid.free")}
                    </span>
                    <span className="text-sm text-muted-foreground">{t("grid.toStart")}</span>
                  </div>
                  <p className="mt-1 text-sm font-medium">
                    {t("grid.freeCalls", { count: FREE_TRIAL_CALLS })}
                  </p>
                </>
              ) : (
                <>
                  <div className="mt-4 flex items-baseline gap-1">
                    <span className="font-mono text-3xl font-semibold tracking-tight tabular-nums">{plan.price}</span>
                    <span className="text-sm text-muted-foreground">{t(plan.period)}</span>
                  </div>
                  <p className="mt-1 text-sm font-medium">{t(plan.minutes)}</p>
                  {plan.valueNote && (
                    <span className="mt-2 inline-flex w-fit items-center gap-1 rounded-full border border-primary/25 bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary">
                      <TrendingUp className="size-3" aria-hidden="true" />
                      {t(plan.valueNote)}
                    </span>
                  )}
                </>
              )}
              <p className="mt-3 text-sm text-muted-foreground">{t(plan.blurb)}</p>

              <ul className="mt-5 space-y-2.5 text-sm">
                {tList(plan.features).map((feature) => (
                  <li key={feature} className="flex items-start gap-2.5">
                    <Check className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                    <span className="text-muted-foreground">{feature}</span>
                  </li>
                ))}
              </ul>

              {showActions && (
                <Button
                  variant={plan.highlight ? "default" : "outline"}
                  disabled={isCurrent || busyTier === plan.tier}
                  onClick={() => onSubscribe?.(plan.tier)}
                  className="mt-6 w-full"
                >
                  {isCurrent
                    ? t("grid.currentPlan")
                    : busyTier === plan.tier
                      ? t("grid.redirecting")
                      : plan.trial
                        ? t("grid.startFree")
                        : t("grid.choosePlan")}
                </Button>
              )}

              {plan.freeLead && (
                <p className="mt-2 text-[11px] leading-snug text-muted-foreground">
                  {t("grid.trialFinePrint", {
                    count: FREE_TRIAL_CALLS,
                    price: plan.price,
                    period: t(plan.period),
                  })}
                </p>
              )}
            </div>
          );
        })}

        {/* Enterprise */}
        <div className="flex flex-col rounded-2xl border border-primary/25 bg-card/40 p-6 backdrop-blur-sm">
          <h3 className="text-sm font-semibold tracking-tight">{t("grid.enterprise")}</h3>
          <div className="mt-4 flex items-baseline gap-1">
            <span className="font-mono text-3xl font-semibold tracking-tight tabular-nums">
              {t("grid.enterprise.price")}
            </span>
          </div>
          <p className="mt-1 text-sm font-medium">{t("grid.enterprise.minutes")}</p>
          <p className="mt-3 text-sm text-muted-foreground">{t("grid.enterprise.blurb")}</p>

          <ul className="mt-5 space-y-2.5 text-sm">
            {tList("grid.enterprise.features").map((feature) => (
              <li key={feature} className="flex items-start gap-2.5">
                <Check className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                <span className="text-muted-foreground">{feature}</span>
              </li>
            ))}
          </ul>

          {showActions && (
            <Button asChild variant="outline" className="mt-6 w-full">
              <a href={`mailto:${ENTERPRISE_EMAIL}?subject=CallPilot%20Enterprise%20quote`}>
                {t("grid.enterprise.cta")}
              </a>
            </Button>
          )}
        </div>
      </div>

      <p className="text-center text-xs text-muted-foreground">
        {t("grid.footnote", { free: FREE_TRIAL_CALLS, min: MIN_BILLABLE_MINUTES })}
      </p>
    </div>
  );
}
