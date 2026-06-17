import { Link } from "react-router-dom";
import { Logomark } from "@/components/Logomark";
import { Newsletter } from "@/components/Newsletter";

const COLS: { heading: string; links: { label: string; to: string; external?: boolean }[] }[] = [
  {
    heading: "Product",
    links: [
      { label: "How it works", to: "/#how" },
      { label: "Pricing", to: "/pricing" },
      { label: "Meet the callers", to: "/company#callers" },
      { label: "Start a call", to: "/new" },
    ],
  },
  {
    heading: "Company",
    links: [
      { label: "About", to: "/company" },
      { label: "Blog", to: "/blog" },
      { label: "Careers", to: "/company#careers" },
      { label: "Contact", to: "mailto:hello@callpilot.ai", external: true },
    ],
  },
  {
    heading: "Resources",
    links: [
      { label: "Blog", to: "/blog" },
      { label: "Trust & Safety", to: "/blog/etiquette-of-an-ai-that-calls-people" },
      { label: "Negotiation playbook", to: "/blog/get-a-better-price-over-the-phone" },
    ],
  },
  {
    heading: "Legal",
    links: [
      { label: "Privacy", to: "/privacy" },
      { label: "Terms", to: "/terms" },
    ],
  },
];

export function Footer() {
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
              <span className="font-display">CallPilot</span>
            </Link>
            <p className="mt-4 max-w-xs text-sm text-muted-foreground">
              The AI that makes the calls you keep putting off. Hand off a quote, a booking, a price
              to talk down — and just decide.
            </p>
            <div className="mt-6">
              <p className="telemetry text-muted-foreground">Get the occasional dispatch</p>
              <Newsletter className="mt-3 max-w-md" />
            </div>
          </div>

          {/* Link columns */}
          <div className="grid grid-cols-2 gap-8 sm:grid-cols-4">
            {COLS.map((col) => (
              <div key={col.heading}>
                <p className="telemetry text-muted-foreground">{col.heading}</p>
                <ul className="mt-4 space-y-2.5">
                  {col.links.map((l) => (
                    <li key={l.label}>
                      {l.external ? (
                        <a
                          href={l.to}
                          className="text-sm text-foreground/75 transition-colors hover:text-foreground"
                        >
                          {l.label}
                        </a>
                      ) : (
                        <Link
                          to={l.to}
                          className="text-sm text-foreground/75 transition-colors hover:text-foreground"
                        >
                          {l.label}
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
            © {new Date().getFullYear()} CallPilot, Inc. All rights reserved.
          </p>
          <p className="text-xs text-muted-foreground">
            Built for the calls you’d rather not make.
          </p>
        </div>
      </div>
    </footer>
  );
}
