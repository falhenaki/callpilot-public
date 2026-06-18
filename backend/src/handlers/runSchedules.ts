import { canSchedule, getAccount } from "../lib/accounts";
import { nextCronRun } from "../lib/cron";
import { getCallsForTask, listDueSchedules, putSchedule } from "../lib/ddb";
import { createAndPlanTask, QuotaError } from "../lib/taskCreation";
import type { Schedule } from "../lib/types";

/**
 * EventBridge-scheduled tick (~every minute). Fires any schedule whose next run
 * is due: spawns a task (optionally with previous-call memory) and advances the
 * schedule to its next cron occurrence (or deactivates a one-time schedule).
 */
export async function handler(): Promise<void> {
  const due = await listDueSchedules(new Date().toISOString());
  if (due.length === 0) return;

  for (const s of due) {
    try {
      await fireSchedule(s);
    } catch (err) {
      console.error(`runSchedules: failed for schedule ${s.scheduleId}`, err);
    }
  }
}

async function fireSchedule(s: Schedule): Promise<void> {
  const account = await getAccount(s.userId);
  const email = account?.email ?? "";

  // Recurring memory: summarize the previous run's calls for continuity.
  let previousCallsContext: string | undefined;
  if (s.rememberPrevious && s.lastTaskId) {
    const calls = await getCallsForTask(s.lastTaskId);
    const lines = calls
      .map((c) => {
        if (c.summary?.trim()) return `${c.businessName}: ${c.summary.trim()}`;
        if (c.status === "failed") return `${c.businessName}: (previous call did not connect)`;
        return "";
      })
      .filter(Boolean);
    if (lines.length) previousCallsContext = lines.join("\n");
  }

  let spawnedTaskId = s.lastTaskId;
  // Scheduling is Pro-and-above — don't fire schedules for accounts that have
  // dropped below Pro; just advance them so they don't pile up.
  if (!account || !canSchedule(account)) {
    console.warn(`runSchedules: schedule ${s.scheduleId} skipped — not on Pro or above`);
  } else {
    try {
      const task = await createAndPlanTask({
        userId: s.userId,
        email,
        description: s.description,
        businesses: s.businesses,
        voiceId: s.voiceId,
        language: s.language,
        context: s.context,
        style: s.style,
        scheduleId: s.scheduleId,
        previousCallsContext,
      });
      spawnedTaskId = task.taskId;
    } catch (err) {
      if (err instanceof QuotaError) {
        console.warn(`runSchedules: schedule ${s.scheduleId} skipped — out of minutes`);
      } else {
        throw err;
      }
    }
  }

  // Advance: recurring → next cron time; one-time → deactivate.
  if (s.recurrence === "cron" && s.cron) {
    await putSchedule({
      ...s,
      lastTaskId: spawnedTaskId,
      nextRunAt: nextCronRun(s.cron, s.timezone),
      updatedAt: new Date().toISOString(),
    });
  } else {
    await putSchedule({
      ...s,
      lastTaskId: spawnedTaskId,
      active: false,
      updatedAt: new Date().toISOString(),
    });
  }
}
