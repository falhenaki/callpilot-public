import { useEffect, useRef, useState } from "react";
import { Volume2 } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { useAccount } from "../account/AccountContext";
import { useAuth } from "../auth/AuthContext";
import * as cognito from "../auth/cognito";
import { ApiError, api } from "../api";
import { savePendingTask, takeDraft } from "../draft";
import { isEuRegulatedNumber } from "../compliance";
import { LANGUAGES } from "../languages";
import { MIN_BILLABLE_MINUTES } from "../plans";
import { VOICES, DEFAULT_VOICE_ID } from "../voices";
import { callerForVoice } from "../callers";
import { Aurora, SignalBars } from "@/components/Aurora";
import { Button } from "@/components/ui/button";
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

const FOCUS = "focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-primary/25";
const INPUT =
  "w-full rounded-xl border border-border/80 bg-card/60 px-3 py-2 text-sm text-foreground backdrop-blur-sm outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-primary/60 focus-visible:ring-[3px] focus-visible:ring-primary/25";
const REG_INPUT = INPUT;

// User-selectable persona toggles. MIRRORS backend CALL_STYLE_TOGGLES, minus
// `disclose` — that one is auto-enabled for EU/EEA numbers and can't be turned
// off. These shape the agent's TONE only; the hard limits always hold.
const CALL_STYLES: { id: string; label: string; note: string }[] = [
  { id: "witty", label: "Witty", note: "Light humor and good-natured teasing" },
  { id: "flirty", label: "Flirty", note: "Charming and warm with playful banter — always tasteful" },
  { id: "persistent", label: "Persistent", note: "Treats a “no” as “not yet” and keeps finding new angles" },
  { id: "improvise", label: "Improvise", note: "May invent low-stakes details to keep things flowing" },
];

export default function NewTask() {
  const navigate = useNavigate();
  const { account, reload } = useAccount();
  const { status, signIn } = useAuth();
  // Scheduling & recurring calls are Pro-and-above; everyone else gets "Call now".
  const schedulingAllowed =
    !!account && (account.comped || account.tier === "pro" || account.tier === "scale");
  // Implicit registration, requested only when an anonymous visitor places the call.
  const [regName, setRegName] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regCode, setRegCode] = useState("");
  const [regStep, setRegStep] = useState<"form" | "code">("form");
  const [regBusy, setRegBusy] = useState(false);
  const [regError, setRegError] = useState<string | null>(null);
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
  const [voiceId, setVoiceId] = useState(DEFAULT_VOICE_ID);
  const [language, setLanguage] = useState("en");
  const [styleToggles, setStyleToggles] = useState<string[]>([]);
  const [context, setContext] = useState("");
  const [scheduleMode, setScheduleMode] = useState<"now" | "later" | "repeat">("now");
  const [budget, setBudget] = useState("");
  const budgetTouched = useRef(false);
  const [runAt, setRunAt] = useState("");
  const [cron, setCron] = useState("0 9 * * *");
  const [rememberPrevious, setRememberPrevious] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const lastSent = useRef<IntakeTurn[] | null>(null);
  const previewRef = useRef<HTMLAudioElement | null>(null);
  const [previewing, setPreviewing] = useState<string | null>(null);

  // Pick a voice and play its one-line greeting so the user hears it. Restarts
  // if the same card is tapped again; stops any clip already playing.
  const selectVoice = (id: string, preview: string) => {
    setVoiceId(id);
    let audio = previewRef.current;
    if (!audio) {
      audio = new Audio();
      audio.onended = () => setPreviewing(null);
      audio.onerror = () => setPreviewing(null);
      previewRef.current = audio;
    }
    audio.pause();
    audio.src = preview;
    audio.currentTime = 0;
    setPreviewing(id);
    void audio.play().catch(() => setPreviewing(null));
  };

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

  // Stop any voice preview when leaving the page.
  useEffect(() => () => previewRef.current?.pause(), []);

  // Grow the answer textarea to fit its content (and shrink back when cleared).
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [text, current]);

  // Default the per-task minute budget to comfortably cover one call per business
  // (until the user edits it). Each call bills at least the 2-minute minimum.
  useEffect(() => {
    if (!done || budgetTouched.current) return;
    const n = current?.task?.businesses.length ?? 1;
    setBudget(String(Math.max(MIN_BILLABLE_MINUTES, n * 5)));
  }, [done, current]);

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

  // Carry over a call the visitor described on the landing page (before signup):
  // seed the intake with it so they continue right where they left off.
  const draftSeeded = useRef(false);
  useEffect(() => {
    if (draftSeeded.current) return;
    draftSeeded.current = true;
    const d = takeDraft();
    if (d) {
      void send([
        { role: "assistant", content: FIRST_TURN.reply },
        { role: "user", content: d },
      ]);
    }
  }, []);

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
    setVoiceId(DEFAULT_VOICE_ID);
    setStyleToggles([]);
    previewRef.current?.pause();
    setPreviewing(null);
  };

  const toggle = (opt: string) =>
    setSelected((prev) => (prev.includes(opt) ? prev.filter((o) => o !== opt) : [...prev, opt]));

  const toggleStyle = (id: string) =>
    setStyleToggles((prev) => (prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id]));

  const confirm = async () => {
    if (!current?.task) return;
    setCreating(true);
    setError(null);
    setBillingBlock(null);
    const { description } = current.task;
    // Multi-number is plan-capped; trim to what the plan allows.
    const businesses = multiBlocked
      ? current.task.businesses.slice(0, maxBiz)
      : current.task.businesses;
    const ctx = context.trim() || undefined;
    // User-chosen persona toggles, plus the compliance mirror: EU/EEA
    // destinations require AI disclosure. The backend enforces `disclose`
    // regardless; we send it too so the UX matches what will happen.
    const euDisclose = businesses.some((b) => isEuRegulatedNumber(b.phoneNumber));
    const styleList = [...styleToggles, ...(euDisclose ? ["disclose"] : [])];
    const style = styleList.length ? styleList : undefined;
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    try {
      if (scheduleMode === "now") {
        const budgetMinutes = budget ? Number(budget) : undefined;
        try {
          const task = await api.createTask(
            description,
            businesses,
            voiceId || undefined,
            language,
            ctx,
            budgetMinutes,
            style,
          );
          await reload();
          navigate(`/tasks/${task.taskId}`);
        } catch (err) {
          // No card / plan yet → collect payment (Starter free trial), then
          // resume and place the call on return. Out-of-minutes on an existing
          // plan falls through to the upgrade prompt instead.
          if (err instanceof ApiError && err.status === 402 && !account?.hasSubscription) {
            savePendingTask({
              description,
              businesses,
              voiceId: voiceId || undefined,
              language,
              context: ctx,
              budgetMinutes,
              style,
            });
            const { url } = await api.checkout("starter");
            window.location.href = url;
            return;
          }
          throw err;
        }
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
          style,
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
          style,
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

  // Anonymous visitor places the call → create their account inline, then fire.
  const startRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegError(null);
    if (!regName.trim()) {
      setRegError("Please enter your name");
      return;
    }
    setRegBusy(true);
    try {
      await cognito.signUp(regEmail.trim(), regPassword, regName.trim());
      setRegStep("code");
    } catch (err) {
      setRegError(err instanceof Error ? err.message : "Could not create your account");
    } finally {
      setRegBusy(false);
    }
  };

  const verifyAndCall = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegError(null);
    setRegBusy(true);
    try {
      await cognito.confirmSignUp(regEmail.trim(), regCode.trim());
      await signIn(regEmail.trim(), regPassword);
      await confirm(); // now authenticated — place the call
    } catch (err) {
      setRegError(err instanceof Error ? err.message : "Could not verify the code");
    } finally {
      setRegBusy(false);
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
  // Numbers per task: Free/Starter 1, Pro 5, Scale 10. Over the cap, we trim.
  const maxBiz =
    account?.comped || account?.tier === "scale" ? 10 : account?.tier === "pro" ? 5 : 1;
  const multiBlocked = callCount > maxBiz;

  // Live Task Brief values.
  const voiceName = VOICES.find((v) => v.id === voiceId)?.label ?? "Default voice";
  const langName = LANGUAGES.find((l) => l.code === language)?.label ?? language;
  const whenLabel =
    scheduleMode === "now" ? "Call now" : scheduleMode === "later" ? "Scheduled" : "Recurring";
  const budgetCalls = budget
    ? Math.max(1, Math.floor(Number(budget) / MIN_BILLABLE_MINUTES))
    : callCount;

  return (
    <div className="mx-auto grid max-w-5xl gap-6 lg:grid-cols-[1fr_300px] lg:items-start">
      <div className="min-w-0">
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="telemetry text-primary">Call intake</p>
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight">New task</h1>
        </div>
        {history.length > 1 && (
          <button
            onClick={startOver}
            className={`rounded-lg text-xs font-medium text-muted-foreground transition-colors hover:text-foreground ${FOCUS}`}
          >
            ↺ Start over
          </button>
        )}
      </div>
      <Stepper done={done} />

      <div
        ref={scrollRef}
        aria-live="polite"
        className="relative isolate mt-4 max-h-[55vh] min-h-[38vh] space-y-3 overflow-y-auto overscroll-contain rounded-2xl border border-border/70 bg-card/50 p-4 backdrop-blur-sm"
      >
        <Aurora className="-z-10 opacity-50" intensity="subtle" />
        {history.map((turn, i) => (
          <Bubble key={i} role={turn.role} text={turn.content} />
        ))}
        {loading && <Typing />}
      </div>

      {error && (
        <div
          role="alert"
          className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive-foreground"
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
                    className={`rounded-full border px-3.5 py-1.5 text-sm transition-colors ${FOCUS} ${
                      selected.includes(opt)
                        ? "border-primary bg-primary/10 text-foreground"
                        : "border-border/70 bg-card/40 text-foreground hover:border-primary/40"
                    }`}
                  >
                    {selected.includes(opt) ? "✓ " : ""}
                    {opt}
                  </button>
                ) : (
                  <button
                    key={opt}
                    onClick={() => answer(opt)}
                    className={`rounded-full border border-border/70 bg-card/40 px-3.5 py-1.5 text-sm text-foreground transition-colors hover:border-primary/40 ${FOCUS}`}
                  >
                    {opt}
                  </button>
                ),
              )}
            </div>
          )}

          {current.allowMultiple && selected.length > 0 && (
            <Button onClick={() => answer(selected.join(", "))} size="sm">
              Continue with {selected.length} selected
            </Button>
          )}

          {current.allowFreeText && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                answer(text);
              }}
              className="flex items-end gap-2"
            >
              <textarea
                ref={inputRef}
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => {
                  // Enter sends; Shift+Enter inserts a newline for longer answers.
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    answer(text);
                  }
                }}
                rows={1}
                aria-label="Your answer"
                autoComplete="off"
                enterKeyHint="send"
                placeholder={current.options.length > 0 ? "Or type your own answer…" : "Type your answer…"}
                className={`max-h-48 flex-1 resize-none overflow-y-auto ${INPUT}`}
              />
              <Button type="submit" disabled={!text.trim()}>
                Send
              </Button>
            </form>
          )}
        </div>
      )}

      {/* Final confirmation */}
      {!loading && done && current?.task && (
        <div className="relative isolate mt-4 overflow-hidden rounded-2xl border border-primary/25 bg-card/40 p-5 backdrop-blur-sm">
          <Aurora className="-z-10" intensity="subtle" />
          <div className="flex items-center gap-2">
            <span className="size-1.5 rounded-full bg-primary animate-signal-pulse motion-reduce:animate-none" aria-hidden="true" />
            <h2 className="telemetry text-primary">Ready to go</h2>
          </div>
          <p className="mt-2 text-pretty text-sm text-foreground">{current.task.description}</p>

          <ul className="mt-3 space-y-1 text-sm">
            {current.task.businesses.map((b, i) => (
              <li key={i} className="flex items-center gap-2">
                <span className="min-w-0 truncate font-medium" translate="no">
                  {b.name}
                </span>
                <span className="tabular-nums text-muted-foreground" translate="no">
                  {b.phoneNumber}
                </span>
              </li>
            ))}
          </ul>

          {multiBlocked && (
            <div className="mt-3 rounded-xl border border-amber-400/30 bg-amber-400/10 p-3 text-xs text-amber-200">
              {maxBiz === 1 ? (
                <>
                  Calling several numbers with one prompt is a{" "}
                  <span className="font-semibold">Pro</span> feature. We’ll call{" "}
                  <span className="font-medium" translate="no">
                    {current.task.businesses[0]?.name}
                  </span>{" "}
                  now —{" "}
                  <Link to="/pricing" className="font-medium underline">
                    upgrade to Pro
                  </Link>{" "}
                  to call all {callCount} at once.
                </>
              ) : (
                <>
                  Your plan calls up to <span className="font-semibold">{maxBiz}</span> numbers per
                  task — we’ll call the first {maxBiz} of {callCount}.{" "}
                  <Link to="/pricing" className="font-medium underline">
                    Upgrade
                  </Link>{" "}
                  to call more.
                </>
              )}
            </div>
          )}

          <label className="mt-4 block text-sm font-medium text-foreground" htmlFor="language">
            Call language
          </label>
          <select
            id="language"
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
            className={`mt-1 ${INPUT}`}
          >
            {LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>
                {l.label}
              </option>
            ))}
          </select>

          <fieldset className="mt-4">
            <legend className="text-sm font-medium text-foreground">Assistant voice</legend>
            <p className="mt-1 text-xs text-muted-foreground">Pick a voice to hear a quick greeting.</p>
            <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
              {VOICES.map((v) => {
                const caller = callerForVoice(v.id || undefined);
                const selected = voiceId === v.id;
                const playing = previewing === v.id;
                return (
                  <button
                    key={v.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => selectVoice(v.id, v.preview)}
                    className={`flex items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors ${FOCUS} ${
                      selected
                        ? "border-primary bg-primary/10"
                        : "border-border/70 bg-card/40 hover:border-primary/40"
                    }`}
                  >
                    <img
                      src={caller.avatar}
                      alt=""
                      width={36}
                      height={36}
                      className={`size-9 shrink-0 rounded-lg border object-cover ${selected ? "border-primary/60" : "border-border/70"}`}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{v.label}</span>
                      <span className="block truncate text-xs text-muted-foreground">{v.note}</span>
                    </span>
                    {playing ? (
                      <SignalBars className="shrink-0 text-primary" />
                    ) : (
                      <Volume2 className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                    )}
                  </button>
                );
              })}
            </div>
          </fieldset>

          <fieldset className="mt-4">
            <legend className="text-sm font-medium text-foreground">
              Call style <span className="font-normal text-muted-foreground">(optional)</span>
            </legend>
            <p className="mt-1 text-xs text-muted-foreground">
              Shape the agent’s personality. These affect tone only — the safety limits always hold.
            </p>
            <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {CALL_STYLES.map((s) => {
                const on = styleToggles.includes(s.id);
                return (
                  <button
                    key={s.id}
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggleStyle(s.id)}
                    className={`rounded-xl border px-3 py-2.5 text-left transition-colors ${FOCUS} ${
                      on
                        ? "border-primary bg-primary/10"
                        : "border-border/70 bg-card/40 hover:border-primary/40"
                    }`}
                  >
                    <span className="block text-sm font-medium">{s.label}</span>
                    <span className="block text-xs text-muted-foreground">{s.note}</span>
                  </button>
                );
              })}
            </div>
          </fieldset>

          <label className="mt-4 block text-sm font-medium text-foreground" htmlFor="context">
            Anything the assistant should know? <span className="font-normal text-muted-foreground">(optional)</span>
          </label>
          <textarea
            id="context"
            value={context}
            onChange={(e) => setContext(e.target.value)}
            rows={2}
            placeholder="Account #, reference info, talking points the agent can use…"
            className={`mt-1 ${INPUT}`}
          />

          <fieldset className="mt-4">
            <legend className="text-sm font-medium text-foreground">When?</legend>
            <div className="mt-2 flex gap-2">
              {(["now", "later", "repeat"] as const).map((m) => {
                const locked = m !== "now" && !schedulingAllowed;
                return (
                  <button
                    key={m}
                    type="button"
                    aria-pressed={scheduleMode === m}
                    disabled={locked}
                    onClick={() => !locked && setScheduleMode(m)}
                    title={locked ? "Scheduling is a Pro feature" : undefined}
                    className={`flex flex-1 items-center justify-center gap-1 rounded-xl border px-3 py-2 text-sm transition-colors ${FOCUS} ${
                      locked
                        ? "cursor-not-allowed border-border/60 bg-secondary/40 text-muted-foreground"
                        : scheduleMode === m
                          ? "border-primary bg-primary/10 text-foreground"
                          : "border-border/70 bg-card/40 text-foreground hover:border-primary/40"
                    }`}
                  >
                    {m === "now" ? "Call now" : m === "later" ? "Schedule" : "Repeat"}
                    {locked && (
                      <span className="rounded bg-secondary px-1 text-[9px] font-semibold uppercase text-muted-foreground">
                        Pro
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
            {!schedulingAllowed && (
              <p className="mt-2 text-xs text-muted-foreground">
                Scheduling & recurring calls are a{" "}
                <span className="font-medium text-muted-foreground">Pro</span> feature —{" "}
                <Link to="/pricing" className="text-foreground hover:underline">
                  see plans
                </Link>
                .
              </p>
            )}

            {scheduleMode === "later" && (
              <input
                type="datetime-local"
                value={runAt}
                onChange={(e) => setRunAt(e.target.value)}
                className={`mt-3 ${INPUT}`}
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
                      className={`rounded-full border px-3 py-1 text-xs transition-colors ${FOCUS} ${
                        cron === p.cron
                          ? "border-primary bg-primary/10 text-foreground"
                          : "border-border/70 bg-card/40 text-muted-foreground hover:border-primary/40"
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
                  className={`font-mono ${INPUT}`}
                />
                <p className="text-xs text-muted-foreground">
                  Cron expression (min hour day month weekday), evaluated in your timezone.
                </p>
                <label className="flex items-center gap-2 text-sm text-foreground">
                  <input
                    type="checkbox"
                    checked={rememberPrevious}
                    onChange={(e) => setRememberPrevious(e.target.checked)}
                    className="rounded border-border/80 accent-primary"
                  />
                  Let the agent reference what happened on previous calls
                </label>
              </div>
            )}
          </fieldset>

          <div className="mt-4">
            <label className="block text-sm font-medium text-foreground" htmlFor="budget">
              Spend limit for this task{" "}
              <span className="font-normal text-muted-foreground">(minutes)</span>
            </label>
            <input
              id="budget"
              type="number"
              inputMode="numeric"
              min={MIN_BILLABLE_MINUTES}
              value={budget}
              onChange={(e) => {
                budgetTouched.current = true;
                setBudget(e.target.value);
              }}
              className={`mt-1 w-28 tabular-nums ${INPUT}`}
            />
            <p className="mt-1 text-xs text-muted-foreground">
              The agent stops once it’s spent this many minutes — up to ~{budgetCalls} call
              {budgetCalls === 1 ? "" : "s"}. Each call counts at least {MIN_BILLABLE_MINUTES} minutes.
            </p>
          </div>

          {scheduleMode === "now" && (
            <p className="mt-3 text-xs text-muted-foreground">
              This will place {callCount} call{callCount === 1 ? "" : "s"}, drawing from your monthly
              minutes. Calls automatically end when the task budget or your balance runs out.
            </p>
          )}

          {billingBlock && (
            <div className="mt-3 rounded-xl border border-amber-400/30 bg-amber-400/10 p-4" role="alert">
              <p className="text-sm font-medium text-amber-200">{billingBlock}</p>
              <Button asChild variant="outline" size="sm" className="mt-3">
                <Link to="/billing">Go to Billing →</Link>
              </Button>
            </div>
          )}

          {current?.task?.businesses?.some((b) => isEuRegulatedNumber(b.phoneNumber)) && (
            <p className="mt-3 flex items-start gap-1.5 rounded-xl border border-border/70 bg-secondary/40 px-3 py-2 text-xs text-muted-foreground">
              <span aria-hidden="true">🇪🇺</span>
              <span>
                EU/EEA number detected — the agent will disclose it’s an AI on the call, as required
                by the EU AI Act. This is enforced and can’t be turned off.
              </span>
            </p>
          )}

          {status === "signedIn" ? (
            <Button onClick={confirm} disabled={creating} size="lg" className="mt-4 w-full">
              {creating ? (
                <>
                  <span className="size-1.5 rounded-full bg-primary-foreground animate-signal-pulse motion-reduce:animate-none" aria-hidden="true" />
                  Working…
                </>
              ) : scheduleMode === "now" ? (
                "Confirm & make the calls"
              ) : scheduleMode === "later" ? (
                "Schedule the call"
              ) : (
                "Create recurring schedule"
              )}
            </Button>
          ) : (
            <div className="mt-4 rounded-xl border border-border/70 bg-secondary/40 p-4 backdrop-blur-sm">
              <p className="text-sm font-semibold text-foreground">Last step — confirm it’s you</p>
              <p className="mt-1 text-xs text-muted-foreground">
                We just need this to call on your behalf and send you the report. Your first 2 calls
                are free.
              </p>
              {regStep === "form" ? (
                <form onSubmit={startRegister} className="mt-3 space-y-2">
                  <input
                    type="text"
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    required
                    autoComplete="name"
                    placeholder="Your name"
                    aria-label="Your name"
                    className={REG_INPUT}
                  />
                  <input
                    type="email"
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    required
                    autoComplete="email"
                    placeholder="Email"
                    aria-label="Email"
                    className={REG_INPUT}
                  />
                  <input
                    type="password"
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    required
                    autoComplete="new-password"
                    placeholder="Create a password"
                    aria-label="Password"
                    className={REG_INPUT}
                  />
                  {regError && (
                    <p role="alert" className="text-sm text-destructive">
                      {regError}
                    </p>
                  )}
                  <Button type="submit" disabled={regBusy} className="w-full">
                    {regBusy ? "Creating…" : `Create account & place ${callCount === 1 ? "the call" : "the calls"}`}
                  </Button>
                  <p className="text-center text-[11px] text-muted-foreground">
                    8+ characters, with upper, lower, and a number.
                  </p>
                </form>
              ) : (
                <form onSubmit={verifyAndCall} className="mt-3 space-y-2">
                  <p className="text-xs text-muted-foreground">
                    Enter the code we emailed to <span className="font-medium">{regEmail}</span>.
                  </p>
                  <input
                    type="text"
                    value={regCode}
                    onChange={(e) => setRegCode(e.target.value)}
                    required
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    placeholder="Verification code"
                    aria-label="Verification code"
                    className={REG_INPUT}
                  />
                  {regError && (
                    <p role="alert" className="text-sm text-destructive">
                      {regError}
                    </p>
                  )}
                  <Button type="submit" disabled={regBusy} className="w-full">
                    {regBusy ? "Placing your call…" : "Verify & place the call"}
                  </Button>
                  <button
                    type="button"
                    onClick={() => cognito.resendCode(regEmail.trim()).catch(() => {})}
                    className="w-full text-[11px] text-muted-foreground hover:text-foreground"
                  >
                    Resend code
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
      )}
      </div>

      {/* Task Brief — the live "receipt" of the conversation */}
      <aside className="lg:sticky lg:top-8">
        <div className="relative isolate overflow-hidden rounded-2xl border border-border/70 bg-card/50 p-5 backdrop-blur-sm">
          <div className="flex items-center gap-2">
            <SignalBars className="text-primary [height:0.7rem]" />
            <p className="telemetry text-primary">Task brief</p>
          </div>
          <p className="mt-1.5 text-xs text-muted-foreground">Fills in as you answer.</p>

          <div className="mt-4 space-y-4 text-sm">
            <div>
              <p className="telemetry text-muted-foreground">Goal</p>
              <p className="mt-1 text-pretty">
                {done && current?.task ? (
                  current.task.description
                ) : (
                  <span className="text-muted-foreground">Filling in as you answer…</span>
                )}
              </p>
            </div>

            {done && current?.task && current.task.businesses.length > 0 && (
              <div className="border-t border-border/70 pt-3">
                <p className="telemetry text-muted-foreground">
                  Calling ({current.task.businesses.length})
                </p>
                <ul className="mt-1.5 space-y-1.5">
                  {current.task.businesses.map((b, i) => (
                    <li key={i} className="flex items-center justify-between gap-2">
                      <span className="min-w-0 truncate font-medium" translate="no">
                        {b.name}
                      </span>
                      <span className="shrink-0 text-xs text-muted-foreground tabular-nums" translate="no">
                        {b.phoneNumber}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {done && (
              <div className="border-t border-border/70 pt-3">
                <p className="telemetry text-muted-foreground">Voice · Language · When</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {[voiceName, langName, whenLabel, ...(budget ? [`${budget} min budget`] : [])].map(
                    (chip) => (
                      <span
                        key={chip}
                        className="rounded-full border border-border/70 bg-secondary/40 px-2 py-0.5 text-xs text-muted-foreground"
                      >
                        {chip}
                      </span>
                    ),
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </aside>
    </div>
  );
}

function Stepper({ done }: { done: boolean }) {
  const steps = ["Describe your task", "Review & confirm"];
  const active = done ? 1 : 0;
  return (
    <ol className="mt-4 flex items-center gap-2 text-xs">
      {steps.map((s, i) => (
        <li key={s} className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-semibold ${
              i <= active
                ? "bg-primary text-primary-foreground shadow-[var(--glow-signal)]"
                : "border border-border/70 bg-secondary/40 text-muted-foreground"
            }`}
          >
            {i + 1}
          </span>
          <span className={i === active ? "font-medium text-foreground" : "text-muted-foreground"}>{s}</span>
          {i < steps.length - 1 && (
            <span aria-hidden="true" className="mx-1 h-px w-6 bg-gradient-to-r from-primary/40 to-border" />
          )}
        </li>
      ))}
    </ol>
  );
}

function Typing() {
  return (
    <div className="flex justify-start" aria-label="Assistant is typing">
      <div className="flex items-center gap-1 rounded-2xl border border-border/70 bg-secondary/40 px-4 py-3 backdrop-blur-sm">
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            className="h-1.5 w-1.5 animate-bounce rounded-full bg-primary motion-reduce:animate-none"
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
        className={`max-w-[80%] whitespace-pre-wrap break-words rounded-2xl border px-4 py-2 text-sm backdrop-blur-sm ${
          isUser
            ? "border-primary/30 bg-primary/10 text-foreground"
            : "border-border/70 bg-secondary/40 text-foreground"
        }`}
      >
        {text}
      </div>
    </div>
  );
}
