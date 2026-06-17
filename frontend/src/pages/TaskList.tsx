import { useEffect, useState } from "react";
import { ArrowRight, PhoneCall } from "lucide-react";
import { Link } from "react-router-dom";
import { api } from "../api";
import StatusBadge from "../components/StatusBadge";
import type { Task, TaskStatus } from "../types";
import { Aurora, SignalBars } from "@/components/Aurora";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const ACTIVE: TaskStatus[] = ["planning", "ready", "calling", "generating_report"];
const LIVE: TaskStatus[] = ["planning", "calling", "generating_report"];
type Filter = "all" | "active" | "done";

export default function TaskList() {
  const [tasks, setTasks] = useState<Task[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>("all");

  useEffect(() => {
    api.listTasks().then(setTasks).catch((e: Error) => setError(e.message));
  }, []);

  if (error) return <p className="text-destructive">{error}</p>;
  if (!tasks) return <p className="text-muted-foreground">Loading…</p>;

  if (tasks.length === 0) {
    return (
      <div className="relative isolate overflow-hidden rounded-2xl border border-border/70 bg-card/50 p-12 text-center backdrop-blur-sm">
        <Aurora className="-z-10" intensity="subtle" />
        <span className="mx-auto flex size-12 items-center justify-center rounded-xl border border-primary/25 bg-primary/10 text-primary shadow-[var(--glow-soft)]">
          <PhoneCall className="size-5" aria-hidden="true" />
        </span>
        <h2 className="mt-4 text-lg font-semibold tracking-tight">Hand off your first call</h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
          Describe what you need — quotes, a booking, a price you want talked down — and the agent makes
          the calls for you.
        </p>
        <Button asChild className="mt-6">
          <Link to="/new">
            Create a task
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </Button>
      </div>
    );
  }

  const live = tasks.filter((t) => LIVE.includes(t.status));
  const filtered = tasks.filter((t) =>
    filter === "all" ? true : filter === "active" ? ACTIVE.includes(t.status) : !ACTIVE.includes(t.status),
  );
  const pinned = filter === "done" ? [] : live;
  const rows = filtered.filter((t) => !pinned.includes(t));

  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="telemetry text-primary">Mission deck</p>
          <h1 className="mt-1.5 text-2xl font-semibold tracking-tight">Tasks</h1>
        </div>
        <div className="flex gap-1.5">
          {(["all", "active", "done"] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={cn(
                "telemetry rounded-full border px-3 py-1.5 capitalize backdrop-blur-sm transition-colors",
                filter === f
                  ? "border-primary/40 bg-primary/15 text-primary shadow-[var(--glow-soft)]"
                  : "border-border/70 bg-card/50 text-muted-foreground hover:border-primary/30 hover:text-foreground",
              )}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-5 space-y-3">
        {pinned.map((task) => (
          <Link
            key={task.taskId}
            to={`/tasks/${task.taskId}`}
            className="group relative isolate block overflow-hidden rounded-2xl border border-primary/30 bg-card/50 p-4 shadow-[var(--glow-soft)] backdrop-blur-sm transition-colors hover:border-primary/50"
          >
            <Aurora className="-z-10" intensity="subtle" />
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <StatusBadge status={task.status} />
                <p className="mt-2 truncate font-medium tracking-tight">{task.title}</p>
              </div>
              <span className="flex shrink-0 items-center gap-1.5 text-sm font-medium text-primary">
                <SignalBars className="text-primary [height:0.7rem]" />
                Watch
                <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </span>
            </div>
          </Link>
        ))}

        {rows.map((task) => (
          <Link
            key={task.taskId}
            to={`/tasks/${task.taskId}`}
            className="block rounded-2xl border border-border/70 bg-card/50 p-4 backdrop-blur-sm transition-colors hover:border-primary/30"
          >
            <div className="flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="truncate font-medium tracking-tight">{task.title}</p>
                <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
                  {new Date(task.createdAt).toLocaleString()}
                </p>
              </div>
              <StatusBadge status={task.status} />
            </div>
          </Link>
        ))}

        {rows.length === 0 && pinned.length === 0 && (
          <p className="rounded-2xl border border-dashed border-border/70 bg-card/40 p-6 text-center text-sm text-muted-foreground backdrop-blur-sm">
            Nothing {filter === "done" ? "completed" : "active"} yet.
          </p>
        )}
      </div>
    </div>
  );
}
