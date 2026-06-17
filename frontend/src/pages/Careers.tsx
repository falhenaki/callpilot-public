import { ArrowRight, Clock, Globe, Heart, Sparkles } from "lucide-react";
import { Aurora } from "@/components/Aurora";
import { Reveal } from "@/components/Reveal";
import { Button } from "@/components/ui/button";

const HOW_WE_WORK = [
  {
    icon: Globe,
    title: "Remote-first",
    body: "Work from wherever you do your best thinking. We bias to async and write things down.",
  },
  {
    icon: Heart,
    title: "Small and senior",
    body: "A tiny team where everyone owns real surface area. No layers, no busywork.",
  },
  {
    icon: Sparkles,
    title: "Obsessed with the call",
    body: "Voice, trust, and getting real answers for real people — that's the whole job.",
  },
];

export default function Careers() {
  return (
    <div className="space-y-24">
      {/* Hero */}
      <section className="relative isolate overflow-hidden">
        <Aurora className="-z-10" intensity="subtle" grid />
        <div className="mx-auto max-w-3xl text-center">
          <p className="telemetry text-primary">Careers</p>
          <h1 className="mt-3 text-balance text-4xl font-bold leading-tight tracking-tight sm:text-5xl">
            Come build the friendliest agent <span className="text-signal-gradient">on the phone</span>
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-pretty text-lg text-muted-foreground">
            We're a small, senior team obsessed with voice, trust, and getting real answers for real
            people. If that's your kind of problem, we'd love to hear from you.
          </p>
        </div>
      </section>

      {/* Open roles — currently none */}
      <section className="mx-auto max-w-3xl">
        <Reveal>
          <div className="flex items-center justify-between">
            <h2 className="text-2xl font-bold tracking-tight">Open roles</h2>
            <span className="telemetry text-muted-foreground">0 open</span>
          </div>
          <div className="relative isolate mt-6 overflow-hidden rounded-2xl border border-border/70 bg-card/50 p-10 text-center backdrop-blur-sm">
            <Aurora className="-z-10" intensity="subtle" />
            <span className="mx-auto flex size-12 items-center justify-center rounded-2xl border border-primary/25 bg-primary/10 text-primary shadow-[var(--glow-soft)]">
              <Clock className="size-6" aria-hidden />
            </span>
            <h3 className="mt-5 text-lg font-semibold tracking-tight">
              No current positions available
            </h3>
            <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
              We don't have any open roles right now — but we hire ahead of need. If you're
              exceptional at voice, machine learning, or product, introduce yourself and we'll keep
              you in mind for when we do.
            </p>
            <Button asChild size="lg" className="mt-7">
              <a href="mailto:careers@callpilot.ai?subject=Introducing%20myself%20to%20CallPilot">
                Introduce yourself
                <ArrowRight className="size-4" aria-hidden />
              </a>
            </Button>
          </div>
        </Reveal>
      </section>

      {/* How we work */}
      <section className="mx-auto max-w-6xl">
        <Reveal className="mx-auto max-w-xl text-center">
          <p className="telemetry text-primary">How we work</p>
          <h2 className="mt-3 text-balance text-3xl font-bold tracking-tight sm:text-4xl">
            What it's like here
          </h2>
        </Reveal>
        <div className="mt-12 grid gap-5 md:grid-cols-3">
          {HOW_WE_WORK.map((v, i) => (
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
    </div>
  );
}
