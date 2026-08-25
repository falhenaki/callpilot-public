import { getAccount } from "../lib/accounts";
import { launchTaskCalls } from "../lib/calls";
import { planTask } from "../lib/claude";
import { getCallsForTask, getTask, updateTask } from "../lib/ddb";
import { languageLabel } from "../lib/elevenlabs";
import { userMessage } from "../lib/errors";

interface PlanTaskEvent {
  taskId: string;
}

/**
 * Async-invoked by createTask. Plans the calls with Claude, then immediately
 * launches them — no manual "start" step. Quota was already checked at
 * task-creation time; launchTaskCalls charges it as calls go out.
 */
export async function handler(event: PlanTaskEvent): Promise<void> {
  const task = await getTask(event.taskId);
  if (!task) {
    console.error(`planTask: task ${event.taskId} not found`);
    return;
  }

  try {
    const calls = await getCallsForTask(task.taskId);
    const businesses = calls.map((c) => ({ name: c.businessName, phoneNumber: c.phoneNumber }));
    const account = await getAccount(task.userId);

    // Knowledge = per-task context + reusable account-level knowledge.
    const knowledge = [task.context, account?.knowledge].filter((s) => s && s.trim()).join("\n\n");

    const plan = await planTask(
      task.description,
      businesses,
      { name: account?.name, callbackNumber: account?.callbackNumber },
      {
        language: languageLabel(task.language ?? "en"),
        knowledge: knowledge || undefined,
        previousCalls: task.previousCallsContext,
        style: task.style,
      },
    );
    await updateTask(task.taskId, { plan, title: plan.title });

    // Auto-start the calls in the background.
    const planned = await getTask(task.taskId);
    if (planned) await launchTaskCalls(planned);
  } catch (err) {
    // The raw error goes to CloudWatch; the task carries copy a user can read.
    console.error("planTask failed", err);
    await updateTask(task.taskId, {
      status: "failed",
      error: userMessage(err, "We couldn't plan this task. Please try again."),
    });
  }
}
