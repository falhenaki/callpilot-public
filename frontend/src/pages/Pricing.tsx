import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAccount } from "../account/AccountContext";
import { useAuth } from "../auth/AuthContext";
import { api } from "../api";
import { savePlanIntent } from "../draft";
import PricingGrid from "../components/PricingGrid";
import { Aurora } from "@/components/Aurora";
import { useI18n } from "@/i18n";

/** Question/answer catalogue keys, in display order. */
const FAQ = [
  { q: "pricing.faq1.q", a: "pricing.faq1.a" },
  { q: "pricing.faq2.q", a: "pricing.faq2.a" },
  { q: "pricing.faq3.q", a: "pricing.faq3.a" },
  { q: "pricing.faq4.q", a: "pricing.faq4.a" },
  { q: "pricing.faq5.q", a: "pricing.faq5.a" },
] as const;

export default function Pricing() {
  const { status } = useAuth();
  const { account } = useAccount();
  const navigate = useNavigate();
  const { t } = useI18n();
  const [busyTier, setBusyTier] = useState<string | null>(null);

  // Each plan card leads to payment. Signed in → straight to Stripe Checkout;
  // anonymous → remember the plan, sign up, then check out for it.
  const selectPlan = async (tier: string) => {
    if (status === "signedIn") {
      setBusyTier(tier);
      try {
        const { url } = await api.checkout(tier);
        window.location.href = url;
      } catch {
        setBusyTier(null);
      }
    } else {
      savePlanIntent(tier);
      navigate("/signup");
    }
  };

  return (
    <div className="relative isolate mx-auto max-w-5xl space-y-16 overflow-hidden">
      <Aurora className="-z-10" intensity="subtle" />
      <div className="mx-auto max-w-xl text-center">
        <p className="telemetry text-primary">{t("pricing.kicker")}</p>
        <h1 className="mt-3 text-balance text-4xl font-semibold tracking-tight">
          {t("pricing.title")}
        </h1>
        <p className="mt-3 text-pretty text-muted-foreground">{t("pricing.body")}</p>
      </div>

      <PricingGrid
        showActions
        currentTier={account?.tier}
        busyTier={busyTier}
        onSubscribe={selectPlan}
      />

      {status !== "signedIn" && (
        <p className="text-center text-sm text-muted-foreground">
          {t("pricing.haveAccount")}{" "}
          <Link to="/login" className="font-medium text-foreground underline-offset-4 hover:underline">
            {t("pricing.login")}
          </Link>
        </p>
      )}

      <section className="mx-auto max-w-2xl">
        <p className="telemetry text-center text-primary">{t("pricing.faq.kicker")}</p>
        <h2 className="mt-3 text-center text-2xl font-semibold tracking-tight">
          {t("pricing.faq.title")}
        </h2>
        <dl className="mt-8 space-y-3">
          {FAQ.map((item) => (
            <div
              key={item.q}
              className="rounded-2xl border border-border/70 bg-card/50 p-5 backdrop-blur-sm"
            >
              <dt className="font-medium tracking-tight">{t(item.q)}</dt>
              <dd className="mt-1.5 text-sm text-muted-foreground">{t(item.a)}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
