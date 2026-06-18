import { ArrowRight, Globe, Heart, Play, ShieldCheck, Sparkles } from "lucide-react";
import { Link } from "react-router-dom";
import { CALLERS } from "../callers";
import { useVoicePreview } from "../useVoicePreview";
import { Aurora, SignalBars } from "@/components/Aurora";
import { Reveal } from "@/components/Reveal";
import { Button } from "@/components/ui/button";

const VALUES = [
  {
    icon: ShieldCheck,
    title: "Trust is the product",
    body: "An agent that calls real people only works if everyone is treated well. Honesty and guardrails aren’t features bolted on — they’re the foundation.",
  },
  {
    icon: Heart,
    title: "Remove the dread, not the control",
    body: "We take the friction off your plate while keeping you in charge of the goal. You decide; we dial.",
  },
  {
    icon: Sparkles,
    title: "Finish the job",
    body: "Not a transcript to re-read or a spinner to watch — a clear answer and a recommendation you can act on.",
  },
];

const STATS = [
  { value: "2", label: "free calls to start" },
  { value: "3", label: "calls placed in parallel" },
  { value: "2", label: "languages, more coming" },
  { value: "0", label: "minutes you spend on hold" },
];

export default function Company() {
  const { playing, play } = useVoicePreview();
  return (
    <div className="space-y-28">
      {/* Hero */}
      <section className="relative isolate overflow-hidden">
        <Aurora className="-z-10" intensity="subtle" grid />
        <div className="mx-auto max-w-3xl text-center">
          <p className="telemetry text-primary">Our story</p>
          <h1 className="mt-3 text-balance text-4xl font-bold leading-tight tracking-tight sm:text-5xl">
            We’re building the company that makes <span className="text-signal-gradient">the calls you dread</span>.
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-pretty text-lg text-muted-foreground">
            CallPilot started with a list of calls we kept putting off. Today an AI voice agent makes
            them for thousands of people — gathering quotes, booking appointments, and talking prices
            down, then reporting back so you just decide.
          </p>
        </div>
        <div className="mx-auto mt-12 grid max-w-3xl grid-cols-2 gap-px overflow-hidden rounded-2xl border border-border/70 bg-border/40 sm:grid-cols-4">
          {STATS.map((s) => (
            <div key={s.label} className="bg-card/60 p-6 text-center backdrop-blur-sm">
              <p className="font-mono text-3xl font-semibold tabular-nums text-primary">{s.value}</p>
              <p className="mt-1 text-xs text-muted-foreground">{s.label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Values */}
      <section className="mx-auto max-w-6xl">
        <Reveal className="mx-auto max-w-xl text-center">
          <p className="telemetry text-primary">What we believe</p>
          <h2 className="mt-3 text-balance text-3xl font-bold tracking-tight sm:text-4xl">
            Principles we won’t trade away
          </h2>
        </Reveal>
        <div className="mt-12 grid gap-5 md:grid-cols-3">
          {VALUES.map((v, i) => (
            <Reveal key={v.title} delay={0.06 * i}>
              <div className="h-full rounded-2xl border border-border/70 bg-card/50 p-6 backdrop-blur-sm">
                <span className="flex size-11 items-center justify-center rounded-xl border border-primary/25 bg-primary/10 text-primary shadow-[var(--glow-soft)]">
                  <v.icon className="size-5" aria-hidden />
                </span>
                <h3 className="mt-5 text-lg font-semibold tracking-tight">{v.title}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{v.body}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* Meet the callers */}
      <section id="callers" className="mx-auto max-w-6xl scroll-mt-24">
        <Reveal className="mx-auto max-w-xl text-center">
          <p className="telemetry text-primary">Meet the callers</p>
          <h2 className="mt-3 text-balance text-3xl font-bold tracking-tight sm:text-4xl">
            The voices on the line
          </h2>
          <p className="mt-4 text-muted-foreground">
            Real-sounding AI agents that dial on your behalf. You pick who calls; they stick to your
            goal and report back.
          </p>
        </Reveal>
        <div className="mx-auto mt-12 grid max-w-3xl gap-6 sm:grid-cols-2">
          {CALLERS.map((c, i) => {
            const isPlaying = playing === c.name;
            return (
            <Reveal key={c.name} delay={0.08 * i}>
              <div className="group relative h-full overflow-hidden rounded-2xl border border-border/70 bg-card/50 p-6 backdrop-blur-sm transition-colors hover:border-primary/40">
                <div className="flex items-center gap-4">
                  <button
                    type="button"
                    onClick={() => play(c.name, c.preview)}
                    aria-label={`Hear ${c.name}'s voice`}
                    className="relative shrink-0 rounded-2xl outline-none focus-visible:ring-[3px] focus-visible:ring-primary/40"
                  >
                    <img
                      src={c.avatar}
                      alt={`${c.name}, the ${c.language} CallPilot agent`}
                      width={72}
                      height={72}
                      loading="lazy"
                      className="size-[72px] rounded-2xl border border-border/70 object-cover"
                    />
                    {/* Play affordance on hover; equalizer while playing. */}
                    <span
                      className={`absolute inset-0 flex items-center justify-center rounded-2xl bg-background/55 transition-opacity ${
                        isPlaying ? "opacity-100" : "opacity-0 group-hover:opacity-100"
                      }`}
                    >
                      {isPlaying ? (
                        <SignalBars className="h-5 text-primary" />
                      ) : (
                        <Play className="size-5 fill-current text-primary" aria-hidden />
                      )}
                    </span>
                  </button>
                  <div>
                    <h3 className="font-display text-xl font-semibold tracking-tight">{c.name}</h3>
                    <p className="text-sm text-primary">{c.language}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {isPlaying ? "Playing…" : c.tagline}
                    </p>
                  </div>
                </div>
                <p className="mt-5 text-sm text-muted-foreground">{c.bio}</p>
                <ul className="mt-4 flex flex-wrap gap-2">
                  {c.strengths.map((s) => (
                    <li
                      key={s}
                      className="rounded-full border border-border/70 bg-secondary/40 px-2.5 py-1 text-xs text-foreground/80"
                    >
                      {s}
                    </li>
                  ))}
                </ul>
              </div>
            </Reveal>
            );
          })}
        </div>
      </section>

      {/* Careers */}
      <section id="careers" className="mx-auto max-w-6xl scroll-mt-24">
        <Reveal>
          <div className="relative isolate overflow-hidden rounded-3xl border border-primary/25 bg-card/40 px-8 py-14 backdrop-blur-sm">
            <Aurora className="-z-10" intensity="bold" />
            <div className="absolute inset-0 -z-10 bg-background/30" />
            <div className="grid items-center gap-8 lg:grid-cols-[2fr_1fr]">
              <div>
                <p className="telemetry text-primary">Careers</p>
                <h2 className="mt-3 text-balance text-3xl font-bold tracking-tight sm:text-4xl">
                  Come build the friendliest agent on the phone
                </h2>
                <p className="mt-4 max-w-xl text-muted-foreground">
                  We’re a small, senior team obsessed with voice, trust, and getting real answers
                  for real people. If that’s your kind of problem, we’d love to talk — even if you
                  don’t see a role listed.
                </p>
                <div className="mt-4 inline-flex items-center gap-2 text-sm text-muted-foreground">
                  <Globe className="size-4 text-primary" aria-hidden />
                  Remote-first · async by default
                </div>
              </div>
              <div className="lg:justify-self-end">
                <Button asChild size="lg">
                  <Link to="/careers">
                    See open roles
                    <ArrowRight className="size-4" aria-hidden />
                  </Link>
                </Button>
              </div>
            </div>
          </div>
        </Reveal>
      </section>
    </div>
  );
}
