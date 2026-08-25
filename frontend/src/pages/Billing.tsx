import { useEffect, useState } from "react";
import { Check, Clock, ShieldCheck, Sparkles } from "lucide-react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAccount } from "../account/AccountContext";
import { api } from "../api";
import { takePendingTask } from "../draft";
import PricingGrid from "../components/PricingGrid";
import { TIER_LABELS } from "../plans";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n";
import { cn } from "@/lib/utils";

export default function Billing() {
  const { account, reload } = useAccount();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const { t, fmt } = useI18n();
  const [busyTier, setBusyTier] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [promo, setPromo] = useState("");
  const [promoMsg, setPromoMsg] = useState<string | null>(null);
  const [showPromo, setShowPromo] = useState(false);
  const [resuming, setResuming] = useState(false);

  // Returning from Stripe Checkout. If the visitor had a call waiting (they hit
  // the card gate mid-flow), wait for the webhook to grant the trial quota, then
  // place the call and jump to it. Otherwise just refresh account state.
  useEffect(() => {
    if (params.get("status") !== "success") return;
    let cancelled = false;
    (async () => {
      await reload();
      const pending = takePendingTask();
      if (!pending) {
        setParams({}, { replace: true });
        return;
      }
      setResuming(true);
      for (let i = 0; i < 8 && !cancelled; i++) {
        try {
          const acct = await api.getMe();
          if (acct.comped || (acct.secondsQuota ?? 0) > 0) break;
        } catch {
          /* keep waiting for the webhook */
        }
        await new Promise((r) => setTimeout(r, 1500));
      }
      if (cancelled) return;
      try {
        const task = await api.createTask(
          pending.description,
          pending.businesses,
          pending.voiceId,
          pending.language,
          pending.context,
          pending.budgetMinutes,
          pending.style,
        );
        await reload();
        navigate(`/tasks/${task.taskId}`);
      } catch {
        setResuming(false);
        setParams({}, { replace: true });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [params, reload, setParams, navigate]);

  const subscribe = async (tier: string) => {
    setError(null);
    setBusyTier(tier);
    try {
      const { url } = await api.checkout(tier);
      window.location.href = url;
    } catch (err) {
      setError(err instanceof Error ? err.message : t("billing.checkoutError"));
      setBusyTier(null);
    }
  };

  const openPortal = async () => {
    setError(null);
    try {
      const { url } = await api.portal();
      window.location.href = url;
    } catch (err) {
      setError(err instanceof Error ? err.message : t("billing.portalError"));
    }
  };

  const redeem = async (e: React.FormEvent) => {
    e.preventDefault();
    setPromoMsg(null);
    try {
      const res = await api.redeemPromo(promo.trim());
      setPromo("");
      setPromoMsg(
        res.tier === "comped"
          ? t("billing.promoComped")
          : t("billing.promoMinutes", { count: res.grantedMinutes ?? 60 }),
      );
      await reload();
    } catch (err) {
      setPromoMsg(err instanceof Error ? err.message : t("billing.promoError"));
    }
  };

  const onTrial = !!account && !account.comped && account.tier === "none";
  const subscribed = !!account?.hasSubscription;
  const usedMin = Math.floor((account?.secondsUsed ?? 0) / 60);
  const quotaMin = Math.floor((account?.secondsQuota ?? 0) / 60);
  const remainingMin = Math.max(0, quotaMin - usedMin);
  const pct = quotaMin > 0 ? Math.min(100, Math.round((usedMin / quotaMin) * 100)) : 0;
  const low = !account?.comped && remainingMin <= Math.max(1, Math.round(quotaMin * 0.25));

  return (
    <div className="mx-auto max-w-5xl space-y-10 py-2">
      <div>
        <p className="telemetry text-primary">{t("billing.kicker")}</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">{t("billing.title")}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t("billing.body")}</p>
      </div>

      {resuming && (
        <div className="rounded-xl border border-primary/30 bg-primary/10 p-3 text-sm font-medium text-foreground backdrop-blur-sm">
          {t("billing.resuming")}
        </div>
      )}

      {params.get("status") === "cancelled" && (
        <div className="rounded-xl border border-border/70 bg-card/50 p-3 text-sm text-muted-foreground backdrop-blur-sm">
          {t("billing.cancelled")}
        </div>
      )}

      {/* Usage meter — loss aversion: show what's being consumed / what's left */}
      {account && (
        <section className="rounded-2xl border border-border/70 bg-card/50 p-5 backdrop-blur-sm">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="telemetry text-muted-foreground">
                {onTrial ? t("billing.freeTrial") : t("billing.currentPlan")}
              </p>
              <p className="mt-1 text-lg font-semibold tracking-tight">
                {onTrial ? t("billing.twoFreeCalls") : t(TIER_LABELS[account.tier])}
              </p>
            </div>
            {subscribed && (
              <Button variant="outline" size="sm" onClick={openPortal}>
                {t("billing.manage")}
              </Button>
            )}
          </div>

          {account.comped ? (
            <p className="mt-3 flex items-center gap-2 text-sm text-muted-foreground">
              <Sparkles className="size-4 text-primary" aria-hidden="true" /> {t("billing.unlimited")}
            </p>
          ) : (
            <div className="mt-4">
              <div className="h-2 w-full overflow-hidden rounded-full bg-secondary/60">
                <div
                  className={cn(
                    "h-full rounded-full transition-all",
                    low ? "bg-destructive" : "bg-primary shadow-[var(--glow-signal)]",
                  )}
                  style={{ width: `${pct}%` }}
                />
              </div>
              <div className="mt-2 flex items-center justify-between text-sm">
                <span className="flex items-center gap-1.5 tabular-nums text-muted-foreground">
                  <Clock className="size-3.5" aria-hidden="true" />
                  {t(onTrial ? "billing.usedFree" : "billing.usedPeriod", {
                    used: usedMin,
                    total: quotaMin,
                  })}
                </span>
                <span className={cn("font-mono font-medium tabular-nums", low ? "text-destructive" : "text-primary")}>
                  {t("billing.remaining", { count: remainingMin })}
                </span>
              </div>
              {account.currentPeriodEnd && !onTrial && (
                <p className="mt-1 text-xs text-muted-foreground">
                  {t("billing.renews", { date: fmt.date(account.currentPeriodEnd) })}
                </p>
              )}
              {(onTrial || low) && (
                <p className="mt-3 text-sm font-medium">
                  {remainingMin === 0
                    ? t("billing.outOfMinutes")
                    : onTrial
                      ? t("billing.enjoying")
                      : t("billing.low")}
                </p>
              )}
            </div>
          )}
        </section>
      )}

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      <section>
        <div className="mb-5 flex flex-col gap-1">
          <p className="telemetry text-primary">{t("billing.plans")}</p>
          <h2 className="text-lg font-semibold tracking-tight">
            {subscribed ? t("billing.changePlan") : t("billing.choosePlan")}
          </h2>
          {/* Risk reversal — lowers friction at the moment of commitment */}
          <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <ShieldCheck className="size-3.5 text-primary" aria-hidden="true" /> {t("billing.reassure1")}
            </span>
            <span className="flex items-center gap-1.5">
              <Check className="size-3.5 text-primary" aria-hidden="true" /> {t("billing.reassure2")}
            </span>
            <span className="flex items-center gap-1.5">
              <Check className="size-3.5 text-primary" aria-hidden="true" /> {t("billing.reassure3")}
            </span>
          </p>
        </div>
        <PricingGrid showActions currentTier={account?.tier} busyTier={busyTier} onSubscribe={subscribe} />
      </section>

      {/* Promo code — de-emphasized so it doesn't distract from the purchase */}
      <section>
        {showPromo ? (
          <form onSubmit={redeem} className="flex max-w-sm gap-2">
            <input
              value={promo}
              onChange={(e) => setPromo(e.target.value)}
              aria-label={t("billing.promoLabel")}
              placeholder={t("billing.promoPlaceholder")}
              autoComplete="off"
              className="flex-1 rounded-lg border border-border/80 bg-card/60 px-3 py-2 text-sm outline-none backdrop-blur-sm transition-colors placeholder:text-muted-foreground focus-visible:border-primary/60 focus-visible:ring-[3px] focus-visible:ring-primary/25"
            />
            <Button type="submit" variant="secondary">
              {t("billing.apply")}
            </Button>
          </form>
        ) : (
          <button
            onClick={() => setShowPromo(true)}
            className="text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
          >
            {t("billing.havePromo")}
          </button>
        )}
        {promoMsg && <p className="mt-2 text-sm text-muted-foreground">{promoMsg}</p>}
      </section>
    </div>
  );
}
