import { useEffect, useState } from "react";
import { ArrowRight, PhoneCall } from "lucide-react";
import { Link } from "react-router-dom";
import { api } from "../api";
import StatusBadge from "../components/StatusBadge";
import type { Task, TaskStatus } from "../types";
import { Aurora, SignalBars } from "@/components/Aurora";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n";
import type { StringKey } from "@/i18n";
import { cn } from "@/lib/utils";

const ACTIVE: TaskStatus[] = ["planning", "ready", "calling", "generating_report"];
const LIVE: TaskStatus[] = ["planning", "calling", "generating_report"];
type Filter = "all" | "active" | "done";
const FILTERS: { key: Filter; label: StringKey }[] = [
  { key: "all", label: "taskList.filter.all" },
  { key: "active", label: "taskList.filter.active" },
  { key: "done", label: "taskList.filter.done" },
];

export default function TaskList() {
  const { t, fmt } = useI18n();
  const [tasks, setTasks] = useState<Task[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>("all");

  useEffect(() => {
    api.listTasks().then(setTasks).catch((e: Error) => setError(e.message));
  }, []);

  if (error) return <p className="text-destructive">{error}</p>;
  if (!tasks) return <p className="text-muted-foreground">{t("app.loading")}</p>;

  if (tasks.length === 0) {
    return (
      <div className="relative isolate overflow-hidden rounded-2xl border border-border/70 bg-card/50 p-12 text-center backdrop-blur-sm">
        <Aurora className="-z-10" intensity="subtle" />
        <span className="mx-auto flex size-12 items-center justify-center rounded-xl border border-primary/25 bg-primary/10 text-primary shadow-[var(--glow-soft)]">
          <PhoneCall className="size-5" aria-hidden="true" />
        </span>
        <h2 className="mt-4 text-lg font-semibold tracking-tight">{t("taskList.emptyTitle")}</h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">{t("taskList.emptyBody")}</p>
        <Button asChild className="mt-6">
          <Link to="/new">
            {t("taskList.emptyCta")}
            <ArrowRight className="size-4 flip-rtl" aria-hidden="true" />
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
          <p className="telemetry text-primary">{t("taskList.kicker")}</p>
          <h1 className="mt-1.5 text-2xl font-semibold tracking-tight">{t("taskList.title")}</h1>
        </div>
        <div className="flex gap-1.5">
          {FILTERS.map(({ key, label }) => (
            <button
              key={key}
              onClick={() => setFilter(key)}
              aria-pressed={filter === key}
              className={cn(
                "telemetry rounded-full border px-3 py-1.5 capitalize backdrop-blur-sm transition-colors",
                filter === key
                  ? "border-primary/40 bg-primary/15 text-primary shadow-[var(--glow-soft)]"
                  : "border-border/70 bg-card/50 text-muted-foreground hover:border-primary/30 hover:text-foreground",
              )}
            >
              {t(label)}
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
                {t("taskList.watch")}
                <ArrowRight className="size-4 flip-rtl nudge-fwd" aria-hidden="true" />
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
                  {fmt.dateTime(task.createdAt)}
                </p>
              </div>
              <StatusBadge status={task.status} />
            </div>
          </Link>
        ))}

        {rows.length === 0 && pinned.length === 0 && (
          <p className="rounded-2xl border border-dashed border-border/70 bg-card/40 p-6 text-center text-sm text-muted-foreground backdrop-blur-sm">
            {filter === "done" ? t("taskList.nothingDone") : t("taskList.nothingActive")}
          </p>
        )}
      </div>
    </div>
  );
}
