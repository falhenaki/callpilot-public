import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useAccount } from "../account/AccountContext";
import { api } from "../api";
import PricingGrid from "../components/PricingGrid";
import { TIER_LABELS } from "../plans";

export default function Billing() {
  const { account, reload } = useAccount();
  const [params, setParams] = useSearchParams();
  const [busyTier, setBusyTier] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [promo, setPromo] = useState("");
  const [promoMsg, setPromoMsg] = useState<string | null>(null);

  // Returning from Stripe Checkout — refresh account state.
  useEffect(() => {
    if (params.get("status") === "success") {
      reload();
      const t = setTimeout(() => setParams({}, { replace: true }), 100);
      return () => clearTimeout(t);
    }
  }, [params, reload, setParams]);

  const subscribe = async (tier: string) => {
    setError(null);
    setBusyTier(tier);
    try {
      const { url } = await api.checkout(tier);
      window.location.href = url;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start checkout");
      setBusyTier(null);
    }
  };

  const openPortal = async () => {
    setError(null);
    try {
      const { url } = await api.portal();
      window.location.href = url;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not open billing portal");
    }
  };

  const redeem = async (e: React.FormEvent) => {
    e.preventDefault();
    setPromoMsg(null);
    try {
      await api.redeemPromo(promo.trim());
      setPromo("");
      setPromoMsg("Code applied — your account is comped. 🎉");
      await reload();
    } catch (err) {
      setPromoMsg(err instanceof Error ? err.message : "Could not redeem code");
    }
  };

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-bold">Billing</h1>

      {params.get("status") === "cancelled" && (
        <div className="rounded-lg border border-stone-200 bg-stone-50 p-3 text-sm text-stone-600">
          Checkout cancelled — no changes were made.
        </div>
      )}

      {account && (
        <section className="rounded-xl border border-stone-200 bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm text-stone-500">Current plan</p>
              <p className="text-lg font-semibold">{TIER_LABELS[account.tier]}</p>
              <p className="mt-1 text-sm text-stone-600">
                {account.comped
                  ? "Unlimited minutes"
                  : `${Math.floor((account.secondsUsed ?? 0) / 60)} / ${Math.floor((account.secondsQuota ?? 0) / 60)} minutes used this period`}
                {account.currentPeriodEnd &&
                  ` · renews ${new Date(account.currentPeriodEnd).toLocaleDateString()}`}
              </p>
            </div>
            {account.hasSubscription && (
              <button
                onClick={openPortal}
                className="rounded-lg border border-stone-300 px-4 py-2 text-sm font-medium text-stone-700 hover:border-stone-400"
              >
                Manage subscription
              </button>
            )}
          </div>
        </section>
      )}

      {error && <p className="text-sm text-red-600">{error}</p>}

      <section>
        <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-stone-500">
          {account?.hasSubscription ? "Change plan" : "Choose a plan"}
        </h2>
        <PricingGrid
          showActions
          currentTier={account?.tier}
          busyTier={busyTier}
          onSubscribe={subscribe}
        />
      </section>

      <section className="rounded-xl border border-stone-200 bg-white p-5">
        <h2 className="text-sm font-semibold">Have a code?</h2>
        <form onSubmit={redeem} className="mt-3 flex gap-2">
          <input
            value={promo}
            onChange={(e) => setPromo(e.target.value)}
            placeholder="Promo / access code"
            className="flex-1 rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
          />
          <button
            type="submit"
            className="rounded-lg bg-stone-900 px-4 py-2 text-sm font-medium text-white hover:bg-stone-700"
          >
            Apply
          </button>
        </form>
        {promoMsg && <p className="mt-2 text-sm text-stone-600">{promoMsg}</p>}
      </section>
    </div>
  );
}
