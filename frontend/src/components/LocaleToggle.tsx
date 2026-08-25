import { Languages } from "lucide-react";
import { useI18n } from "@/i18n";
import { cn } from "@/lib/utils";

/**
 * Switches between the two locales. There are only two, so this is a direct
 * toggle rather than a menu — the label always names the language you'd get,
 * written in that language, so it's readable whichever one you're stuck in.
 */
export default function LocaleToggle({ className }: { className?: string }) {
  const { locale, setLocale, t } = useI18n();
  const next = locale === "ar" ? "en" : "ar";
  const label = next === "ar" ? t("locale.ar") : t("locale.en");

  return (
    <button
      type="button"
      onClick={() => setLocale(next)}
      lang={next}
      title={t("locale.switchTo", { language: label })}
      aria-label={t("locale.switchTo", { language: label })}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border border-border/70 bg-card/50 px-3 py-1.5",
        "text-xs font-medium text-muted-foreground backdrop-blur-sm transition-colors",
        "hover:border-primary/30 hover:text-foreground",
        className,
      )}
    >
      <Languages className="size-3.5" aria-hidden="true" />
      {label}
    </button>
  );
}
