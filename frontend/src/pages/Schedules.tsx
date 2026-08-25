import { useEffect, useState } from "react";
import { CalendarClock, Plus, Repeat, Users } from "lucide-react";
import { Link } from "react-router-dom";
import { api } from "../api";
import type { Schedule } from "../types";
import { Aurora } from "@/components/Aurora";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n";

export default function Schedules() {
  const { t, fmt } = useI18n();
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

  if (error) return <p className="text-sm text-destructive">{error}</p>;
  if (!schedules) return <p className="text-muted-foreground">{t("app.loading")}</p>;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <p className="telemetry text-primary">{t("schedules.kicker")}</p>
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight">{t("schedules.title")}</h1>
        </div>
        <Button asChild size="sm">
          <Link to="/new">
            <Plus className="size-4" aria-hidden="true" />
            {t("nav.newTask")}
          </Link>
        </Button>
      </div>

      {schedules.length === 0 ? (
        <div className="relative isolate overflow-hidden rounded-2xl border border-border/70 bg-card/50 p-12 text-center backdrop-blur-sm">
          <Aurora className="-z-10" intensity="subtle" />
          <span className="mx-auto flex size-12 items-center justify-center rounded-xl border border-primary/25 bg-primary/10 text-primary shadow-[var(--glow-soft)]">
            <CalendarClock className="size-6" aria-hidden="true" />
          </span>
          <p className="mt-4 text-sm text-muted-foreground">
            {t("schedules.emptyBefore")}{" "}
            <span className="font-medium text-foreground">{t("newTask.when.later")}</span>{" "}
            {t("schedules.emptyOr")}{" "}
            <span className="font-medium text-foreground">{t("newTask.when.repeat")}</span>{" "}
            {t("schedules.emptyAfter")}
          </p>
        </div>
      ) : (
        schedules.map((s) => (
          <div
            key={s.scheduleId}
            className="rounded-2xl border border-border/70 bg-card/50 p-5 backdrop-blur-sm transition-colors hover:border-primary/40"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="truncate font-display font-semibold text-foreground">{s.title}</p>
                <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1.5">
                    {s.recurrence === "cron" ? (
                      <>
                        <Repeat className="size-3.5 text-primary" aria-hidden="true" />
                        {t("schedules.repeats")}{" "}
                        <span className="ltr-content font-mono tabular-nums text-foreground/80">{s.cron}</span>
                        {s.rememberPrevious && t("schedules.remembers")}
                      </>
                    ) : (
                      <>
                        <CalendarClock className="size-3.5 text-primary" aria-hidden="true" />
                        {t("schedules.oneTime")}
                      </>
                    )}
                  </span>
                </div>
                <p className="mt-1.5 text-xs text-muted-foreground">
                  {t("schedules.next")}{" "}
                  <span className="font-mono tabular-nums text-primary">{fmt.dateTime(s.nextRunAt)}</span>
                </p>
                <p className="mt-1.5 inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Users className="size-3.5" aria-hidden="true" />
                  <span className="tabular-nums">{t("schedules.recipients", { count: s.businesses.length })}</span>
                </p>
              </div>
              <button
                onClick={() => cancel(s.scheduleId)}
                className="shrink-0 rounded-xl border border-border/80 px-3 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:border-destructive/50 hover:text-destructive"
              >
                {t("schedules.cancel")}
              </button>
            </div>
          </div>
        ))
      )}
    </div>
  );
}
