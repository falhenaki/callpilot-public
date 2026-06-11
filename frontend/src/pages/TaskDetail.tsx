import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, ChevronRight, Phone, Sparkles } from "lucide-react";
import ReactMarkdown from "react-markdown";
import { Link, useParams } from "react-router-dom";
import { api } from "../api";
import StatusBadge from "../components/StatusBadge";
import type { Call, ComparisonRow, TaskBundle } from "../types";
import { cn } from "@/lib/utils";

const ACTIVE_STATUSES = ["planning", "calling", "generating_report"];
const POLL_MS = 4000;

export default function TaskDetail() {
  const { taskId } = useParams<{ taskId: string }>();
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
  if (!bundle) return <p className="text-muted-foreground">Loading…</p>;

  const { task, calls, report } = bundle;
  const callByName = (name: string) => calls.find((c) => c.businessName === name);

  return (
    <div className="space-y-6">
      <Link
        to="/"
        className="inline-flex items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" /> Tasks
      </Link>

      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{task.title}</h1>
          <p className="mt-1 text-pretty text-sm text-muted-foreground">{task.description}</p>
        </div>
        <StatusBadge status={task.status} />
      </div>

      {(task.status === "planning" || task.status === "calling") && (
        <Notice text="On it — placing your calls. This runs in the background; your report lands here when the calls wrap up." />
      )}
      {task.status === "failed" && task.error && (
        <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
          {task.error}
        </div>
      )}

      {report ? (
        <>
          {report.recommendation.trim() && (
            <section className="rounded-2xl border border-foreground/20 bg-foreground/[0.04] p-6">
              <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                <Sparkles className="size-3.5" aria-hidden="true" /> Recommendation
              </p>
              <p className="mt-2 text-pretty text-lg font-semibold leading-snug tracking-tight">
                {report.recommendation}
              </p>
            </section>
          )}

          {report.comparison.length > 0 && (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {report.comparison.map((row) => (
                <ComparisonCard key={row.businessName} row={row} call={callByName(row.businessName)} />
              ))}
            </div>
          )}

          <details className="group rounded-xl border border-border bg-card">
            <summary className="flex cursor-pointer list-none items-center justify-between p-4 text-sm font-medium">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Full report
              </span>
              <ChevronRight className="size-4 text-muted-foreground transition-transform group-open:rotate-90" aria-hidden="true" />
            </summary>
            <div className="prose prose-sm prose-stone max-w-none border-t border-border px-4 pb-4 pt-3 dark:prose-invert">
              <ReactMarkdown>{report.markdown}</ReactMarkdown>
            </div>
          </details>

          {task.plan && (
            <details className="group rounded-xl border border-border bg-card">
              <summary className="flex cursor-pointer list-none items-center justify-between p-4 text-sm font-medium">
                <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Call plan & questions
                </span>
                <ChevronRight className="size-4 text-muted-foreground transition-transform group-open:rotate-90" aria-hidden="true" />
              </summary>
              <div className="border-t border-border px-4 pb-4 pt-3 text-sm">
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
            <section className="rounded-xl border border-border bg-card p-5">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Call plan</h2>
              <p className="mt-2 text-sm">{task.plan.objective}</p>
              <ul className="mt-3 list-inside list-disc space-y-1 text-sm text-muted-foreground">
                {task.plan.questions.map((q) => (
                  <li key={q}>{q}</li>
                ))}
              </ul>
            </section>
          )}

          <section className="space-y-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Calls ({calls.length})
            </h2>
            {calls.map((call) => (
              <CallCard key={call.callId} call={call} />
            ))}
          </section>

          {task.status === "generating_report" && (
            <Notice text="All calls finished. Comparing the results and writing your report…" />
          )}
        </>
      )}
    </div>
  );
}

function Notice({ text }: { text: string }) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-border bg-secondary/50 p-4 text-sm">
      <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-foreground text-background">
        <Phone className="size-3.5" aria-hidden="true" />
      </span>
      <p className="text-muted-foreground">{text}</p>
    </div>
  );
}

function ComparisonCard({ row, call }: { row: ComparisonRow; call?: Call }) {
  return (
    <div className="flex flex-col rounded-xl border border-border bg-card p-4 shadow-xs">
      <div className="flex items-start justify-between gap-2">
        <p className="font-medium tracking-tight" translate="no">
          {row.businessName}
        </p>
        {call && <StatusBadge status={call.status} />}
      </div>
      <p className="mt-2 text-lg font-semibold tabular-nums">{row.price}</p>
      <p className="text-sm text-muted-foreground">{row.availability}</p>
      {row.notes && <p className="mt-2 text-sm text-muted-foreground">{row.notes}</p>}
      {call && (
        <div className="mt-3 border-t border-border pt-3">
          <CallMedia call={call} />
        </div>
      )}
    </div>
  );
}

/** Shared listen + transcript controls for a completed call. */
function CallMedia({ call }: { call: Call }) {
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
      setAudioErr(e instanceof Error ? e.message : "Couldn’t load the recording");
    } finally {
      setLoadingAudio(false);
    }
  };

  const hasTranscript = !!call.transcript && call.transcript.length > 0;
  const hasRecording = !!call.conversationId && call.status === "completed";

  if (!hasTranscript && !hasRecording) {
    return <p className="text-xs text-muted-foreground">{call.error ?? "No recording"}</p>;
  }

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        {hasRecording && !audioUrl && (
          <button
            onClick={loadAudio}
            disabled={loadingAudio}
            className="text-xs font-medium text-foreground underline-offset-2 hover:underline disabled:opacity-50"
          >
            {loadingAudio ? "Loading…" : "▶ Listen"}
          </button>
        )}
        {hasTranscript && (
          <button
            onClick={() => setShowTranscript((v) => !v)}
            className="text-xs font-medium text-foreground underline-offset-2 hover:underline"
          >
            {showTranscript ? "Hide transcript" : "Transcript"}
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
  return (
    <div className="mt-2 max-h-72 space-y-2 overflow-y-auto rounded-lg bg-secondary/50 p-3">
      {call.transcript?.map((turn, i) => (
        <p key={i} className="text-xs leading-relaxed">
          <span className="font-semibold">{turn.role === "agent" ? "Agent" : call.businessName}:</span>{" "}
          {turn.message}
        </p>
      ))}
    </div>
  );
}

/** Live/in-progress call card (shown before the report exists). */
function CallCard({ call }: { call: Call }) {
  const [cancelling, setCancelling] = useState(false);
  const cancelCall = async () => {
    setCancelling(true);
    try {
      await api.cancelCall(call.taskId, call.callId);
    } catch {
      setCancelling(false);
    }
  };

  const isLive = call.status === "calling" && !!call.transcript && call.transcript.length > 0;

  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="font-medium" translate="no">
            {call.businessName}
          </p>
          <p className="text-xs text-muted-foreground tabular-nums">
            {call.phoneNumber}
            {call.durationSecs != null && ` · ${Math.round(call.durationSecs)}s`}
          </p>
        </div>
        <StatusBadge status={call.status} />
      </div>

      {call.error && <p className="mt-2 text-xs text-destructive">{call.error}</p>}
      {call.summary && <p className="mt-3 text-sm text-muted-foreground">{call.summary}</p>}

      {(call.status === "completed" || isLive) && (
        <div className="mt-3 border-t border-border pt-3">
          {isLive ? <Transcript call={call} /> : <CallMedia call={call} />}
        </div>
      )}

      {call.status === "calling" && (
        <div className="mt-3 flex items-center justify-between gap-3">
          <span className="flex items-center gap-2 text-xs text-muted-foreground">
            <span className="size-1.5 animate-pulse rounded-full bg-foreground motion-reduce:animate-none" />
            {isLive ? "Live transcript" : "On the call — transcript appears moments after it ends."}
          </span>
          <button
            onClick={cancelCall}
            disabled={cancelling}
            className={cn(
              "shrink-0 rounded-lg border border-border px-3 py-1 text-xs font-medium transition-colors",
              "hover:border-destructive/40 hover:text-destructive disabled:opacity-50",
            )}
          >
            {cancelling ? "Hanging up…" : "Cancel call"}
          </button>
        </div>
      )}
    </div>
  );
}
