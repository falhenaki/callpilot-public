import ReactMarkdown from "react-markdown";
import { Aurora } from "@/components/Aurora";
import { useI18n } from "@/i18n";

export default function Legal({ kind }: { kind: "privacy" | "terms" }) {
  const { t } = useI18n();
  const isPrivacy = kind === "privacy";
  return (
    <div className="relative isolate overflow-hidden">
      <Aurora className="-z-10" intensity="subtle" />
      <header className="mx-auto max-w-2xl">
        <p className="telemetry text-primary">{t("legal.kicker")}</p>
        <h1 className="mt-3 text-balance text-4xl font-bold tracking-tight">
          {isPrivacy ? t("legal.privacy") : t("legal.terms")}
        </h1>
        <p className="mt-3 font-mono text-sm text-muted-foreground">
          {t("legal.updated", { date: t("legal.updatedDate") })}
        </p>
      </header>
      <div className="prose prose-invert mx-auto mt-10 max-w-2xl prose-headings:font-display prose-headings:tracking-tight prose-h3:text-xl prose-a:text-primary prose-strong:text-foreground prose-li:marker:text-primary">
        <ReactMarkdown>{isPrivacy ? t("legal.privacyBody") : t("legal.termsBody")}</ReactMarkdown>
      </div>
    </div>
  );
}
