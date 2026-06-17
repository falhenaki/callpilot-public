import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAccount } from "../account/AccountContext";
import { useAuth } from "../auth/AuthContext";
import { api } from "../api";
import { savePlanIntent } from "../draft";
import PricingGrid from "../components/PricingGrid";
import { Aurora } from "@/components/Aurora";

const FAQ = [
  {
    q: "How do the free calls work?",
    a: "Your first 2 calls (about 10 minutes of talk time) are free. You add a card to start a 7-day trial — on day 7 your card is charged $19/mo and you get the full 60-minute Starter bundle. Cancel anytime before day 7 and you won’t be charged.",
  },
  {
    q: "How does billing work?",
    a: "Each plan includes a monthly bundle of call minutes. Calls bill by the minute with a 2-minute minimum per call, so a 40-second call counts as 2 minutes. Unused minutes don’t roll over.",
  },
  {
    q: "Can I cap what a task spends?",
    a: "Yes — set a per-task minute budget when you start a call-around, and the agent stops once it’s used, then reports what it got. No surprise burn.",
  },
  {
    q: "What happens when I run out of minutes?",
    a: "Calls pause until your next cycle, or you can upgrade your plan at any time and pick up right where you left off.",
  },
  {
    q: "Can the agent really negotiate?",
    a: "Yes — tell it your target price and it’ll make the case on the call, then report back what it landed.",
  },
];

export default function Pricing() {
  const { status } = useAuth();
  const { account } = useAccount();
  const navigate = useNavigate();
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
        <p className="telemetry text-primary">Pricing</p>
        <h1 className="mt-3 text-balance text-4xl font-semibold tracking-tight">
          Two calls free, then pay by the minute
        </h1>
        <p className="mt-3 text-pretty text-muted-foreground">
          Every new account gets 2 free calls to try it. After that, each plan is a monthly bundle of
          call minutes — billed by the minute, with a per-task budget so a call-around never runs away.
        </p>
      </div>

      <PricingGrid
        showActions
        currentTier={account?.tier}
        busyTier={busyTier}
        onSubscribe={selectPlan}
      />

      {status !== "signedIn" && (
        <p className="text-center text-sm text-muted-foreground">
          Already have an account?{" "}
          <Link to="/login" className="font-medium text-foreground underline-offset-4 hover:underline">
            Log in
          </Link>
        </p>
      )}

      <section className="mx-auto max-w-2xl">
        <p className="telemetry text-center text-primary">FAQ</p>
        <h2 className="mt-3 text-center text-2xl font-semibold tracking-tight">Common questions</h2>
        <dl className="mt-8 space-y-3">
          {FAQ.map((item) => (
            <div
              key={item.q}
              className="rounded-2xl border border-border/70 bg-card/50 p-5 backdrop-blur-sm"
            >
              <dt className="font-medium tracking-tight">{item.q}</dt>
              <dd className="mt-1.5 text-sm text-muted-foreground">{item.a}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
