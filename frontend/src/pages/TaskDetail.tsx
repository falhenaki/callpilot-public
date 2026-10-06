import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, ChevronRight, Phone, Sparkles } from "lucide-react";
import ReactMarkdown from "react-markdown";
import { Link, useParams } from "react-router-dom";
import { api } from "../api";
import StatusBadge from "../components/StatusBadge";
import { actionFailed, actionOutcome, describeCall } from "../transcript";
import type { Call, ComparisonRow, TaskBundle } from "../types";
import { Aurora, SignalBars } from "@/components/Aurora";
import { useI18n } from "@/i18n";
import type { StringKey } from "@/i18n";
import { cn } from "@/lib/utils";

const ACTIVE_STATUSES = ["planning", "calling", "generating_report"];
const POLL_MS = 4000;

export default function TaskDetail() {
  const { taskId } = useParams<{ taskId: string }>();
  const { t } = useI18n();
  const [bundle, setBundle] = useState<TaskBundle | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(() => {
    if (!taskId) return;
    api.getTask(taskId).then(setBundle).catch((e: Error) => setError(e.message));
  }, [taskId]);

  useEffect(refresh, [refresh]);
  useEffect(() => {
    if (!bundle || !ACTIVE_STATUSES.includes(bundle.task.status)) return;
    const id = setInterval(refresh, POLL_MS);
    return () => clearInterval(id);
  }, [bundle, refresh]);

  if (error && !bundle) return <p className="text-destructive">{error}</p>;
  if (!bundle) return <p className="text-muted-foreground">{t("app.loading")}</p>;

  const { task, calls, report } = bundle;
  const callByName = (name: string) => calls.find((c) => c.businessName === name);
  // Derived (presentational): the comparison row the recommendation points at, so
  // we can highlight it as "Best". Falls back to none when no name is mentioned.
  const rec = report?.recommendation?.toLowerCase() ?? "";
  const isBest = (name: string) => !!name && rec.includes(name.toLowerCase());

  return (
    <div className="space-y-6">
      <Link
        to="/"
        className="inline-flex items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="size-4 flip-rtl" aria-hidden="true" /> {t("taskDetail.back")}
      </Link>

      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="telemetry text-primary">{t("taskDetail.kicker")}</p>
          <h1 className="mt-1.5 text-2xl font-semibold tracking-tight">{task.title}</h1>
          <p className="mt-1 text-pretty text-sm text-muted-foreground">{task.description}</p>
        </div>
        <StatusBadge status={task.status} />
      </div>

      {(task.status === "planning" || task.status === "calling") && (
        <Notice text="taskDetail.placing" />
      )}
      {task.status === "failed" && task.error && (
        <div className="rounded-2xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive backdrop-blur-sm">
          {task.error}
        </div>
      )}

      {report ? (
        <>
          {report.recommendation.trim() && (
            <section className="relative isolate overflow-hidden rounded-2xl border border-primary/30 bg-primary/[0.07] p-6 text-foreground shadow-[var(--glow-soft)] backdrop-blur-sm">
              <Aurora className="-z-10" intensity="subtle" />
              <p className="telemetry flex items-center gap-1.5 text-primary">
                <Sparkles className="size-3.5" aria-hidden="true" /> {t("taskDetail.recommendation")}
              </p>
              <p className="mt-3 text-pretty text-lg font-semibold leading-snug tracking-tight">
                {report.recommendation}
              </p>
            </section>
          )}

          {report.comparison.length > 0 && (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {report.comparison.map((row) => (
                <ComparisonCard
                  key={row.businessName}
                  row={row}
                  call={callByName(row.businessName)}
                  best={isBest(row.businessName)}
                />
              ))}
            </div>
          )}

          <details className="group rounded-2xl border border-border/70 bg-card/50 backdrop-blur-sm">
            <summary className="flex cursor-pointer list-none items-center justify-between p-4 text-sm font-medium">
              <span className="telemetry text-muted-foreground">{t("taskDetail.fullReport")}</span>
              <ChevronRight className="size-4 flip-rtl text-muted-foreground transition-transform group-open:rotate-90" aria-hidden="true" />
            </summary>
            <div className="prose prose-sm prose-invert max-w-none border-t border-border/70 px-4 pb-4 pt-3">
              <ReactMarkdown>{report.markdown}</ReactMarkdown>
            </div>
          </details>

          {task.plan && (
            <details className="group rounded-2xl border border-border/70 bg-card/50 backdrop-blur-sm">
              <summary className="flex cursor-pointer list-none items-center justify-between p-4 text-sm font-medium">
                <span className="telemetry text-muted-foreground">{t("taskDetail.planAndQuestions")}</span>
                <ChevronRight className="size-4 flip-rtl text-muted-foreground transition-transform group-open:rotate-90" aria-hidden="true" />
              </summary>
              <div className="border-t border-border/70 px-4 pb-4 pt-3 text-sm">
                <p>{task.plan.objective}</p>
                <ul className="mt-3 list-inside list-disc space-y-1 text-muted-foreground">
                  {task.plan.questions.map((q) => (
                    <li key={q}>{q}</li>
                  ))}
                </ul>
              </div>
            </details>
          )}
        </>
      ) : (
        <>
          {task.plan && (
            <section className="rounded-2xl border border-border/70 bg-card/50 p-5 backdrop-blur-sm">
              <h2 className="telemetry text-primary">{t("taskDetail.plan")}</h2>
              <p className="mt-2 text-sm">{task.plan.objective}</p>
              <ul className="mt-3 list-inside list-disc space-y-1 text-sm text-muted-foreground">
                {task.plan.questions.map((q) => (
                  <li key={q}>{q}</li>
                ))}
              </ul>
            </section>
          )}

          <section className="space-y-3">
            <h2 className="telemetry text-primary">{t("taskDetail.calls", { count: calls.length })}</h2>
            {calls.map((call) => (
              <CallCard key={call.callId} call={call} />
            ))}
          </section>

          {task.status === "generating_report" && (
            <Notice text="taskDetail.writing" />
          )}
        </>
      )}
    </div>
  );
}

function Notice({ text }: { text: StringKey }) {
  const { t } = useI18n();
  return (
    <div className="relative isolate flex items-center gap-3 overflow-hidden rounded-2xl border border-primary/30 bg-primary/[0.07] p-4 text-sm backdrop-blur-sm">
      <span className="flex size-7 shrink-0 items-center justify-center rounded-lg border border-primary/30 bg-primary/15 text-primary shadow-[var(--glow-soft)]">
        <Phone className="size-3.5" aria-hidden="true" />
      </span>
      <p className="text-foreground/80">{t(text)}</p>
      <SignalBars className="ms-auto shrink-0 text-primary [height:0.8rem]" />
    </div>
  );
}

function ComparisonCard({ row, call, best }: { row: ComparisonRow; call?: Call; best?: boolean }) {
  const { t } = useI18n();
  return (
    <div
      className={cn(
        "relative flex flex-col rounded-2xl border p-4 backdrop-blur-sm transition-colors",
        best
          ? "border-primary bg-primary/[0.06] shadow-[var(--glow-soft)]"
          : "border-border/70 bg-card/50",
      )}
    >
      {best && (
        <span className="telemetry absolute -top-2.5 start-4 inline-flex items-center gap-1 rounded-full border border-primary/40 bg-background px-2 py-0.5 text-primary shadow-[var(--glow-signal)]">
          <Sparkles className="size-3" aria-hidden="true" /> {t("taskDetail.best")}
        </span>
      )}
      <div className="flex items-start justify-between gap-2">
        <p className="font-medium tracking-tight" translate="no">
          {row.businessName}
        </p>
        {call && <StatusBadge status={call.status} />}
      </div>
      <p className={cn("mt-2 text-lg font-semibold tabular-nums", best && "text-primary")}>{row.price}</p>
      <p className="text-sm text-muted-foreground">{row.availability}</p>
      {row.notes && <p className="mt-2 text-sm text-muted-foreground">{row.notes}</p>}
      {call && (
        <div className="mt-3 border-t border-border/70 pt-3">
          <CallMedia call={call} />
        </div>
      )}
    </div>
  );
}

/** Shared listen + transcript controls for a completed call. */
function CallMedia({ call }: { call: Call }) {
  const { t } = useI18n();
  const [showTranscript, setShowTranscript] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [loadingAudio, setLoadingAudio] = useState(false);
  const [audioErr, setAudioErr] = useState<string | null>(null);

  const loadAudio = async () => {
    setLoadingAudio(true);
    setAudioErr(null);
    try {
      setAudioUrl(await api.callAudioUrl(call.taskId, call.callId));
    } catch (e) {
      setAudioErr(e instanceof Error ? e.message : t("taskDetail.audioError"));
    } finally {
      setLoadingAudio(false);
    }
  };

  const hasTranscript = !!call.transcript && call.transcript.length > 0;
  const hasRecording = !!call.conversationId && call.status === "completed";

  if (!hasTranscript && !hasRecording) {
    return <p className="text-xs text-muted-foreground">{call.error ?? t("taskDetail.noRecording")}</p>;
  }

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        {hasRecording && !audioUrl && (
          <button
            onClick={loadAudio}
            disabled={loadingAudio}
            className="text-xs font-medium text-primary underline-offset-2 hover:underline disabled:opacity-50"
          >
            {loadingAudio ? t("taskDetail.loadingAudio") : t("taskDetail.listen")}
          </button>
        )}
        {hasTranscript && (
          <button
            onClick={() => setShowTranscript((v) => !v)}
            className="text-xs font-medium text-foreground underline-offset-2 hover:text-primary hover:underline"
          >
            {showTranscript ? t("taskDetail.hideTranscript") : t("taskDetail.transcript")}
          </button>
        )}
      </div>
      {audioErr && <p className="mt-2 text-xs text-destructive">{audioErr}</p>}
      {audioUrl && (
        // eslint-disable-next-line jsx-a11y/media-has-caption
        <audio src={audioUrl} controls autoPlay className="mt-2 w-full" />
      )}
      {showTranscript && hasTranscript && <Transcript call={call} />}
    </div>
  );
}

function Transcript({ call }: { call: Call }) {
  const { t } = useI18n();
  return (
    <div className="mt-2 max-h-72 space-y-2 overflow-y-auto rounded-xl border border-border/70 bg-secondary/40 p-3">
      {call.transcript?.map((turn, i) => (
        <div key={i} className="space-y-1">
          {turn.message && (
            <p className="text-xs leading-relaxed">
              <span className={cn("font-semibold", turn.role === "agent" && "text-primary")}>
                {turn.role === "agent" ? t("taskDetail.agent") : call.businessName}:
              </span>{" "}
              {turn.message}
            </p>
          )}
          {/* Actions the agent took (keypad presses, hanging up) — these turns
              carry no speech, so without them the transcript looks like nothing
              happened. */}
          {turn.actions?.map((action, j) => (
            <p
              key={j}
              className={cn(
                "text-xs italic leading-relaxed",
                actionFailed(action) ? "text-destructive" : "text-muted-foreground",
              )}
            >
              ⌨ {describeCall(action)} — {actionOutcome(action)}
            </p>
          ))}
        </div>
      ))}
    </div>
  );
}

/** Live/in-progress call card (shown before the report exists). */
function CallCard({ call }: { call: Call }) {
  const { t } = useI18n();
  const [cancelling, setCancelling] = useState(false);
  const [cancelNote, setCancelNote] = useState<string | null>(null);
  const cancelCall = async () => {
    setCancelling(true);
    setCancelNote(null);
    try {
      const res = await api.cancelCall(call.taskId, call.callId);
      // A SIP-trunk call has no hangup API: it is still running, so say so
      // instead of leaving the button in a "Hanging up…" state forever. The
      // backend's `message` is English-only, so the reason is translated here.
      if (res.hangupUnsupported) {
        setCancelNote(t("taskDetail.cancelUnsupported"));
        setCancelling(false);
      } else if (res.message) {
        // The call was being dialled as we asked: nothing was cancelled, and the
        // next poll shows it on the line with its own cancel button.
        setCancelling(false);
      }
    } catch {
      setCancelling(false);
    }
  };

  const isLive = call.status === "calling" && !!call.transcript && call.transcript.length > 0;
  const onCall = call.status === "calling";

  return (
    <div
      className={cn(
        "rounded-2xl border p-4 backdrop-blur-sm transition-colors",
        onCall
          ? "border-primary/30 bg-card/50 shadow-[var(--glow-soft)]"
          : "border-border/70 bg-card/50",
      )}
    >
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="font-medium" translate="no">
            {call.businessName}
          </p>
          <p className="text-xs text-muted-foreground tabular-nums">
            <span className="ltr-content">{call.phoneNumber}</span>
            {call.durationSecs != null && ` · ${t("taskDetail.seconds", { count: Math.round(call.durationSecs) })}`}
          </p>
        </div>
        <StatusBadge status={call.status} />
      </div>

      {call.error && <p className="mt-2 text-xs text-destructive">{call.error}</p>}
      {call.summary && <p className="mt-3 text-sm text-muted-foreground">{call.summary}</p>}

      {(call.status === "completed" || isLive) && (
        <div className="mt-3 border-t border-border/70 pt-3">
          {isLive ? <Transcript call={call} /> : <CallMedia call={call} />}
        </div>
      )}

      {call.status === "calling" && (
        <div className="mt-3 flex items-center justify-between gap-3">
          <span className="flex items-center gap-2 text-xs text-primary">
            <span className="size-1.5 rounded-full bg-primary shadow-[var(--glow-signal)] animate-signal-pulse motion-reduce:animate-none" />
            {isLive ? t("taskDetail.liveTranscript") : t("taskDetail.onTheCall")}
          </span>
          <button
            onClick={cancelCall}
            disabled={cancelling}
            className={cn(
              "shrink-0 rounded-lg border border-border/70 bg-card/50 px-3 py-1 text-xs font-medium transition-colors",
              "hover:border-destructive/40 hover:text-destructive disabled:opacity-50",
            )}
          >
            {cancelling ? t("taskDetail.hangingUp") : t("taskDetail.cancelCall")}
          </button>
        </div>
      )}

      {call.status === "queued" && (
        <div className="mt-3 flex items-center justify-between gap-3">
          <span className="text-xs text-muted-foreground">{t("taskDetail.queued")}</span>
          <button
            onClick={cancelCall}
            disabled={cancelling}
            className={cn(
              "shrink-0 rounded-lg border border-border/70 bg-card/50 px-3 py-1 text-xs font-medium transition-colors",
              "hover:border-destructive/40 hover:text-destructive disabled:opacity-50",
            )}
          >
            {t("taskDetail.removeFromQueue")}
          </button>
        </div>
      )}

      {cancelNote && <p className="mt-2 text-xs text-muted-foreground">{cancelNote}</p>}
    </div>
  );
}
