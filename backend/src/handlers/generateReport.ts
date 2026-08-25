import { generateReport } from "../lib/claude";
import { getCallsForTask, getTask, putReport, updateTask } from "../lib/ddb";
import { userMessage } from "../lib/errors";

interface GenerateReportEvent {
  taskId: string;
}

/**
 * Async-invoked by the webhook handler once all calls finish. Uses Claude
 * to turn the transcripts into a comparison report + recommendation.
 */
export async function handler(event: GenerateReportEvent): Promise<void> {
  const task = await getTask(event.taskId);
  if (!task) {
    console.error(`generateReport: task ${event.taskId} not found`);
    return;
  }

  try {
    const calls = await getCallsForTask(task.taskId);
    const anyCompleted = calls.some((c) => c.status === "completed");
    if (!anyCompleted) {
      await updateTask(task.taskId, {
        status: "failed",
        error: "No calls completed successfully, so there is nothing to report",
      });
      return;
    }

    const result = await generateReport(task, calls);
    await putReport({
      taskId: task.taskId,
      markdown: result.markdown,
      comparison: result.comparison,
      recommendation: result.recommendation,
      createdAt: new Date().toISOString(),
    });
    await updateTask(task.taskId, { status: "completed" });
  } catch (err) {
    console.error("generateReport failed", err);
    await updateTask(task.taskId, {
      status: "failed",
      error: userMessage(err, "We couldn't write the report for this task. Please try again."),
    });
  }
}
