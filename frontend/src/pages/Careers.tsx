import { ArrowRight, Clock, Globe, Heart, Sparkles } from "lucide-react";
import { Aurora } from "@/components/Aurora";
import { Reveal } from "@/components/Reveal";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n";
import type { StringKey } from "@/i18n";

const HOW_WE_WORK: { icon: typeof Globe; title: StringKey; body: StringKey }[] = [
  { icon: Globe, title: "careers.how1.title", body: "careers.how1.body" },
  { icon: Heart, title: "careers.how2.title", body: "careers.how2.body" },
  { icon: Sparkles, title: "careers.how3.title", body: "careers.how3.body" },
];

export default function Careers() {
  const { t } = useI18n();
  return (
    <div className="space-y-24">
      {/* Hero */}
      <section className="relative isolate overflow-hidden">
        <Aurora className="-z-10" intensity="subtle" grid />
        <div className="mx-auto max-w-3xl text-center">
          <p className="telemetry text-primary">{t("careers.kicker")}</p>
          <h1 className="mt-3 text-balance text-4xl font-bold leading-tight tracking-tight sm:text-5xl">
            {t("careers.h1.lead")} <span className="text-signal-gradient">{t("careers.h1.highlight")}</span>
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-pretty text-lg text-muted-foreground">{t("careers.body")}</p>
        </div>
      </section>

      {/* Open roles — currently none */}
      <section className="mx-auto max-w-3xl">
        <Reveal>
          <div className="flex items-center justify-between">
            <h2 className="text-2xl font-bold tracking-tight">{t("careers.openRoles")}</h2>
            <span className="telemetry text-muted-foreground">{t("careers.openCount")}</span>
          </div>
          <div className="relative isolate mt-6 overflow-hidden rounded-2xl border border-border/70 bg-card/50 p-10 text-center backdrop-blur-sm">
            <Aurora className="-z-10" intensity="subtle" />
            <span className="mx-auto flex size-12 items-center justify-center rounded-2xl border border-primary/25 bg-primary/10 text-primary shadow-[var(--glow-soft)]">
              <Clock className="size-6" aria-hidden />
            </span>
            <h3 className="mt-5 text-lg font-semibold tracking-tight">{t("careers.noneTitle")}</h3>
            <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">{t("careers.noneBody")}</p>
            <Button asChild size="lg" className="mt-7">
              <a href="mailto:careers@callpilot.ai?subject=Introducing%20myself%20to%20CallPilot">
                {t("careers.cta")}
                <ArrowRight className="size-4 flip-rtl" aria-hidden />
              </a>
            </Button>
          </div>
        </Reveal>
      </section>

      {/* How we work */}
      <section className="mx-auto max-w-6xl">
        <Reveal className="mx-auto max-w-xl text-center">
          <p className="telemetry text-primary">{t("careers.how.kicker")}</p>
          <h2 className="mt-3 text-balance text-3xl font-bold tracking-tight sm:text-4xl">
            {t("careers.how.title")}
          </h2>
        </Reveal>
        <div className="mt-12 grid gap-5 md:grid-cols-3">
          {HOW_WE_WORK.map((v, i) => (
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
    </div>
  );
}
