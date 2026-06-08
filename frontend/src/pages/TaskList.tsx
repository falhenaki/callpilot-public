import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import StatusBadge from "../components/StatusBadge";
import type { Task } from "../types";

export default function TaskList() {
  const [tasks, setTasks] = useState<Task[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.listTasks().then(setTasks).catch((e: Error) => setError(e.message));
  }, []);

  if (error) return <p className="text-red-600">{error}</p>;
  if (!tasks) return <p className="text-stone-500">Loading…</p>;

  if (tasks.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-stone-300 bg-white p-12 text-center">
        <p className="text-4xl">📞</p>
        <h2 className="mt-4 text-lg font-semibold">Hand off your first call</h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-stone-500">
          Describe what you need — shopping around for quotes, booking an appointment, haggling on a
          price — and the AI agent makes the calls for you.
        </p>
        <Link
          to="/new"
          className="mt-6 inline-block rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-emerald-700"
        >
          Create a task
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <h1 className="text-xl font-semibold">Your tasks</h1>
      {tasks.map((task) => (
        <Link
          key={task.taskId}
          to={`/tasks/${task.taskId}`}
          className="block rounded-xl border border-stone-200 bg-white p-4 transition hover:border-emerald-400 hover:shadow-sm"
        >
          <div className="flex items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="truncate font-medium">{task.title}</p>
              <p className="mt-0.5 text-xs text-stone-500">
                {new Date(task.createdAt).toLocaleString()}
              </p>
            </div>
            <StatusBadge status={task.status} />
          </div>
        </Link>
      ))}
    </div>
  );
}
