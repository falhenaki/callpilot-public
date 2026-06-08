import { useEffect, useState } from "react";
import { useAccount } from "../account/AccountContext";
import { api } from "../api";

const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600";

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
      <h1 className="text-xl font-semibold">Your profile</h1>
      <p className="mt-1 text-sm text-stone-500">
        The assistant uses these on calls — e.g. to book a reservation under your name or give a
        callback number when a business asks. Without them, it can't finish bookings that need a name.
      </p>

      <form onSubmit={submit} className="mt-6 space-y-4 rounded-xl border border-stone-200 bg-white p-6">
        <label className="block">
          <span className="text-sm font-medium">Your name</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoComplete="name"
            placeholder="e.g. Alex Rivera"
            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
          />
          <span className="mt-1 block text-xs text-stone-400">Used to hold reservations and appointments.</span>
        </label>

        <label className="block">
          <span className="text-sm font-medium">Callback number</span>
          <input
            value={callbackNumber}
            onChange={(e) => setCallbackNumber(e.target.value)}
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            spellCheck={false}
            placeholder="+14155551234"
            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm tabular-nums focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
          />
          <span className="mt-1 block text-xs text-stone-400">
            International format. Given out only if a business asks how to reach you.
          </span>
        </label>

        <label className="block">
          <span className="text-sm font-medium">Knowledge / context</span>
          <textarea
            value={knowledge}
            onChange={(e) => setKnowledge(e.target.value)}
            rows={4}
            placeholder="Reference info the assistant should have on every call — e.g. policy numbers, your address, preferences, recurring talking points."
            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
          />
          <span className="mt-1 block text-xs text-stone-400">
            Applied to every call. For one-off facts, add context on the task instead.
          </span>
        </label>

        {error && (
          <p className="text-sm text-red-600" role="alert">
            {error}
          </p>
        )}
        {saved && <p className="text-sm text-emerald-700">Saved.</p>}

        <button
          type="submit"
          disabled={saving}
          className={`w-full rounded-lg bg-emerald-600 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 ${FOCUS}`}
        >
          {saving ? "Saving…" : "Save profile"}
        </button>
      </form>
    </div>
  );
}
