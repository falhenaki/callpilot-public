import { useEffect, useState } from "react";
import { ArrowRight, PhoneCall } from "lucide-react";
import { Link } from "react-router-dom";
import { api } from "../api";
import StatusBadge from "../components/StatusBadge";
import type { Task, TaskStatus } from "../types";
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
      <div className="rounded-2xl border border-dashed border-border bg-card p-12 text-center">
        <span className="mx-auto flex size-12 items-center justify-center rounded-xl border border-border bg-secondary">
          <PhoneCall className="size-5 text-foreground" aria-hidden="true" />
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
        <h1 className="text-2xl font-semibold tracking-tight">Tasks</h1>
        <div className="flex gap-1.5">
          {(["all", "active", "done"] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={cn(
                "rounded-full border px-3 py-1 text-xs font-medium capitalize transition-colors",
                filter === f
                  ? "border-foreground bg-foreground text-background"
                  : "border-border bg-card text-muted-foreground hover:bg-secondary/60",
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
            className="block rounded-xl border border-foreground/20 bg-foreground/[0.03] p-4 shadow-xs transition-colors hover:bg-foreground/[0.05]"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <StatusBadge status={task.status} />
                <p className="mt-2 truncate font-medium tracking-tight">{task.title}</p>
              </div>
              <span className="flex shrink-0 items-center gap-1 text-sm font-medium">
                Watch <ArrowRight className="size-4" aria-hidden="true" />
              </span>
            </div>
          </Link>
        ))}

        {rows.map((task) => (
          <Link
            key={task.taskId}
            to={`/tasks/${task.taskId}`}
            className="block rounded-xl border border-border bg-card p-4 shadow-xs transition-colors hover:border-foreground/20"
          >
            <div className="flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="truncate font-medium tracking-tight">{task.title}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {new Date(task.createdAt).toLocaleString()}
                </p>
              </div>
              <StatusBadge status={task.status} />
            </div>
          </Link>
        ))}

        {rows.length === 0 && pinned.length === 0 && (
          <p className="rounded-xl border border-dashed border-border bg-card p-6 text-center text-sm text-muted-foreground">
            Nothing {filter === "done" ? "completed" : "active"} yet.
          </p>
        )}
      </div>
    </div>
  );
}
