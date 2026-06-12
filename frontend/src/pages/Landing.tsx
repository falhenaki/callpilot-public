import { useState } from "react";
import { ArrowRight, FileText, MessageSquareText, PhoneCall } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { api } from "../api";
import PricingGrid from "../components/PricingGrid";
import { saveDraft, savePlanIntent } from "../draft";
import { AnimatedShinyText } from "@/components/ui/animated-shiny-text";
import { Button } from "@/components/ui/button";
import { DotPattern } from "@/components/ui/dot-pattern";
import { Marquee } from "@/components/ui/marquee";
import { cn } from "@/lib/utils";

const STEPS = [
  {
    icon: MessageSquareText,
    title: "Describe the Task",
    body: "Tell CallPilot what you need in plain language. It asks a couple of quick questions to nail down the details.",
  },
  {
    icon: PhoneCall,
    title: "The Agent Makes the Calls",
    body: "An AI voice agent dials each business, asks your questions, gathers prices and availability — and even haggles.",
  },
  {
    icon: FileText,
    title: "You Get a Report",
    body: "A side-by-side comparison and a clear recommendation land in your inbox. You just decide. No phone tag.",
  },
];

const USE_CASES = [
  "Negotiating a car quote",
  "Booking a dentist appointment",
  "Confirming a hangout with a friend",
  "Chasing down a refund",
  "Checking restaurant availability",
  "Getting three insurance quotes",
  "Rescheduling a delivery",
  "Asking if it’s in stock",
  "Finding the cheapest tow truck",
];

export default function Landing() {
  const navigate = useNavigate();
  const { status } = useAuth();
  const [draft, setDraft] = useState("");
  const [busyTier, setBusyTier] = useState<string | null>(null);

  // Pricing cards lead to payment: signed in → Stripe; anonymous → sign up then check out.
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

  // Commitment-first: capture the task and drop them straight into the call
  // workflow — anonymous. They’re asked to register only when they place the call.
  const startDraft = (e: React.FormEvent) => {
    e.preventDefault();
    saveDraft(draft);
    navigate("/new");
  };

  return (
    <div className="space-y-28 pb-12">
      {/* Hero */}
      <section className="relative -mx-4 overflow-hidden px-4 pt-10 pb-4 sm:pt-16">
        <DotPattern
          width={22}
          height={22}
          cr={1}
          className={cn(
            "[mask-image:radial-gradient(420px_circle_at_center,white,transparent)]",
            "text-foreground/[0.12]",
          )}
        />
        <div className="relative mx-auto grid max-w-5xl items-center gap-10 lg:grid-cols-2 lg:gap-12">
          {/* Left — copy + the input that IS the product */}
          <div>
            <Link
              to="/pricing"
              className="group inline-flex items-center gap-2 rounded-full border border-border bg-secondary/60 px-3 py-1 text-xs transition-colors hover:bg-secondary"
            >
              <span className="size-1.5 rounded-full bg-primary" aria-hidden="true" />
              <AnimatedShinyText className="text-xs">
                Start free — your first 2 calls are on us
              </AnimatedShinyText>
              <ArrowRight
                className="size-3 text-muted-foreground transition-transform group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </Link>

            <h1 className="mt-6 text-balance text-4xl font-semibold leading-[1.05] tracking-tight sm:text-5xl">
              The AI that makes the calls you keep putting off.
            </h1>
            <p className="mt-5 max-w-md text-pretty text-lg text-muted-foreground">
              Hand off a quote, a booking, a price you want talked down. CallPilot’s voice agent dials
              the businesses, then reports back so you just decide.
            </p>

            <form onSubmit={startDraft} className="mt-8 flex max-w-md flex-col gap-2 sm:flex-row">
              <input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                aria-label="Describe the call you want handled"
                placeholder="What should CallPilot handle?"
                className="h-12 flex-1 rounded-lg border border-input bg-background px-4 text-sm outline-none transition-colors focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/30"
              />
              <Button type="submit" size="lg" className="h-12 shrink-0">
                Place this call
                <ArrowRight className="size-4" aria-hidden="true" />
              </Button>
            </form>
            <p className="mt-4 text-xs text-muted-foreground">
              Start typing — no signup yet. 2 calls free, then $19/mo after 7 days ·{" "}
              <Link to="/pricing" className="underline-offset-4 hover:underline">
                see pricing
              </Link>
            </p>
          </div>

          {/* Right — live call demo (shows the product, not a stock photo) */}
          <div className="rounded-2xl border border-foreground/15 bg-card p-5 shadow-md">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-xs font-semibold">
                <span className="size-1.5 animate-pulse rounded-full bg-primary motion-reduce:animate-none" />
                Live — calling Joe’s Plumbing
              </span>
              <span className="rounded-full border border-border bg-secondary px-2 py-0.5 text-[11px] tabular-nums text-muted-foreground">
                0:42
              </span>
            </div>

            <div className="mt-4 space-y-2">
              <div className="max-w-[85%] rounded-xl border border-dashed border-border bg-background px-3 py-2 text-xs text-muted-foreground">
                <span className="font-semibold text-foreground">Agent:</span> Hi — calling to get a
                quote for a water-heater replacement…
              </div>
              <div className="ml-auto max-w-[85%] rounded-xl border border-foreground/15 bg-foreground/[0.04] px-3 py-2 text-xs text-muted-foreground">
                <span className="font-semibold text-foreground">Joe’s:</span> Sure — about $1,400
                installed, we could come Thursday.
              </div>
            </div>

            <div className="mt-4 border-t border-border pt-3">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Report preview
              </p>
              <div className="mt-2 grid grid-cols-3 gap-1.5">
                {[
                  { who: "Joe’s", price: "$1,400", best: false },
                  { who: "AquaFix", price: "$1,250", best: true },
                  { who: "HomePro", price: "$1,600", best: false },
                ].map((r) => (
                  <div
                    key={r.who}
                    className={cn(
                      "rounded-lg border px-2 py-1.5 text-center",
                      r.best ? "border-primary bg-primary/[0.06]" : "border-border bg-background",
                    )}
                  >
                    <p className="text-[11px] font-medium" translate="no">
                      {r.who}
                    </p>
                    <p className="text-[11px] tabular-nums text-muted-foreground">{r.price}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Use cases marquee */}
      <section className="-mx-4">
        <p className="mb-5 text-center text-xs font-medium uppercase tracking-widest text-muted-foreground">
          The kind of calls people hand off
        </p>
        <div className="relative">
          <Marquee pauseOnHover className="[--duration:38s]">
            {USE_CASES.map((useCase) => (
              <div
                key={useCase}
                className="flex items-center gap-2.5 rounded-full border border-border bg-card px-4 py-2 text-sm text-foreground/80 shadow-xs"
              >
                <PhoneCall className="size-3.5 text-muted-foreground" aria-hidden="true" />
                {useCase}
              </div>
            ))}
          </Marquee>
          <div className="pointer-events-none absolute inset-y-0 left-0 w-24 bg-gradient-to-r from-background to-transparent" />
          <div className="pointer-events-none absolute inset-y-0 right-0 w-24 bg-gradient-to-l from-background to-transparent" />
        </div>
      </section>

      {/* How it works */}
      <section className="mx-auto max-w-5xl">
        <div className="mx-auto max-w-xl text-center">
          <h2 className="text-balance text-3xl font-semibold tracking-tight">
            From a sentence to an answer
          </h2>
          <p className="mt-3 text-muted-foreground">
            Three steps, and the phone never touches your hand.
          </p>
        </div>
        <ol className="mt-12 grid gap-5 sm:grid-cols-3">
          {STEPS.map((step, i) => (
            <li
              key={step.title}
              className="relative rounded-xl border border-border bg-card p-6 shadow-xs"
            >
              <div className="flex items-center justify-between">
                <span className="flex size-10 items-center justify-center rounded-lg border border-border bg-secondary">
                  <step.icon className="size-5 text-foreground" aria-hidden="true" />
                </span>
                <span className="font-mono text-sm text-muted-foreground tabular-nums">
                  0{i + 1}
                </span>
              </div>
              <h3 className="mt-5 font-semibold tracking-tight">{step.title}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{step.body}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Pricing */}
      <section className="mx-auto max-w-5xl">
        <div className="mx-auto max-w-xl text-center">
          <h2 className="text-balance text-3xl font-semibold tracking-tight">
            Pay for minutes, not headaches
          </h2>
          <p className="mt-3 text-muted-foreground">
            Subscribe to a monthly bundle of call minutes. The agent dials; you just decide.
          </p>
        </div>
        <div className="mt-12">
          <PricingGrid showActions busyTier={busyTier} onSubscribe={selectPlan} />
        </div>
      </section>

      {/* Final CTA */}
      <section className="relative mx-auto max-w-5xl overflow-hidden rounded-2xl border border-foreground bg-foreground px-8 py-16 text-center text-background">
        <DotPattern
          width={22}
          height={22}
          className={cn(
            "[mask-image:radial-gradient(360px_circle_at_center,white,transparent)]",
            "text-background/[0.14]",
          )}
        />
        <div className="relative">
          <h2 className="text-balance text-3xl font-semibold tracking-tight sm:text-4xl">
            Stop dreading the phone.
          </h2>
          <p className="mx-auto mt-3 max-w-md text-pretty text-background/70">
            Let CallPilot handle the calls while you get on with your day.
          </p>
          <Button
            asChild
            size="lg"
            variant="secondary"
            className="mt-8 bg-background text-foreground hover:bg-background/90"
          >
            <Link to="/signup">
              Create your account
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </Button>
        </div>
      </section>
    </div>
  );
}
