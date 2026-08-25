import { getCallsForTask, getReport, getTask } from "./ddb";
import { UserFacingError } from "./errors";
import { reconcileTask } from "./sync";
import type { Call, Report, Task } from "./types";

export class TaskNotFoundError extends UserFacingError {}
export class TaskForbiddenError extends UserFacingError {}

export interface TaskBundle {
  task: Task;
  calls: Call[];
  report: Report | null;
}

/**
 * Owner-checked task + calls + report bundle, shared by GET /tasks/{taskId}
 * and the MCP get_task tool. If the task is mid-call this also reconciles
 * against ElevenLabs (self-heal + live partial transcripts), so callers need
 * ELEVENLABS_API_KEY and REPORT_FUNCTION_NAME in their environment.
 */
export async function getTaskBundle(userId: string, taskId: string): Promise<TaskBundle> {
  let task = await getTask(taskId);
  if (!task) throw new TaskNotFoundError("Task not found");
  if (task.userId !== userId) throw new TaskForbiddenError("This task belongs to another account");

  let calls = await getCallsForTask(taskId);

  // Self-heal + live transcript: if the task is mid-call, poll ElevenLabs.
  // Finished calls advance the task; in-progress calls return a partial
  // transcript we attach for a live view.
  if (task.status === "calling") {
    try {
      const { changed, live } = await reconcileTask(task, calls);
      if (changed) {
        const [freshTask, freshCalls] = await Promise.all([
          getTask(taskId),
          getCallsForTask(taskId),
        ]);
        if (freshTask) task = freshTask;
        calls = freshCalls;
      }
      // Overlay live partial transcripts onto still-calling calls.
      calls = calls.map((c) =>
        c.status === "calling" && live[c.callId] ? { ...c, transcript: live[c.callId] } : c,
      );
    } catch (err) {
      // Reconciliation is best-effort — never fail the read because of it.
      console.error("reconcileTask failed", err);
    }
  }

  const report = await getReport(taskId);
  calls.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  return { task, calls, report };
}
