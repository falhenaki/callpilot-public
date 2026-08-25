import { Link } from "react-router-dom";
import { Logomark } from "@/components/Logomark";
import { Newsletter } from "@/components/Newsletter";
import { useI18n } from "@/i18n";
import type { StringKey } from "@/i18n";

const COLS: { heading: StringKey; links: { label: StringKey; to: string; external?: boolean }[] }[] = [
  {
    heading: "footer.col.product",
    links: [
      { label: "footer.link.how", to: "/#how" },
      { label: "footer.link.pricing", to: "/pricing" },
      { label: "footer.link.callers", to: "/company#callers" },
      { label: "footer.link.start", to: "/new" },
    ],
  },
  {
    heading: "footer.col.company",
    links: [
      { label: "footer.link.about", to: "/company" },
      { label: "footer.link.blog", to: "/blog" },
      { label: "footer.link.careers", to: "/careers" },
      { label: "footer.link.contact", to: "mailto:hello@callpilot.ai", external: true },
    ],
  },
  {
    heading: "footer.col.resources",
    links: [
      { label: "footer.link.blog", to: "/blog" },
      { label: "footer.link.trust", to: "/blog/etiquette-of-an-ai-that-calls-people" },
      { label: "footer.link.playbook", to: "/blog/get-a-better-price-over-the-phone" },
    ],
  },
  {
    heading: "footer.col.legal",
    links: [
      { label: "footer.link.privacy", to: "/privacy" },
      { label: "footer.link.terms", to: "/terms" },
    ],
  },
];

export function Footer() {
  const { t, fmt } = useI18n();
  return (
    <footer className="relative mt-28 border-t border-border/60 bg-background">
      <div className="mx-auto max-w-6xl px-5 py-16">
        <div className="grid gap-12 lg:grid-cols-[1.4fr_2fr]">
          {/* Brand + newsletter */}
          <div>
            <Link to="/" className="flex items-center gap-2.5 text-lg font-semibold tracking-tight">
              <span className="flex size-8 items-center justify-center rounded-xl border border-primary/30 bg-primary/15 text-primary shadow-[var(--glow-soft)]">
                <Logomark className="size-4.5" />
              </span>
              <span className="font-display">{t("app.brand")}</span>
            </Link>
            <p className="mt-4 max-w-xs text-sm text-muted-foreground">{t("footer.tagline")}</p>
            <div className="mt-6">
              <p className="telemetry text-muted-foreground">{t("footer.newsletter")}</p>
              <Newsletter className="mt-3 max-w-md" />
            </div>
          </div>

          {/* Link columns */}
          <div className="grid grid-cols-2 gap-8 sm:grid-cols-4">
            {COLS.map((col) => (
              <div key={col.heading}>
                <p className="telemetry text-muted-foreground">{t(col.heading)}</p>
                <ul className="mt-4 space-y-2.5">
                  {col.links.map((l) => (
                    <li key={l.label}>
                      {l.external ? (
                        <a
                          href={l.to}
                          className="text-sm text-foreground/75 transition-colors hover:text-foreground"
                        >
                          {t(l.label)}
                        </a>
                      ) : (
                        <Link
                          to={l.to}
                          className="text-sm text-foreground/75 transition-colors hover:text-foreground"
                        >
                          {t(l.label)}
                        </Link>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-14 flex flex-col items-start justify-between gap-4 border-t border-border/60 pt-6 sm:flex-row sm:items-center">
          <p className="text-xs text-muted-foreground">
            {t("footer.copyright", { year: fmt.digits(new Date().getFullYear()) })}
          </p>
          <p className="text-xs text-muted-foreground">{t("footer.built")}</p>
        </div>
      </div>
    </footer>
  );
}
