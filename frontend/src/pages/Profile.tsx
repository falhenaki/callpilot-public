import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import { useAccount } from "../account/AccountContext";
import { api } from "../api";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n";

const INPUT =
  "mt-1.5 w-full rounded-xl border border-border/80 bg-card/60 px-4 py-2.5 text-sm text-foreground outline-none backdrop-blur-sm transition-colors placeholder:text-muted-foreground focus-visible:border-primary/60 focus-visible:ring-[3px] focus-visible:ring-primary/25";

export default function Profile() {
  const { account, reload } = useAccount();
  const { t } = useI18n();
  const [name, setName] = useState("");
  const [callbackNumber, setCallbackNumber] = useState("");
  const [knowledge, setKnowledge] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Seed the form once the account loads.
  useEffect(() => {
    if (account) {
      setName(account.name ?? "");
      setCallbackNumber(account.callbackNumber ?? "");
      setKnowledge(account.knowledge ?? "");
    }
  }, [account]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaved(false);
    setSaving(true);
    try {
      await api.updateProfile(name.trim(), callbackNumber.trim(), knowledge.trim());
      await reload();
      setSaved(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("profile.saveError"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-lg">
      <p className="telemetry text-primary">{t("profile.kicker")}</p>
      <h1 className="mt-2 text-2xl font-bold tracking-tight">{t("profile.title")}</h1>
      <p className="mt-1.5 text-sm text-muted-foreground">{t("profile.body")}</p>

      <form
        onSubmit={submit}
        className="mt-6 space-y-5 rounded-2xl border border-border/70 bg-card/50 p-6 backdrop-blur-sm"
      >
        <label className="block">
          <span className="telemetry text-muted-foreground">{t("profile.name")}</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoComplete="name"
            placeholder={t("profile.namePlaceholder")}
            className={INPUT}
          />
          <span className="mt-1.5 block text-xs text-muted-foreground">{t("profile.nameHint")}</span>
        </label>

        <label className="block">
          <span className="telemetry text-muted-foreground">{t("profile.callback")}</span>
          <input
            value={callbackNumber}
            onChange={(e) => setCallbackNumber(e.target.value)}
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            spellCheck={false}
            dir="ltr"
            placeholder="+14155551234"
            className={`${INPUT} tabular-nums`}
          />
          <span className="mt-1.5 block text-xs text-muted-foreground">{t("profile.callbackHint")}</span>
        </label>

        <label className="block">
          <span className="telemetry text-muted-foreground">{t("profile.knowledge")}</span>
          <textarea
            value={knowledge}
            onChange={(e) => setKnowledge(e.target.value)}
            rows={4}
            placeholder={t("profile.knowledgePlaceholder")}
            className={INPUT}
          />
          <span className="mt-1.5 block text-xs text-muted-foreground">{t("profile.knowledgeHint")}</span>
        </label>

        {error && (
          <p className="text-sm text-destructive" role="alert">
            {error}
          </p>
        )}
        {saved && (
          <p className="flex items-center gap-2 rounded-xl border border-primary/30 bg-primary/10 px-3 py-2 text-sm text-primary">
            <Check className="size-4" aria-hidden="true" />
            {t("profile.saved")}
          </p>
        )}

        <Button type="submit" disabled={saving} className="w-full">
          {saving ? t("profile.saving") : t("profile.save")}
        </Button>
      </form>
    </div>
  );
}
