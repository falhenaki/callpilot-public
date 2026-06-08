import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAccount } from "../account/AccountContext";
import { ApiError, api } from "../api";
import { LANGUAGES } from "../languages";
import { VOICES } from "../voices";
import type { IntakeResponse, IntakeTurn } from "../types";

// Static first turn — shown instantly so we don't spend an LLM round-trip just
// to greet. The backend takes over once the user answers.
const FIRST_TURN: IntakeResponse = {
  reply: "Hi! I'm your CallPilot assistant — I can call a business or a person for you. What would you like handled?",
  done: false,
  options: ["Get price quotes", "Book an appointment", "Check availability", "Negotiate a deal", "Pass along a message"],
  allowMultiple: false,
  allowFreeText: true,
  task: null,
};

const reduceMotion = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600";

export default function NewTask() {
  const navigate = useNavigate();
  const { reload } = useAccount();
  const [history, setHistory] = useState<IntakeTurn[]>([
    { role: "assistant", content: FIRST_TURN.reply },
  ]);
  const [current, setCurrent] = useState<IntakeResponse | null>(FIRST_TURN);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [text, setText] = useState("");
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [billingBlock, setBillingBlock] = useState<string | null>(null);
  const [voiceId, setVoiceId] = useState("");
  const [language, setLanguage] = useState("en");
  const [context, setContext] = useState("");
  const [scheduleMode, setScheduleMode] = useState<"now" | "later" | "repeat">("now");
  const [runAt, setRunAt] = useState("");
  const [cron, setCron] = useState("0 9 * * *");
  const [rememberPrevious, setRememberPrevious] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const lastSent = useRef<IntakeTurn[] | null>(null);

  const done = !!(current?.done && current.task);

  // Keep the chat scrolled to the newest message.
  useEffect(() => {
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: reduceMotion() ? "auto" : "smooth",
    });
  }, [history, loading]);

  // Move focus to the answer box on each new question (desktop / fine pointer).
  useEffect(() => {
    if (loading || done || !current?.allowFreeText) return;
    if (typeof window !== "undefined" && window.matchMedia("(pointer: fine)").matches) {
      inputRef.current?.focus();
    }
  }, [loading, done, current]);

  async function send(nextHistory: IntakeTurn[]) {
    lastSent.current = nextHistory;
    setLoading(true);
    setError(null);
    setSelected([]);
    setText("");
    try {
      const resp = await api.intake(nextHistory);
      // Guard against an empty reply leaving the user with nothing to act on.
      const reply = resp.reply?.trim()
        ? resp.reply
        : "Sorry, I didn't quite catch that — could you say it another way?";
      setHistory([...nextHistory, { role: "assistant", content: reply }]);
      setCurrent({ ...resp, reply, allowFreeText: resp.done ? resp.allowFreeText : true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  const answer = (value: string) => {
    const v = value.trim();
    if (!v || loading) return;
    void send([...history, { role: "user", content: v }]);
  };

  const retry = () => {
    if (lastSent.current) void send(lastSent.current);
  };

  const startOver = () => {
    setHistory([{ role: "assistant", content: FIRST_TURN.reply }]);
    setCurrent(FIRST_TURN);
    setSelected([]);
    setText("");
    setError(null);
    setBillingBlock(null);
    setVoiceId("");
  };

  const toggle = (opt: string) =>
    setSelected((prev) => (prev.includes(opt) ? prev.filter((o) => o !== opt) : [...prev, opt]));

  const confirm = async () => {
    if (!current?.task) return;
    setCreating(true);
    setError(null);
    setBillingBlock(null);
    const { description, businesses } = current.task;
    const ctx = context.trim() || undefined;
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    try {
      if (scheduleMode === "now") {
        const task = await api.createTask(description, businesses, voiceId || undefined, language, ctx);
        await reload();
        navigate(`/tasks/${task.taskId}`);
        return;
      }
      if (scheduleMode === "later") {
        if (!runAt) throw new Error("Pick a date and time");
        await api.createSchedule({
          description,
          businesses,
          voiceId: voiceId || undefined,
          language,
          context: ctx,
          recurrence: "once",
          runAt: new Date(runAt).toISOString(),
          timezone: tz,
        });
      } else {
        if (!cron.trim()) throw new Error("Enter a cron expression");
        await api.createSchedule({
          description,
          businesses,
          voiceId: voiceId || undefined,
          language,
          context: ctx,
          recurrence: "cron",
          cron: cron.trim(),
          timezone: tz,
          rememberPrevious,
        });
      }
      navigate("/schedules");
    } catch (err) {
      if (err instanceof ApiError && err.status === 402) setBillingBlock(err.message);
      else setError(err instanceof Error ? err.message : "Could not create");
      setCreating(false);
    }
  };

  const CRON_PRESETS: { label: string; cron: string }[] = [
    { label: "Every day · 9 AM", cron: "0 9 * * *" },
    { label: "Weekdays · 9 AM", cron: "0 9 * * 1-5" },
    { label: "Every Monday · 9 AM", cron: "0 9 * * 1" },
    { label: "Every hour", cron: "0 * * * *" },
    { label: "1st of month · 9 AM", cron: "0 9 1 * *" },
  ];

  const callCount = current?.task?.businesses.length ?? 0;

  return (
    <div className="mx-auto max-w-2xl">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">New task</h1>
        {history.length > 1 && (
          <button
            onClick={startOver}
            className={`rounded text-xs font-medium text-stone-500 hover:text-stone-800 ${FOCUS}`}
          >
            ↺ Start over
          </button>
        )}
      </div>
      <Stepper done={done} />

      <div
        ref={scrollRef}
        aria-live="polite"
        className="mt-4 max-h-[55vh] min-h-[38vh] space-y-3 overflow-y-auto overscroll-contain rounded-xl border border-stone-200 bg-white p-4"
      >
        {history.map((turn, i) => (
          <Bubble key={i} role={turn.role} text={turn.content} />
        ))}
        {loading && <Typing />}
      </div>

      {error && (
        <div
          role="alert"
          className="mt-3 flex items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
        >
          <span>{error}</span>
          <button onClick={retry} className={`shrink-0 rounded font-medium underline ${FOCUS}`}>
            Retry
          </button>
        </div>
      )}

      {/* Answer controls — sit directly below the chat (normal flow) */}
      {!loading && current && !done && (
        <div className="mt-4 space-y-3">
          {current.options.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {current.options.map((opt) =>
                current.allowMultiple ? (
                  <button
                    key={opt}
                    aria-pressed={selected.includes(opt)}
                    onClick={() => toggle(opt)}
                    className={`rounded-full border px-3 py-1.5 text-sm transition ${FOCUS} ${
                      selected.includes(opt)
                        ? "border-emerald-500 bg-emerald-50 text-emerald-700"
                        : "border-stone-300 bg-white text-stone-700 hover:border-emerald-400"
                    }`}
                  >
                    {selected.includes(opt) ? "✓ " : ""}
                    {opt}
                  </button>
                ) : (
                  <button
                    key={opt}
                    onClick={() => answer(opt)}
                    className={`rounded-full border border-stone-300 bg-white px-3 py-1.5 text-sm text-stone-700 transition hover:border-emerald-400 hover:bg-emerald-50 ${FOCUS}`}
                  >
                    {opt}
                  </button>
                ),
              )}
            </div>
          )}

          {current.allowMultiple && selected.length > 0 && (
            <button
              onClick={() => answer(selected.join(", "))}
              className={`rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 ${FOCUS}`}
            >
              Continue with {selected.length} selected
            </button>
          )}

          {current.allowFreeText && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                answer(text);
              }}
              className="flex gap-2"
            >
              <input
                ref={inputRef}
                value={text}
                onChange={(e) => setText(e.target.value)}
                aria-label="Your answer"
                autoComplete="off"
                enterKeyHint="send"
                placeholder={current.options.length > 0 ? "Or type your own answer…" : "Type your answer…"}
                className={`flex-1 rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500`}
              />
              <button
                type="submit"
                disabled={!text.trim()}
                className={`rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 ${FOCUS}`}
              >
                Send
              </button>
            </form>
          )}
        </div>
      )}

      {/* Final confirmation */}
      {!loading && done && current?.task && (
        <div className="mt-4 rounded-xl border border-emerald-200 bg-white p-5 shadow-sm">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-emerald-700">Ready to go</h2>
          <p className="mt-2 text-pretty text-sm text-stone-700">{current.task.description}</p>

          <ul className="mt-3 space-y-1 text-sm">
            {current.task.businesses.map((b, i) => (
              <li key={i} className="flex items-center gap-2">
                <span className="min-w-0 truncate font-medium" translate="no">
                  {b.name}
                </span>
                <span className="tabular-nums text-stone-500" translate="no">
                  {b.phoneNumber}
                </span>
              </li>
            ))}
          </ul>

          <label className="mt-4 block text-sm font-medium text-stone-700" htmlFor="language">
            Call language
          </label>
          <select
            id="language"
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
            className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
          >
            {LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>
                {l.label}
              </option>
            ))}
          </select>

          <fieldset className="mt-4">
            <legend className="text-sm font-medium text-stone-700">Assistant voice</legend>
            <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {VOICES.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  aria-pressed={voiceId === v.id}
                  onClick={() => setVoiceId(v.id)}
                  className={`rounded-lg border px-3 py-2 text-left transition ${FOCUS} ${
                    voiceId === v.id
                      ? "border-emerald-500 bg-emerald-50"
                      : "border-stone-300 bg-white hover:border-emerald-400"
                  }`}
                >
                  <span className="block text-sm font-medium">{v.label}</span>
                  <span className="block text-xs text-stone-500">{v.note}</span>
                </button>
              ))}
            </div>
          </fieldset>

          <label className="mt-4 block text-sm font-medium text-stone-700" htmlFor="context">
            Anything the assistant should know? <span className="font-normal text-stone-400">(optional)</span>
          </label>
          <textarea
            id="context"
            value={context}
            onChange={(e) => setContext(e.target.value)}
            rows={2}
            placeholder="Account #, reference info, talking points the agent can use…"
            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
          />

          <fieldset className="mt-4">
            <legend className="text-sm font-medium text-stone-700">When?</legend>
            <div className="mt-2 flex gap-2">
              {(["now", "later", "repeat"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  aria-pressed={scheduleMode === m}
                  onClick={() => setScheduleMode(m)}
                  className={`flex-1 rounded-lg border px-3 py-2 text-sm transition ${FOCUS} ${
                    scheduleMode === m
                      ? "border-emerald-500 bg-emerald-50 text-emerald-700"
                      : "border-stone-300 bg-white text-stone-700 hover:border-emerald-400"
                  }`}
                >
                  {m === "now" ? "Call now" : m === "later" ? "Schedule" : "Repeat"}
                </button>
              ))}
            </div>

            {scheduleMode === "later" && (
              <input
                type="datetime-local"
                value={runAt}
                onChange={(e) => setRunAt(e.target.value)}
                className="mt-3 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
              />
            )}

            {scheduleMode === "repeat" && (
              <div className="mt-3 space-y-2">
                <div className="flex flex-wrap gap-2">
                  {CRON_PRESETS.map((p) => (
                    <button
                      key={p.cron}
                      type="button"
                      onClick={() => setCron(p.cron)}
                      className={`rounded-full border px-3 py-1 text-xs ${FOCUS} ${
                        cron === p.cron
                          ? "border-emerald-500 bg-emerald-50 text-emerald-700"
                          : "border-stone-300 text-stone-600 hover:border-emerald-400"
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
                <input
                  value={cron}
                  onChange={(e) => setCron(e.target.value)}
                  aria-label="Cron expression"
                  spellCheck={false}
                  className="w-full rounded-lg border border-stone-300 px-3 py-2 font-mono text-sm focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                />
                <p className="text-xs text-stone-400">
                  Cron expression (min hour day month weekday), evaluated in your timezone.
                </p>
                <label className="flex items-center gap-2 text-sm text-stone-700">
                  <input
                    type="checkbox"
                    checked={rememberPrevious}
                    onChange={(e) => setRememberPrevious(e.target.checked)}
                    className="rounded border-stone-300"
                  />
                  Let the agent reference what happened on previous calls
                </label>
              </div>
            )}
          </fieldset>

          {scheduleMode === "now" && (
            <p className="mt-4 text-xs text-stone-500">
              This will place {callCount} call{callCount === 1 ? "" : "s"}, drawing from your monthly
              minutes. Calls automatically end if you run out.
            </p>
          )}

          {billingBlock && (
            <div className="mt-3 rounded-lg border border-amber-300 bg-amber-50 p-4" role="alert">
              <p className="text-sm font-medium text-amber-900">{billingBlock}</p>
              <Link
                to="/billing"
                className={`mt-3 inline-block rounded-lg bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-700 ${FOCUS}`}
              >
                Go to Billing →
              </Link>
            </div>
          )}

          <button
            onClick={confirm}
            disabled={creating}
            className={`mt-4 w-full rounded-lg bg-emerald-600 py-3 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 ${FOCUS}`}
          >
            {creating
              ? "Working…"
              : scheduleMode === "now"
                ? "Confirm & make the calls"
                : scheduleMode === "later"
                  ? "Schedule the call"
                  : "Create recurring schedule"}
          </button>
        </div>
      )}
    </div>
  );
}

function Stepper({ done }: { done: boolean }) {
  const steps = ["Describe your task", "Review & confirm"];
  const active = done ? 1 : 0;
  return (
    <ol className="mt-3 flex items-center gap-2 text-xs">
      {steps.map((s, i) => (
        <li key={s} className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-semibold ${
              i <= active ? "bg-emerald-600 text-white" : "bg-stone-200 text-stone-500"
            }`}
          >
            {i + 1}
          </span>
          <span className={i === active ? "font-medium text-stone-800" : "text-stone-400"}>{s}</span>
          {i < steps.length - 1 && <span aria-hidden="true" className="mx-1 h-px w-6 bg-stone-300" />}
        </li>
      ))}
    </ol>
  );
}

function Typing() {
  return (
    <div className="flex justify-start" aria-label="Assistant is typing">
      <div className="flex items-center gap-1 rounded-2xl bg-stone-100 px-4 py-3">
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            className="h-1.5 w-1.5 animate-bounce rounded-full bg-stone-400 motion-reduce:animate-none"
            style={{ animationDelay: `${i * 0.15}s` }}
          />
        ))}
      </div>
    </div>
  );
}

function Bubble({ role, text }: { role: "agent" | "user" | "assistant"; text: string }) {
  const isUser = role === "user";
  return (
    <div className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
      <div
        className={`max-w-[80%] whitespace-pre-wrap break-words rounded-2xl px-4 py-2 text-sm ${
          isUser ? "bg-emerald-600 text-white" : "bg-stone-100 text-stone-800"
        }`}
      >
        {text}
      </div>
    </div>
  );
}
