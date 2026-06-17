import ReactMarkdown from "react-markdown";
import { Aurora } from "@/components/Aurora";

const UPDATED = "June 1, 2026";

const PRIVACY = `CallPilot ("we", "us") makes phone calls on your behalf using an AI voice agent. This policy explains what we collect and why. It is a plain-language summary, not legal advice.

### What we collect

- **Account details** — your name, email, and the callback number you provide.
- **Task details** — what you ask the agent to do: the goal, your questions, and the businesses to call.
- **Call data** — recordings and transcripts of the calls the agent places for you, and the reports we generate from them.
- **Billing data** — handled by our payments provider (Stripe). We do not store your full card number.

### How we use it

We use your data to place calls, generate your reports, run your account, and improve the service. We do **not** sell your personal data.

### Disclosure on calls

Where the law requires it — for example in the EU and EEA under the AI Act — the agent discloses that it is an AI calling on your behalf. This is enforced on our servers.

### Your choices

You can access, export, or delete your account data by contacting us. Deleting your account removes your tasks, transcripts, and reports, subject to limited legal retention.

### Contact

Questions? Email privacy@callpilot.ai.`;

const TERMS = `These terms govern your use of CallPilot. By using the service, you agree to them.

### The service

CallPilot places phone calls on your behalf using an AI voice agent, gathers information toward a goal you set, and returns a report. You are responsible for the goals you set and for ensuring the calls you request are lawful.

### What the agent will and won’t do

- It pursues the goal you set and gathers the information you ask for.
- It will hold a free, cancellable booking where appropriate.
- It will **not** make payments, place deposits, sign contracts, or make legal commitments on your behalf.

### Acceptable use

Don’t use CallPilot to harass, deceive, or defraud anyone, to place calls that are illegal in the relevant jurisdiction, or to evade required AI disclosure. We may suspend accounts that do.

### Billing

Paid plans bill by the minute against a monthly bundle, with a per-call minimum. Free trial calls are included as described at signup. Unused minutes do not roll over. You can cancel anytime.

### Disclaimers

The service is provided "as is." The agent acts on the information you give it and on what businesses tell it; we can’t guarantee a business’s availability, pricing, or accuracy.

### Contact

Questions? Email legal@callpilot.ai.`;

export default function Legal({ kind }: { kind: "privacy" | "terms" }) {
  const isPrivacy = kind === "privacy";
  return (
    <div className="relative isolate overflow-hidden">
      <Aurora className="-z-10" intensity="subtle" />
      <header className="mx-auto max-w-2xl">
        <p className="telemetry text-primary">Legal</p>
        <h1 className="mt-3 text-balance text-4xl font-bold tracking-tight">
          {isPrivacy ? "Privacy Policy" : "Terms of Service"}
        </h1>
        <p className="mt-3 font-mono text-sm text-muted-foreground">Last updated {UPDATED}</p>
      </header>
      <div className="prose prose-invert mx-auto mt-10 max-w-2xl prose-headings:font-display prose-headings:tracking-tight prose-h3:text-xl prose-a:text-primary prose-strong:text-foreground prose-li:marker:text-primary">
        <ReactMarkdown>{isPrivacy ? PRIVACY : TERMS}</ReactMarkdown>
      </div>
    </div>
  );
}
