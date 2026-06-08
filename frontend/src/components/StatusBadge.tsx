import type { CallStatus, TaskStatus } from "../types";

const STYLES: Record<TaskStatus | CallStatus, { label: string; className: string; pulse?: boolean }> = {
  planning: { label: "Planning", className: "bg-amber-100 text-amber-800", pulse: true },
  ready: { label: "Ready to call", className: "bg-sky-100 text-sky-800" },
  pending: { label: "Pending", className: "bg-stone-200 text-stone-700" },
  calling: { label: "On the phone", className: "bg-violet-100 text-violet-800", pulse: true },
  generating_report: { label: "Writing report", className: "bg-amber-100 text-amber-800", pulse: true },
  completed: { label: "Completed", className: "bg-emerald-100 text-emerald-800" },
  failed: { label: "Failed", className: "bg-red-100 text-red-800" },
};

export default function StatusBadge({ status }: { status: TaskStatus | CallStatus }) {
  const style = STYLES[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${style.className}`}
    >
      {style.pulse && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-current" />}
      {style.label}
    </span>
  );
}
