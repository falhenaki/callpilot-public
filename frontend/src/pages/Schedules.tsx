import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import type { Schedule } from "../types";

export default function Schedules() {
  const [schedules, setSchedules] = useState<Schedule[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = () => api.listSchedules().then(setSchedules).catch((e: Error) => setError(e.message));
  useEffect(() => {
    load();
  }, []);

  const cancel = async (id: string) => {
    setSchedules((prev) => prev?.filter((s) => s.scheduleId !== id) ?? null);
    try {
      await api.deleteSchedule(id);
    } catch {
      load(); // restore on failure
    }
  };

  if (error) return <p className="text-red-600">{error}</p>;
  if (!schedules) return <p className="text-muted-foreground">Loading…</p>;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Scheduled calls</h1>
        <Link
          to="/new"
          className="rounded-lg bg-foreground px-4 py-2 text-sm font-medium text-background hover:bg-foreground/90"
        >
          New task
        </Link>
      </div>

      {schedules.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-input bg-card p-12 text-center">
          <p className="text-3xl">🗓️</p>
          <p className="mt-3 text-sm text-muted-foreground">
            No scheduled calls. When creating a task, choose <span className="font-medium">Schedule</span> or{" "}
            <span className="font-medium">Repeat</span> to set one up.
          </p>
        </div>
      ) : (
        schedules.map((s) => (
          <div key={s.scheduleId} className="rounded-xl border border-border bg-card p-4">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="truncate font-medium">{s.title}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {s.recurrence === "cron" ? (
                    <>
                      Repeats · <span className="font-mono">{s.cron}</span>
                      {s.rememberPrevious && " · remembers previous calls"}
                    </>
                  ) : (
                    "One-time"
                  )}
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Next: {new Date(s.nextRunAt).toLocaleString()}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {s.businesses.length} recipient{s.businesses.length === 1 ? "" : "s"}
                </p>
              </div>
              <button
                onClick={() => cancel(s.scheduleId)}
                className="shrink-0 rounded-lg border border-input px-3 py-1.5 text-xs font-medium text-muted-foreground hover:border-red-400 hover:text-red-600"
              >
                Cancel
              </button>
            </div>
          </div>
        ))
      )}
    </div>
  );
}
