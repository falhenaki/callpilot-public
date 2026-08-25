import { ArrowRight, Globe, Heart, Play, ShieldCheck, Sparkles } from "lucide-react";
import { Link } from "react-router-dom";
import { CALLERS } from "../callers";
import { useVoicePreview } from "../useVoicePreview";
import { Aurora, SignalBars } from "@/components/Aurora";
import { Reveal } from "@/components/Reveal";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n";
import type { StringKey } from "@/i18n";

const VALUES: { icon: typeof ShieldCheck; title: StringKey; body: StringKey }[] = [
  { icon: ShieldCheck, title: "company.value1.title", body: "company.value1.body" },
  { icon: Heart, title: "company.value2.title", body: "company.value2.body" },
  { icon: Sparkles, title: "company.value3.title", body: "company.value3.body" },
];

/** Headline numbers; the digits are formatted per locale, the labels translated. */
const STATS: { value: number; label: StringKey }[] = [
  { value: 2, label: "company.stat1" },
  { value: 3, label: "company.stat2" },
  { value: 2, label: "company.stat3" },
  { value: 0, label: "company.stat4" },
];

export default function Company() {
  const { playing, play } = useVoicePreview();
  const { t, tList, fmt } = useI18n();
  return (
    <div className="space-y-28">
      {/* Hero */}
      <section className="relative isolate overflow-hidden">
        <Aurora className="-z-10" intensity="subtle" grid />
        <div className="mx-auto max-w-3xl text-center">
          <p className="telemetry text-primary">{t("company.kicker")}</p>
          <h1 className="mt-3 text-balance text-4xl font-bold leading-tight tracking-tight sm:text-5xl">
            {t("company.h1.lead")}{" "}
            <span className="text-signal-gradient">{t("company.h1.highlight")}</span>
            {t("company.h1.tail")}
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-pretty text-lg text-muted-foreground">{t("company.body")}</p>
        </div>
        <div className="mx-auto mt-12 grid max-w-3xl grid-cols-2 gap-px overflow-hidden rounded-2xl border border-border/70 bg-border/40 sm:grid-cols-4">
          {STATS.map((s) => (
            <div key={s.label} className="bg-card/60 p-6 text-center backdrop-blur-sm">
              <p className="font-mono text-3xl font-semibold tabular-nums text-primary">{fmt.digits(s.value)}</p>
              <p className="mt-1 text-xs text-muted-foreground">{t(s.label)}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Values */}
      <section className="mx-auto max-w-6xl">
        <Reveal className="mx-auto max-w-xl text-center">
          <p className="telemetry text-primary">{t("company.values.kicker")}</p>
          <h2 className="mt-3 text-balance text-3xl font-bold tracking-tight sm:text-4xl">
            {t("company.values.title")}
          </h2>
        </Reveal>
        <div className="mt-12 grid gap-5 md:grid-cols-3">
          {VALUES.map((v, i) => (
            <Reveal key={v.title} delay={0.06 * i}>
              <div className="h-full rounded-2xl border border-border/70 bg-card/50 p-6 backdrop-blur-sm">
                <span className="flex size-11 items-center justify-center rounded-xl border border-primary/25 bg-primary/10 text-primary shadow-[var(--glow-soft)]">
                  <v.icon className="size-5" aria-hidden />
                </span>
                <h3 className="mt-5 text-lg font-semibold tracking-tight">{t(v.title)}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{t(v.body)}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* Meet the callers */}
      <section id="callers" className="mx-auto max-w-6xl scroll-mt-24">
        <Reveal className="mx-auto max-w-xl text-center">
          <p className="telemetry text-primary">{t("company.callers.kicker")}</p>
          <h2 className="mt-3 text-balance text-3xl font-bold tracking-tight sm:text-4xl">
            {t("company.callers.title")}
          </h2>
          <p className="mt-4 text-muted-foreground">{t("company.callers.body")}</p>
        </Reveal>
        <div className="mx-auto mt-12 grid max-w-3xl gap-6 sm:grid-cols-2">
          {CALLERS.map((c, i) => {
            const isPlaying = playing === c.name;
            const name = t(c.name);
            const language = t(c.language);
            return (
            <Reveal key={c.name} delay={0.08 * i}>
              <div className="group relative h-full overflow-hidden rounded-2xl border border-border/70 bg-card/50 p-6 backdrop-blur-sm transition-colors hover:border-primary/40">
                <div className="flex items-center gap-4">
                  <button
                    type="button"
                    onClick={() => play(c.name, c.preview)}
                    aria-label={t("callers.hear", { name })}
                    className="relative shrink-0 rounded-2xl outline-none focus-visible:ring-[3px] focus-visible:ring-primary/40"
                  >
                    <img
                      src={c.avatar}
                      alt={t("callers.avatarAlt", { name, language })}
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
                    <h3 className="font-display text-xl font-semibold tracking-tight">{name}</h3>
                    <p className="text-sm text-primary">{language}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {isPlaying ? t("callers.playing") : t(c.tagline)}
                    </p>
                  </div>
                </div>
                <p className="mt-5 text-sm text-muted-foreground">{t(c.bio)}</p>
                <ul className="mt-4 flex flex-wrap gap-2">
                  {tList(c.strengths).map((s) => (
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
                <p className="telemetry text-primary">{t("company.careers.kicker")}</p>
                <h2 className="mt-3 text-balance text-3xl font-bold tracking-tight sm:text-4xl">
                  {t("company.careers.title")}
                </h2>
                <p className="mt-4 max-w-xl text-muted-foreground">{t("company.careers.body")}</p>
                <div className="mt-4 inline-flex items-center gap-2 text-sm text-muted-foreground">
                  <Globe className="size-4 text-primary" aria-hidden />
                  {t("company.careers.remote")}
                </div>
              </div>
              <div className="lg:justify-self-end">
                <Button asChild size="lg">
                  <Link to="/careers">
                    {t("company.careers.cta")}
                    <ArrowRight className="size-4 flip-rtl" aria-hidden />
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
