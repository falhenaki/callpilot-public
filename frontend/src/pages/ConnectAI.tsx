import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { useI18n } from "@/i18n";
import type { StringKey } from "@/i18n";

const MCP_URL = `${((import.meta.env.VITE_API_URL as string | undefined) ?? "").replace(/\/$/, "")}/mcp`;

function CopyField({ value }: { value: string }) {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    await navigator.clipboard.writeText(value);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <div className="mt-1.5 flex items-center gap-2 rounded-xl border border-border/80 bg-card/60 px-4 py-2.5 backdrop-blur-sm">
      {/* URLs and shell commands are Latin — keep them LTR even on an RTL page. */}
      <code className="ltr-content min-w-0 flex-1 truncate text-sm text-foreground">{value}</code>
      <button
        onClick={copy}
        className="shrink-0 text-muted-foreground transition-colors hover:text-foreground"
        aria-label={t("connect.copy")}
      >
        {copied ? <Check className="size-4 text-primary" /> : <Copy className="size-4" />}
      </button>
    </div>
  );
}

function Section({ title, children }: { title: StringKey; children: React.ReactNode }) {
  const { t } = useI18n();
  return (
    <section className="rounded-2xl border border-border/70 bg-card/50 p-6 backdrop-blur-sm">
      <h2 className="text-base font-semibold">{t(title)}</h2>
      <div className="mt-3 space-y-3 text-sm text-muted-foreground">{children}</div>
    </section>
  );
}

export default function ConnectAI() {
  const { t, tList } = useI18n();
  return (
    <div className="mx-auto max-w-lg">
      <p className="telemetry text-primary">{t("connect.kicker")}</p>
      <h1 className="mt-2 text-2xl font-bold tracking-tight">{t("connect.title")}</h1>
      <p className="mt-1.5 text-sm text-muted-foreground">{t("connect.body")}</p>

      <div className="mt-6 space-y-4">
        <div>
          <span className="telemetry text-muted-foreground">{t("connect.urlLabel")}</span>
          <CopyField value={MCP_URL} />
        </div>

        <Section title="connect.claude.title">
          <ol className="list-decimal space-y-1.5 ps-4">
            <li>{t("connect.claude.step1")}</li>
            <li>{t("connect.claude.step2")}</li>
            <li>{t("connect.claude.step3")}</li>
            <li>
              {t("connect.claude.step4before")} <em>{t("connect.claude.step4quote")}</em>
            </li>
          </ol>
        </Section>

        <Section title="connect.code.title">
          <p>{t("connect.code.body")}</p>
          <CopyField value={`claude mcp add --transport http callpilot ${MCP_URL}`} />
          <p>
            {t("connect.code.runBefore")}{" "}
            <code className="ltr-content text-foreground">/mcp</code>{" "}
            {t("connect.code.runAfter")}
          </p>
        </Section>

        <Section title="connect.chatgpt.title">
          <ol className="list-decimal space-y-1.5 ps-4">
            <li>{t("connect.chatgpt.step1")}</li>
            <li>{t("connect.chatgpt.step2")}</li>
            <li>{t("connect.chatgpt.step3")}</li>
          </ol>
        </Section>

        <Section title="connect.good.title">
          <ul className="list-disc space-y-1.5 ps-4">
            {tList("connect.good.items").map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </Section>
      </div>
    </div>
  );
}
