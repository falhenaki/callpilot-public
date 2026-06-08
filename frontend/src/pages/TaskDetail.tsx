import { useCallback, useEffect, useState } from "react";
import ReactMarkdown from "react-markdown";
import { useParams } from "react-router-dom";
import { api } from "../api";
import StatusBadge from "../components/StatusBadge";
import type { Call, TaskBundle } from "../types";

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

  // Poll while the task is in an active state.
  useEffect(() => {
    if (!bundle || !ACTIVE_STATUSES.includes(bundle.task.status)) return;
    const id = setInterval(refresh, POLL_MS);
    return () => clearInterval(id);
  }, [bundle, refresh]);

  if (error && !bundle) return <p className="text-red-600">{error}</p>;
  if (!bundle) return <p className="text-stone-500">Loading…</p>;

  const { task, calls, report } = bundle;

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold">{task.title}</h1>
          <p className="mt-1 text-sm text-stone-500">{task.description}</p>
        </div>
        <StatusBadge status={task.status} />
      </div>

      {(task.status === "planning" || task.status === "calling") && (
        <Notice
          icon="📞"
          text="On it — placing your calls. This runs in the background, so you can leave this page; your report will be here when the calls wrap up."
        />
      )}
      {task.status === "failed" && task.error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{task.error}</div>
      )}

      {task.plan && (
        <section className="rounded-xl border border-stone-200 bg-white p-5">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-stone-500">Call plan</h2>
          <p className="mt-2 text-sm">{task.plan.objective}</p>
          <ul className="mt-3 list-inside list-disc space-y-1 text-sm text-stone-600">
            {task.plan.questions.map((q) => (
              <li key={q}>{q}</li>
            ))}
          </ul>
        </section>
      )}

      <section className="space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-stone-500">
          Calls ({calls.length})
        </h2>
        {calls.map((call) => (
          <CallCard key={call.callId} call={call} />
        ))}
      </section>

      {task.status === "generating_report" && (
        <Notice icon="📝" text="All calls finished. Claude is comparing the results and writing your report…" />
      )}

      {report && (
        <section className="rounded-xl border border-emerald-200 bg-white p-5">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-emerald-700">Report</h2>

          {report.comparison.length > 0 && (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-stone-200 text-xs uppercase tracking-wide text-stone-500">
                    <th className="py-2 pr-4">Who</th>
                    <th className="py-2 pr-4">Price</th>
                    <th className="py-2 pr-4">Availability</th>
                    <th className="py-2">Notes</th>
                  </tr>
                </thead>
                <tbody>
                  {report.comparison.map((row) => (
                    <tr key={row.businessName} className="border-b border-stone-100 align-top">
                      <td className="py-2 pr-4 font-medium">{row.businessName}</td>
                      <td className="py-2 pr-4">{row.price}</td>
                      <td className="py-2 pr-4">{row.availability}</td>
                      <td className="py-2 text-stone-600">{row.notes}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="prose prose-sm prose-stone mt-4 max-w-none">
            <ReactMarkdown>{report.markdown}</ReactMarkdown>
          </div>

          {report.recommendation.trim() && (
            <div className="mt-4 rounded-lg bg-emerald-50 p-4 text-sm text-emerald-900">
              <span className="font-semibold">Recommendation: </span>
              {report.recommendation}
            </div>
          )}
        </section>
      )}
    </div>
  );
}

function Notice({ icon, text }: { icon: string; text: string }) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
      <span className="text-xl">{icon}</span>
      <p>{text}</p>
    </div>
  );
}

function CallCard({ call }: { call: Call }) {
  const [showTranscript, setShowTranscript] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [loadingAudio, setLoadingAudio] = useState(false);
  const [audioErr, setAudioErr] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);

  const cancelCall = async () => {
    setCancelling(true);
    try {
      await api.cancelCall(call.taskId, call.callId);
      // The task page is polling; it'll re-render this call as ended shortly.
    } catch {
      setCancelling(false);
    }
  };

  const loadAudio = async () => {
    setLoadingAudio(true);
    setAudioErr(null);
    try {
      setAudioUrl(await api.callAudioUrl(call.taskId, call.callId));
    } catch (e) {
      setAudioErr(e instanceof Error ? e.message : "Couldn't load the recording");
    } finally {
      setLoadingAudio(false);
    }
  };

  const hasTranscript = !!call.transcript && call.transcript.length > 0;
  const hasRecording = !!call.conversationId && call.status === "completed";
  const isLive = call.status === "calling" && hasTranscript;

  return (
    <div className="rounded-xl border border-stone-200 bg-white p-4">
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="font-medium">{call.businessName}</p>
          <p className="text-xs text-stone-500">
            {call.phoneNumber}
            {call.durationSecs != null && ` · ${Math.round(call.durationSecs)}s`}
          </p>
        </div>
        <StatusBadge status={call.status} />
      </div>

      {call.error && <p className="mt-2 text-xs text-red-600">{call.error}</p>}
      {call.summary && <p className="mt-3 text-sm text-stone-600">{call.summary}</p>}

      {(hasRecording || hasTranscript) && (
        <div className="mt-3 flex flex-wrap items-center gap-4">
          {hasRecording &&
            (audioUrl ? null : (
              <button
                onClick={loadAudio}
                disabled={loadingAudio}
                className="text-xs font-medium text-emerald-700 hover:text-emerald-800 disabled:opacity-50"
              >
                {loadingAudio ? "Loading…" : "▶ Listen to the call"}
              </button>
            ))}
          {hasTranscript && !isLive && (
            <button
              onClick={() => setShowTranscript((v) => !v)}
              className="text-xs font-medium text-emerald-700 hover:text-emerald-800"
            >
              {showTranscript ? "Hide transcript" : "Show transcript"}
            </button>
          )}
        </div>
      )}

      {audioErr && <p className="mt-2 text-xs text-red-600">{audioErr}</p>}
      {audioUrl && (
        // eslint-disable-next-line jsx-a11y/media-has-caption
        <audio src={audioUrl} controls autoPlay className="mt-2 w-full" />
      )}

      {call.status === "calling" && (
        <div className="mt-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-violet-700">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-violet-600 motion-reduce:animate-none" />
            {isLive
              ? "Live transcript"
              : "On the call — transcript & recording appear moments after it ends."}
          </div>
          <button
            onClick={cancelCall}
            disabled={cancelling}
            className="shrink-0 rounded-lg border border-stone-300 px-3 py-1 text-xs font-medium text-stone-600 hover:border-red-400 hover:text-red-600 disabled:opacity-50"
          >
            {cancelling ? "Hanging up…" : "✕ Cancel call"}
          </button>
        </div>
      )}

      {(isLive || (hasTranscript && showTranscript)) && (
        <div className="mt-2 max-h-72 space-y-2 overflow-y-auto rounded-lg bg-stone-50 p-3">
          {call.transcript?.map((turn, i) => (
            <p key={i} className="text-xs leading-relaxed">
              <span
                className={
                  turn.role === "agent" ? "font-semibold text-emerald-700" : "font-semibold text-stone-700"
                }
              >
                {turn.role === "agent" ? "Agent" : call.businessName}:
              </span>{" "}
              {turn.message}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}
