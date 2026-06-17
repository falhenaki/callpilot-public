import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import { useAccount } from "../account/AccountContext";
import { api } from "../api";
import { Button } from "@/components/ui/button";

const INPUT =
  "mt-1.5 w-full rounded-xl border border-border/80 bg-card/60 px-4 py-2.5 text-sm text-foreground outline-none backdrop-blur-sm transition-colors placeholder:text-muted-foreground focus-visible:border-primary/60 focus-visible:ring-[3px] focus-visible:ring-primary/25";

export default function Profile() {
  const { account, reload } = useAccount();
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
      setError(err instanceof Error ? err.message : "Could not save");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-lg">
      <p className="telemetry text-primary">Account settings</p>
      <h1 className="mt-2 text-2xl font-bold tracking-tight">Your profile</h1>
      <p className="mt-1.5 text-sm text-muted-foreground">
        The assistant uses these on calls — e.g. to book a reservation under your name or give a
        callback number when a business asks. Without them, it can't finish bookings that need a name.
      </p>

      <form
        onSubmit={submit}
        className="mt-6 space-y-5 rounded-2xl border border-border/70 bg-card/50 p-6 backdrop-blur-sm"
      >
        <label className="block">
          <span className="telemetry text-muted-foreground">Your name</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoComplete="name"
            placeholder="e.g. Alex Rivera"
            className={INPUT}
          />
          <span className="mt-1.5 block text-xs text-muted-foreground">Used to hold reservations and appointments.</span>
        </label>

        <label className="block">
          <span className="telemetry text-muted-foreground">Callback number</span>
          <input
            value={callbackNumber}
            onChange={(e) => setCallbackNumber(e.target.value)}
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            spellCheck={false}
            placeholder="+14155551234"
            className={`${INPUT} tabular-nums`}
          />
          <span className="mt-1.5 block text-xs text-muted-foreground">
            International format. Given out only if a business asks how to reach you.
          </span>
        </label>

        <label className="block">
          <span className="telemetry text-muted-foreground">Knowledge / context</span>
          <textarea
            value={knowledge}
            onChange={(e) => setKnowledge(e.target.value)}
            rows={4}
            placeholder="Reference info the assistant should have on every call — e.g. policy numbers, your address, preferences, recurring talking points."
            className={INPUT}
          />
          <span className="mt-1.5 block text-xs text-muted-foreground">
            Applied to every call. For one-off facts, add context on the task instead.
          </span>
        </label>

        {error && (
          <p className="text-sm text-destructive" role="alert">
            {error}
          </p>
        )}
        {saved && (
          <p className="flex items-center gap-2 rounded-xl border border-primary/30 bg-primary/10 px-3 py-2 text-sm text-primary">
            <Check className="size-4" aria-hidden="true" />
            Saved.
          </p>
        )}

        <Button type="submit" disabled={saving} className="w-full">
          {saving ? "Saving…" : "Save profile"}
        </Button>
      </form>
    </div>
  );
}
