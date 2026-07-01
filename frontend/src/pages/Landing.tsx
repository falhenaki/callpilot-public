import { useState } from "react";
import {
  ArrowRight,
  BadgeCheck,
  CreditCard,
  FileText,
  MessageSquareText,
  PhoneCall,
  Play,
  ShieldCheck,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { api } from "../api";
import PricingGrid from "../components/PricingGrid";
import { saveDraft, savePlanIntent } from "../draft";
import { CALLERS } from "../callers";
import { useVoicePreview } from "../useVoicePreview";
import { Aurora, SignalBars } from "@/components/Aurora";
import { Reveal } from "@/components/Reveal";
import { Button } from "@/components/ui/button";
import { Marquee } from "@/components/ui/marquee";

const STEPS = [
  {
    icon: MessageSquareText,
    title: "Describe the task",
    body: "Tell CallPilot what you need in plain language. It asks a couple of quick questions to nail down the details.",
  },
  {
    icon: PhoneCall,
    title: "The agent makes the calls",
    body: "An AI voice agent dials each business, asks your questions, gathers prices and availability — and even haggles.",
  },
  {
    icon: FileText,
    title: "You get a report",
    body: "A side-by-side comparison and a clear recommendation land in your inbox. You just decide. No phone tag.",
  },
];

const TRUST = [
  {
    icon: ShieldCheck,
    title: "You stay in control",
    body: "You set the goal; the agent sticks to it. Nothing happens that you didn’t ask for.",
  },
  {
    icon: CreditCard,
    title: "It won’t spend your money",
    body: "The agent never agrees to a payment, deposit, or contract on your behalf. Holding a free booking is as far as it goes.",
  },
  {
    icon: FileText,
    title: "Read every word",
    body: "Each call comes back with a full transcript and a plain-English summary — you see exactly what was said.",
  },
  {
    icon: BadgeCheck,
    title: "Honest by design",
    body: "No shady impersonation. Where the law requires it, the agent tells people it’s an AI calling for you.",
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
  const { playing, play } = useVoicePreview();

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
    <div className="pb-24">
      {/* ── Hero ─────────────────────────────────────────────── */}
      <section className="relative isolate flex min-h-[88vh] items-center overflow-hidden">
        {/* Cinematic backdrop: looping signal video over its own still poster. */}
        <video
          className="absolute inset-0 -z-10 size-full object-cover"
          poster="/brand/hero-poster.webp"
          autoPlay
          muted
          loop
          playsInline
          preload="metadata"
          aria-hidden
        >
          <source src="/brand/hero.mp4" type="video/mp4" />
        </video>
        <Aurora className="-z-10" intensity="subtle" grid />
        {/* Legibility scrim — keeps the headline crisp over the motion. */}
        <div className="absolute inset-0 -z-10 bg-gradient-to-b from-background/70 via-background/55 to-background" />
        <div className="absolute inset-x-0 bottom-0 -z-10 h-40 bg-gradient-to-t from-background to-transparent" />

        <div className="mx-auto w-full max-w-3xl px-5 pt-28 pb-20 text-center">
          <Link
            to="/pricing"
            className="group inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary/10 px-3.5 py-1.5 text-xs text-foreground/90 backdrop-blur-sm transition-colors hover:bg-primary/15"
          >
            <SignalBars className="text-primary [height:0.7rem]" />
            <span>Your first 2 calls are on us</span>
            <ArrowRight className="size-3 text-primary transition-transform group-hover:translate-x-0.5" aria-hidden />
          </Link>

          <h1 className="mt-7 text-balance text-5xl font-bold leading-[1.02] tracking-tight animate-rise sm:text-6xl md:text-7xl">
            The AI that makes <br className="hidden sm:block" />
            <span className="text-signal-gradient">the calls</span> you dread.
          </h1>

          <p
            className="mx-auto mt-6 max-w-xl text-pretty text-lg text-muted-foreground animate-rise"
            style={{ animationDelay: "0.08s" }}
          >
            Hand off a quote, a booking, a price you want talked down. CallPilot’s voice agent dials
            the businesses, negotiates, and reports back — so you just decide.
          </p>

          <form
            onSubmit={startDraft}
            className="mx-auto mt-9 flex max-w-xl flex-col gap-2.5 animate-rise sm:flex-row"
            style={{ animationDelay: "0.16s" }}
          >
            <div className="relative flex-1">
              <PhoneCall className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                aria-label="Describe the call you want handled"
                placeholder="e.g., Book a dentist appointment, Get 3 insurance quotes"
                className="h-13 w-full rounded-xl border border-border/80 bg-card/60 pl-11 pr-4 text-sm text-foreground outline-none backdrop-blur-md transition-colors placeholder:text-muted-foreground focus-visible:border-primary/60 focus-visible:ring-[3px] focus-visible:ring-primary/25"
              />
            </div>
            <Button type="submit" size="lg" className="h-13 shrink-0 px-6 text-base">
              Place this call
              <ArrowRight className="size-4" aria-hidden />
            </Button>
          </form>
          <p className="mt-4 text-xs text-muted-foreground animate-rise" style={{ animationDelay: "0.22s" }}>
            Start typing — no signup yet. 2 calls free, then $19/mo after 7 days ·{" "}
            <Link to="/pricing" className="text-foreground/80 underline-offset-4 hover:text-foreground hover:underline">
              see pricing
            </Link>
          </p>

          {/* Floating telemetry — the deck is alive. */}
          <div
            className="mx-auto mt-12 flex max-w-lg flex-wrap items-center justify-center gap-x-7 gap-y-3 text-xs text-muted-foreground animate-rise"
            style={{ animationDelay: "0.3s" }}
          >
            <Stat value="3" label="calls in parallel" />
            <span className="hidden h-4 w-px bg-border sm:block" />
            <Stat value="$1,250" label="best quote found" />
            <span className="hidden h-4 w-px bg-border sm:block" />
            <Stat value="0" label="minutes on hold — for you" />
          </div>
        </div>
      </section>

      {/* ── Use-case marquee ─────────────────────────────────── */}
      <section className="relative py-4">
        <p className="telemetry mb-6 text-center text-muted-foreground">The calls people hand off</p>
        <div className="relative">
          <Marquee pauseOnHover className="[--duration:40s]">
            {USE_CASES.map((useCase) => (
              <div
                key={useCase}
                className="flex items-center gap-2.5 rounded-full border border-border/70 bg-card/50 px-4 py-2 text-sm text-foreground/85 backdrop-blur-sm"
              >
                <PhoneCall className="size-3.5 text-primary" aria-hidden />
                {useCase}
              </div>
            ))}
          </Marquee>
          <div className="pointer-events-none absolute inset-y-0 left-0 w-28 bg-gradient-to-r from-background to-transparent" />
          <div className="pointer-events-none absolute inset-y-0 right-0 w-28 bg-gradient-to-l from-background to-transparent" />
        </div>
      </section>

      {/* ── Console showcase ─────────────────────────────────── */}
      <section className="mx-auto mt-20 max-w-6xl px-5">
        <Reveal className="mx-auto max-w-2xl text-center">
          <p className="telemetry text-primary">Mission deck</p>
          <h2 className="mt-3 text-balance text-3xl font-bold tracking-tight sm:text-4xl">
            Watch the work happen — not a spinner
          </h2>
          <p className="mt-4 text-muted-foreground">
            Every call runs on a live deck: who’s being dialed, what’s been said, and a side-by-side
            comparison with the reasoning behind the pick. No black box.
          </p>
        </Reveal>

        <Reveal delay={0.1} className="relative mt-12">
          <div className="absolute -inset-x-10 -top-10 bottom-0 -z-10 opacity-70">
            <Aurora intensity="bold" />
          </div>
          <div className="overflow-hidden rounded-2xl border border-border/70 bg-card/40 p-2 shadow-2xl backdrop-blur-sm">
            <img
              src="/brand/console.webp"
              alt="The CallPilot mission deck: a live activity timeline, an in-progress call waveform, and a side-by-side price comparison with one option highlighted."
              width={1376}
              height={768}
              loading="lazy"
              className="w-full rounded-xl"
            />
          </div>
        </Reveal>

        <div className="mt-10 grid gap-5 sm:grid-cols-3">
          {[
            { k: "Live timeline", v: "See each call start, connect, ask, and wrap — in real time." },
            { k: "Named progress", v: "“Calling 3 plumbers · comparing 4 quotes,” never a silent wait." },
            { k: "The why", v: "Not just the winner — what it weighed and the tradeoffs it made." },
          ].map((f, i) => (
            <Reveal key={f.k} delay={0.05 * i}>
              <div className="h-full rounded-xl border border-border/60 bg-card/40 p-5 backdrop-blur-sm">
                <p className="font-display font-semibold text-foreground">{f.k}</p>
                <p className="mt-1.5 text-sm text-muted-foreground">{f.v}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ── Meet the callers ─────────────────────────────────── */}
      <section className="mx-auto mt-28 max-w-6xl px-5">
        <Reveal className="mx-auto max-w-xl text-center">
          <p className="telemetry text-primary">Meet the callers</p>
          <h2 className="mt-3 text-balance text-3xl font-bold tracking-tight sm:text-4xl">
            Pick the voice that dials for you
          </h2>
          <p className="mt-4 text-muted-foreground">
            Real-sounding AI agents that stick to your goal and report back. More voices and
            languages are on the way.
          </p>
        </Reveal>
        <div className="mx-auto mt-12 grid max-w-3xl gap-6 sm:grid-cols-2">
          {CALLERS.map((c, i) => {
            const isPlaying = playing === c.name;
            return (
              <Reveal key={c.name} delay={0.08 * i}>
                <button
                  type="button"
                  onClick={() => play(c.name, c.preview)}
                  aria-label={`Hear ${c.name}'s voice`}
                  className="group flex h-full w-full items-center gap-5 rounded-2xl border border-border/70 bg-card/50 p-6 text-left backdrop-blur-sm transition-colors hover:border-primary/40"
                >
                  <div className="relative shrink-0">
                    <img
                      src={c.avatar}
                      alt={`${c.name}, the ${c.language} CallPilot agent`}
                      width={80}
                      height={80}
                      loading="lazy"
                      className="size-20 rounded-2xl border border-border/70 object-cover"
                    />
                    {/* Hover/playing scrim with a play affordance over the avatar. */}
                    <span
                      className={`absolute inset-0 flex items-center justify-center rounded-2xl bg-background/55 transition-opacity ${
                        isPlaying ? "opacity-100" : "opacity-0 group-hover:opacity-100"
                      }`}
                    >
                      {isPlaying ? (
                        <SignalBars className="h-5 text-primary" />
                      ) : (
                        <Play className="size-6 fill-current text-primary" aria-hidden />
                      )}
                    </span>
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-display text-xl font-semibold tracking-tight">{c.name}</h3>
                    <p className="text-sm text-primary">{c.language}</p>
                    <p className="mt-1.5 text-sm text-muted-foreground">{c.tagline}</p>
                    <span className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-muted-foreground">
                      {isPlaying ? "Playing…" : "Tap to hear"}
                    </span>
                  </div>
                </button>
              </Reveal>
            );
          })}
        </div>
        <div className="mt-8 text-center">
          <Link
            to="/company#callers"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-primary underline-offset-4 hover:underline"
          >
            Meet the team behind the calls
            <ArrowRight className="size-3.5" aria-hidden />
          </Link>
        </div>
      </section>

      {/* ── How it works ─────────────────────────────────────── */}
      <section id="how" className="mx-auto mt-28 max-w-6xl px-5 scroll-mt-24">
        <Reveal className="mx-auto max-w-xl text-center">
          <p className="telemetry text-primary">How it works</p>
          <h2 className="mt-3 text-balance text-3xl font-bold tracking-tight sm:text-4xl">
            From a sentence to an answer
          </h2>
          <p className="mt-4 text-muted-foreground">Three steps, and the phone never touches your hand.</p>
        </Reveal>
        <ol className="relative mt-14 grid gap-5 sm:grid-cols-3">
          {/* Signal line linking the steps. */}
          <div className="pointer-events-none absolute left-0 right-0 top-9 hidden h-px bg-gradient-to-r from-transparent via-primary/40 to-transparent sm:block" />
          {STEPS.map((step, i) => (
            <Reveal key={step.title} delay={0.08 * i} className="relative">
              <li className="group relative h-full overflow-hidden rounded-2xl border border-border/70 bg-card/50 p-6 backdrop-blur-sm transition-colors hover:border-primary/40">
                <div className="flex items-center justify-between">
                  <span className="flex size-11 items-center justify-center rounded-xl border border-primary/25 bg-primary/10 text-primary shadow-[var(--glow-soft)]">
                    <step.icon className="size-5" aria-hidden />
                  </span>
                  <span className="font-mono text-sm tabular-nums text-muted-foreground">0{i + 1}</span>
                </div>
                <h3 className="mt-5 text-lg font-semibold tracking-tight">{step.title}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{step.body}</p>
              </li>
            </Reveal>
          ))}
        </ol>
      </section>

      {/* ── Trust ────────────────────────────────────────────── */}
      <section className="mx-auto mt-28 max-w-6xl px-5">
        <Reveal className="mx-auto max-w-xl text-center">
          <p className="telemetry text-primary">Guardrails</p>
          <h2 className="mt-3 text-balance text-3xl font-bold tracking-tight sm:text-4xl">
            Hand off a call, without handing over control
          </h2>
          <p className="mt-4 text-muted-foreground">
            It’s your name on the line. The agent plays by rules that keep it that way.
          </p>
        </Reveal>
        <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {TRUST.map((t, i) => (
            <Reveal key={t.title} delay={0.05 * i}>
              <div className="h-full rounded-2xl border border-border/70 bg-card/50 p-6 backdrop-blur-sm">
                <span className="flex size-11 items-center justify-center rounded-xl border border-border bg-secondary/60 text-primary">
                  <t.icon className="size-5" aria-hidden />
                </span>
                <h3 className="mt-5 text-base font-semibold tracking-tight">{t.title}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{t.body}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ── Pricing ──────────────────────────────────────────── */}
      <section className="mx-auto mt-28 max-w-6xl px-5">
        <Reveal className="mx-auto max-w-xl text-center">
          <p className="telemetry text-primary">Pricing</p>
          <h2 className="mt-3 text-balance text-3xl font-bold tracking-tight sm:text-4xl">
            Pay for minutes, not headaches
          </h2>
          <p className="mt-4 text-muted-foreground">
            Subscribe to a monthly bundle of call minutes. The agent dials; you just decide.
          </p>
        </Reveal>
        <Reveal delay={0.1} className="mt-12">
          <PricingGrid showActions busyTier={busyTier} onSubscribe={selectPlan} />
        </Reveal>
      </section>

      {/* ── Final CTA ────────────────────────────────────────── */}
      <section className="mx-auto mt-28 max-w-6xl px-5">
        <Reveal>
          <div className="relative isolate overflow-hidden rounded-3xl border border-primary/25 bg-card/40 px-8 py-20 text-center backdrop-blur-sm">
            <Aurora className="-z-10" intensity="bold" />
            <div className="absolute inset-0 -z-10 bg-background/30" />
            <h2 className="text-balance text-4xl font-bold tracking-tight sm:text-5xl">
              Stop dreading the phone.
            </h2>
            <p className="mx-auto mt-4 max-w-md text-pretty text-muted-foreground">
              Let CallPilot handle the calls while you get on with your day.
            </p>
            <Button asChild size="lg" className="mt-9 px-7 text-base">
              <Link to="/signup">
                Create your account
                <ArrowRight className="size-4" aria-hidden />
              </Link>
            </Button>
          </div>
        </Reveal>
      </section>
    </div>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <span className="inline-flex items-baseline gap-1.5">
      <span className="font-mono text-base font-semibold tabular-nums text-foreground">{value}</span>
      <span>{label}</span>
    </span>
  );
}
