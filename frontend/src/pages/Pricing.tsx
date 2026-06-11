import { Link } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import PricingGrid from "../components/PricingGrid";
import { Button } from "@/components/ui/button";

const FAQ = [
  {
    q: "How do the free calls work?",
    a: "Your first 2 calls are free. You add a card to get started, and you’re only charged when your free calls run out or your plan renews — cancel anytime before then.",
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

  return (
    <div className="mx-auto max-w-5xl space-y-16">
      <div className="mx-auto max-w-xl text-center">
        <h1 className="text-balance text-4xl font-semibold tracking-tight">
          Two calls free, then pay by the minute
        </h1>
        <p className="mt-3 text-pretty text-muted-foreground">
          Every new account gets 2 free calls to try it. After that, each plan is a monthly bundle of
          call minutes — billed by the minute, with a per-task budget so a call-around never runs away.
        </p>
      </div>

      <PricingGrid showActions={false} />

      {status !== "signedIn" && (
        <div className="text-center">
          <Button asChild size="lg">
            <Link to="/signup">Sign up to subscribe</Link>
          </Button>
          <p className="mt-4 text-sm text-muted-foreground">
            Already have an account?{" "}
            <Link to="/login" className="font-medium text-foreground underline-offset-4 hover:underline">
              Log in
            </Link>
          </p>
        </div>
      )}

      <section className="mx-auto max-w-2xl">
        <h2 className="text-center text-2xl font-semibold tracking-tight">Common questions</h2>
        <dl className="mt-8 divide-y divide-border border-y border-border">
          {FAQ.map((item) => (
            <div key={item.q} className="py-5">
              <dt className="font-medium tracking-tight">{item.q}</dt>
              <dd className="mt-1.5 text-sm text-muted-foreground">{item.a}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
