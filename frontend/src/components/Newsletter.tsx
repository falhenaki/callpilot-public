import { useState } from "react";
import { ArrowRight, Check } from "lucide-react";
import { useI18n } from "@/i18n";
import { cn } from "@/lib/utils";

/**
 * Newsletter signup. Front-end only for now — there is no email backend wired up,
 * so on submit we optimistically confirm and stash the address in localStorage.
 * Swap `handleSubmit` for an API call when the list provider is connected.
 */
export function Newsletter({ className, compact = false }: { className?: string; compact?: boolean }) {
  const { t } = useI18n();
  const [email, setEmail] = useState("");
  const [done, setDone] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    try {
      localStorage.setItem("cp_newsletter", email.trim());
    } catch {
      /* ignore storage errors */
    }
    setDone(true);
  };

  if (done) {
    return (
      <div
        className={cn(
          "flex items-center gap-2 rounded-xl border border-primary/30 bg-primary/10 px-4 py-3 text-sm text-primary",
          className,
        )}
      >
        <Check className="size-4 shrink-0" aria-hidden />
        {t("newsletter.done")}
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className={cn("flex flex-col gap-2 sm:flex-row", className)}>
      <label htmlFor={compact ? "nl-compact" : "nl"} className="sr-only">
        {t("newsletter.emailLabel")}
      </label>
      <input
        id={compact ? "nl-compact" : "nl"}
        type="email"
        required
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder={t("newsletter.placeholder")}
        className="h-11 flex-1 rounded-xl border border-border/80 bg-card/60 px-4 text-sm text-foreground outline-none backdrop-blur-sm transition-colors placeholder:text-muted-foreground focus-visible:border-primary/60 focus-visible:ring-[3px] focus-visible:ring-primary/25"
      />
      <button
        type="submit"
        className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-[var(--glow-signal)] transition-all hover:brightness-110"
      >
        {t("newsletter.subscribe")}
        <ArrowRight className="size-4 flip-rtl" aria-hidden />
      </button>
    </form>
  );
}
