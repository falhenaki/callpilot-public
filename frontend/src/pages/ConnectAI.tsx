import { useState } from "react";
import { Check, Copy } from "lucide-react";

const MCP_URL = `${((import.meta.env.VITE_API_URL as string | undefined) ?? "").replace(/\/$/, "")}/mcp`;

function CopyField({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    await navigator.clipboard.writeText(value);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <div className="mt-1.5 flex items-center gap-2 rounded-xl border border-border/80 bg-card/60 px-4 py-2.5 backdrop-blur-sm">
      <code className="min-w-0 flex-1 truncate text-sm text-foreground">{value}</code>
      <button
        onClick={copy}
        className="shrink-0 text-muted-foreground transition-colors hover:text-foreground"
        aria-label="Copy to clipboard"
      >
        {copied ? <Check className="size-4 text-primary" /> : <Copy className="size-4" />}
      </button>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-border/70 bg-card/50 p-6 backdrop-blur-sm">
      <h2 className="text-base font-semibold">{title}</h2>
      <div className="mt-3 space-y-3 text-sm text-muted-foreground">{children}</div>
    </section>
  );
}

export default function ConnectAI() {
  return (
    <div className="mx-auto max-w-lg">
      <p className="telemetry text-primary">Integrations</p>
      <h1 className="mt-2 text-2xl font-bold tracking-tight">Connect your AI</h1>
      <p className="mt-1.5 text-sm text-muted-foreground">
        CallPilot speaks MCP, so Claude, ChatGPT and other AI assistants can place calls, follow
        their progress and read the reports for you. Add the connector once, sign in with your
        CallPilot account, and just ask your assistant to make the call. Your plan's limits apply
        exactly as they do here.
      </p>

      <div className="mt-6 space-y-4">
        <div>
          <span className="telemetry text-muted-foreground">Your MCP server URL</span>
          <CopyField value={MCP_URL} />
        </div>

        <Section title="Claude (claude.ai & desktop app)">
          <ol className="list-decimal space-y-1.5 ps-4">
            <li>Open Settings → Connectors → Add custom connector.</li>
            <li>Paste the MCP server URL above and add it.</li>
            <li>A CallPilot sign-in window opens — log in with your usual email and password.</li>
            <li>
              Ask Claude something like <em>"Call these three restaurants and ask about a table for
              4 tonight."</em>
            </li>
          </ol>
        </Section>

        <Section title="Claude Code">
          <p>Add the server, then authenticate from inside a session:</p>
          <CopyField value={`claude mcp add --transport http callpilot ${MCP_URL}`} />
          <p>
            Run <code className="text-foreground">/mcp</code> in Claude Code and pick CallPilot to
            complete the sign-in.
          </p>
        </Section>

        <Section title="ChatGPT">
          <ol className="list-decimal space-y-1.5 ps-4">
            <li>Enable developer mode: Settings → Apps &amp; Connectors → Advanced → Developer mode.</li>
            <li>Choose Create (custom connector), paste the MCP server URL, and pick OAuth.</li>
            <li>Sign in with your CallPilot account when prompted.</li>
          </ol>
        </Section>

        <Section title="Good to know">
          <ul className="list-disc space-y-1.5 ps-4">
            <li>Calls made through an assistant use your plan's minutes, same as calls made here.</li>
            <li>
              Your assistant can create and cancel calls, read reports, and manage schedules — it
              can't change your billing.
            </li>
            <li>You can revoke access anytime by removing the connector in the assistant's settings.</li>
          </ul>
        </Section>
      </div>
    </div>
  );
}
