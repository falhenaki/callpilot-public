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
import { useI18n } from "@/i18n";
import type { StringKey } from "@/i18n";

const STEPS: { icon: typeof MessageSquareText; title: StringKey; body: StringKey }[] = [
  { icon: MessageSquareText, title: "landing.step1.title", body: "landing.step1.body" },
  { icon: PhoneCall, title: "landing.step2.title", body: "landing.step2.body" },
  { icon: FileText, title: "landing.step3.title", body: "landing.step3.body" },
];

const TRUST: { icon: typeof ShieldCheck; title: StringKey; body: StringKey }[] = [
  { icon: ShieldCheck, title: "landing.trust1.title", body: "landing.trust1.body" },
  { icon: CreditCard, title: "landing.trust2.title", body: "landing.trust2.body" },
  { icon: FileText, title: "landing.trust3.title", body: "landing.trust3.body" },
  { icon: BadgeCheck, title: "landing.trust4.title", body: "landing.trust4.body" },
];

/** Console-showcase callouts, in display order. */
const DECK_FEATURES: { k: StringKey; v: StringKey }[] = [
  { k: "landing.deck.f1.k", v: "landing.deck.f1.v" },
  { k: "landing.deck.f2.k", v: "landing.deck.f2.v" },
  { k: "landing.deck.f3.k", v: "landing.deck.f3.v" },
];

export default function Landing() {
  const navigate = useNavigate();
  const { status } = useAuth();
  const { t, tList, fmt } = useI18n();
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
            <span>{t("landing.badge")}</span>
            <ArrowRight className="size-3 flip-rtl nudge-fwd text-primary" aria-hidden />
          </Link>

          <h1 className="mt-7 text-balance text-5xl font-bold leading-[1.02] tracking-tight animate-rise sm:text-6xl md:text-7xl">
            {t("landing.h1.lead")} <br className="hidden sm:block" />
            <span className="text-signal-gradient">{t("landing.h1.highlight")}</span>{" "}
            {t("landing.h1.tail")}
          </h1>

          <p
            className="mx-auto mt-6 max-w-xl text-pretty text-lg text-muted-foreground animate-rise"
            style={{ animationDelay: "0.08s" }}
          >
            {t("landing.sub")}
          </p>

          <form
            onSubmit={startDraft}
            className="mx-auto mt-7 flex max-w-xl flex-col gap-2.5 animate-rise sm:flex-row"
            style={{ animationDelay: "0.1s" }}
          >
            <div className="relative flex-1">
              <PhoneCall className="pointer-events-none absolute start-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                aria-label={t("landing.input.label")}
                placeholder={t("landing.input.placeholder")}
                className="h-13 w-full rounded-xl border border-border/80 bg-card/60 pe-4 ps-11 text-sm text-foreground outline-none backdrop-blur-md transition-colors placeholder:text-muted-foreground focus-visible:border-primary/60 focus-visible:ring-[3px] focus-visible:ring-primary/25"
              />
            </div>
            <Button type="submit" size="lg" className="h-13 shrink-0 px-6 text-base">
              {t("landing.cta")}
              <ArrowRight className="size-4 flip-rtl" aria-hidden />
            </Button>
          </form>
          <p className="mt-3 text-xs text-muted-foreground animate-rise" style={{ animationDelay: "0.16s" }}>
            {t("landing.finePrint")}
            <Link to="/pricing" className="text-foreground/80 underline-offset-4 hover:text-foreground hover:underline">
              {t("landing.finePrint.link")}
            </Link>
          </p>

          {/* Floating telemetry — the deck is alive. */}
          <div
            className="mx-auto mt-10 flex max-w-lg flex-wrap items-center justify-center gap-x-7 gap-y-3 text-xs text-muted-foreground animate-rise"
            style={{ animationDelay: "0.22s" }}
          >
            <Stat value={fmt.digits(3)} label={t("landing.stat.parallel")} />
            <span className="hidden h-4 w-px bg-border sm:block" />
            <Stat value={t("landing.stat.bestQuoteValue")} label={t("landing.stat.bestQuote")} />
            <span className="hidden h-4 w-px bg-border sm:block" />
            <Stat value={fmt.digits(0)} label={t("landing.stat.hold")} />
          </div>
        </div>
      </section>

      {/* ── Use-case marquee ─────────────────────────────────── */}
      <section className="relative py-4">
        <p className="telemetry mb-6 text-center text-muted-foreground">{t("landing.marquee.title")}</p>
        <div className="relative">
          <Marquee pauseOnHover className="[--duration:40s]">
            {tList("landing.useCases").map((useCase) => (
              <div
                key={useCase}
                className="flex items-center gap-2.5 rounded-full border border-border/70 bg-card/50 px-4 py-2 text-sm text-foreground/85 backdrop-blur-sm"
              >
                <PhoneCall className="size-3.5 text-primary" aria-hidden />
                {useCase}
              </div>
            ))}
          </Marquee>
          {/* Edge fades stay physical: the mask hides the marquee at the left and
              right edges of the viewport regardless of writing direction. */}
          <div className="pointer-events-none absolute inset-y-0 left-0 w-28 bg-gradient-to-r from-background to-transparent" />
          <div className="pointer-events-none absolute inset-y-0 right-0 w-28 bg-gradient-to-l from-background to-transparent" />
        </div>
      </section>

      {/* ── Console showcase ─────────────────────────────────── */}
      <section className="mx-auto mt-20 max-w-6xl px-5">
        <Reveal className="mx-auto max-w-2xl text-center">
          <p className="telemetry text-primary">{t("landing.deck.kicker")}</p>
          <h2 className="mt-3 text-balance text-3xl font-bold tracking-tight sm:text-4xl">
            {t("landing.deck.title")}
          </h2>
          <p className="mt-4 text-muted-foreground">{t("landing.deck.body")}</p>
        </Reveal>

        <Reveal delay={0.1} className="relative mt-12">
          <div className="absolute -inset-x-10 -top-10 bottom-0 -z-10 opacity-70">
            <Aurora intensity="bold" />
          </div>
          <div className="overflow-hidden rounded-2xl border border-border/70 bg-card/40 p-2 shadow-2xl backdrop-blur-sm">
            <img
              src="/brand/console.webp"
              alt={t("landing.deck.alt")}
              width={1376}
              height={768}
              loading="lazy"
              className="w-full rounded-xl"
            />
          </div>
        </Reveal>

        <div className="mt-10 grid gap-5 sm:grid-cols-3">
          {DECK_FEATURES.map((f, i) => (
            <Reveal key={f.k} delay={0.05 * i}>
              <div className="h-full rounded-xl border border-border/60 bg-card/40 p-5 backdrop-blur-sm">
                <p className="font-display font-semibold text-foreground">{t(f.k)}</p>
                <p className="mt-1.5 text-sm text-muted-foreground">{t(f.v)}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ── Meet the callers ─────────────────────────────────── */}
      <section className="mx-auto mt-28 max-w-6xl px-5">
        <Reveal className="mx-auto max-w-xl text-center">
          <p className="telemetry text-primary">{t("landing.callers.kicker")}</p>
          <h2 className="mt-3 text-balance text-3xl font-bold tracking-tight sm:text-4xl">
            {t("landing.callers.title")}
          </h2>
          <p className="mt-4 text-muted-foreground">{t("landing.callers.body")}</p>
        </Reveal>
        <div className="mx-auto mt-12 grid max-w-3xl gap-6 sm:grid-cols-2">
          {CALLERS.map((c, i) => {
            const isPlaying = playing === c.name;
            const name = t(c.name);
            const language = t(c.language);
            return (
              <Reveal key={c.name} delay={0.08 * i}>
                <button
                  type="button"
                  onClick={() => play(c.name, c.preview)}
                  aria-label={t("callers.hear", { name })}
                  className="group flex h-full w-full items-center gap-5 rounded-2xl border border-border/70 bg-card/50 p-6 text-start backdrop-blur-sm transition-colors hover:border-primary/40"
                >
                  <div className="relative shrink-0">
                    <img
                      src={c.avatar}
                      alt={t("callers.avatarAlt", { name, language })}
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
                    <h3 className="font-display text-xl font-semibold tracking-tight">{name}</h3>
                    <p className="text-sm text-primary">{language}</p>
                    <p className="mt-1.5 text-sm text-muted-foreground">{t(c.tagline)}</p>
                    <span className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-muted-foreground">
                      {isPlaying ? t("callers.playing") : t("callers.tapToHear")}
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
            {t("landing.callers.cta")}
            <ArrowRight className="size-3.5 flip-rtl" aria-hidden />
          </Link>
        </div>
      </section>

      {/* ── How it works ─────────────────────────────────────── */}
      <section id="how" className="mx-auto mt-28 max-w-6xl px-5 scroll-mt-24">
        <Reveal className="mx-auto max-w-xl text-center">
          <p className="telemetry text-primary">{t("landing.how.kicker")}</p>
          <h2 className="mt-3 text-balance text-3xl font-bold tracking-tight sm:text-4xl">
            {t("landing.how.title")}
          </h2>
          <p className="mt-4 text-muted-foreground">{t("landing.how.body")}</p>
        </Reveal>
        <ol className="relative mt-14 grid gap-5 sm:grid-cols-3">
          {/* Signal line linking the steps. */}
          <div className="pointer-events-none absolute inset-x-0 top-9 hidden h-px bg-gradient-to-r from-transparent via-primary/40 to-transparent sm:block" />
          {STEPS.map((step, i) => (
            <Reveal key={step.title} delay={0.08 * i} className="relative">
              <li className="group relative h-full overflow-hidden rounded-2xl border border-border/70 bg-card/50 p-6 backdrop-blur-sm transition-colors hover:border-primary/40">
                <div className="flex items-center justify-between">
                  <span className="flex size-11 items-center justify-center rounded-xl border border-primary/25 bg-primary/10 text-primary shadow-[var(--glow-soft)]">
                    <step.icon className="size-5" aria-hidden />
                  </span>
                  <span className="font-mono text-sm tabular-nums text-muted-foreground">
                    {fmt.digits(0)}
                    {fmt.digits(i + 1)}
                  </span>
                </div>
                <h3 className="mt-5 text-lg font-semibold tracking-tight">{t(step.title)}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{t(step.body)}</p>
              </li>
            </Reveal>
          ))}
        </ol>
      </section>

      {/* ── Trust ────────────────────────────────────────────── */}
      <section className="mx-auto mt-28 max-w-6xl px-5">
        <Reveal className="mx-auto max-w-xl text-center">
          <p className="telemetry text-primary">{t("landing.trust.kicker")}</p>
          <h2 className="mt-3 text-balance text-3xl font-bold tracking-tight sm:text-4xl">
            {t("landing.trust.title")}
          </h2>
          <p className="mt-4 text-muted-foreground">{t("landing.trust.body")}</p>
        </Reveal>
        <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {TRUST.map((item, i) => (
            <Reveal key={item.title} delay={0.05 * i}>
              <div className="h-full rounded-2xl border border-border/70 bg-card/50 p-6 backdrop-blur-sm">
                <span className="flex size-11 items-center justify-center rounded-xl border border-border bg-secondary/60 text-primary">
                  <item.icon className="size-5" aria-hidden />
                </span>
                <h3 className="mt-5 text-base font-semibold tracking-tight">{t(item.title)}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{t(item.body)}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ── Pricing ──────────────────────────────────────────── */}
      <section className="mx-auto mt-28 max-w-6xl px-5">
        <Reveal className="mx-auto max-w-xl text-center">
          <p className="telemetry text-primary">{t("landing.pricing.kicker")}</p>
          <h2 className="mt-3 text-balance text-3xl font-bold tracking-tight sm:text-4xl">
            {t("landing.pricing.title")}
          </h2>
          <p className="mt-4 text-muted-foreground">{t("landing.pricing.body")}</p>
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
              {t("landing.final.title")}
            </h2>
            <p className="mx-auto mt-4 max-w-md text-pretty text-muted-foreground">
              {t("landing.final.body")}
            </p>
            <Button asChild size="lg" className="mt-9 px-7 text-base">
              <Link to="/signup">
                {t("landing.final.cta")}
                <ArrowRight className="size-4 flip-rtl" aria-hidden />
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
