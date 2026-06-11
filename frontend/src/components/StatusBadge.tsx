import { Check, X } from "lucide-react";
import type { CallStatus, TaskStatus } from "../types";
import { cn } from "@/lib/utils";

type Kind = "active" | "done" | "fail" | "idle";

const STYLES: Record<TaskStatus | CallStatus, { label: string; kind: Kind }> = {
  planning: { label: "Planning", kind: "active" },
  ready: { label: "Ready to call", kind: "idle" },
  pending: { label: "Pending", kind: "idle" },
  calling: { label: "On the phone", kind: "active" },
  generating_report: { label: "Writing report", kind: "active" },
  completed: { label: "Completed", kind: "done" },
  failed: { label: "Failed", kind: "fail" },
};

const KIND_CLS: Record<Kind, string> = {
  active: "border-foreground/20 bg-foreground/[0.04] text-foreground",
  done: "border-border bg-secondary text-foreground",
  fail: "border-destructive/30 bg-destructive/10 text-destructive",
  idle: "border-border bg-secondary text-muted-foreground",
};

export default function StatusBadge({
  status,
  label,
}: {
  status: TaskStatus | CallStatus;
  label?: string;
}) {
  const style = STYLES[status];
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium",
        KIND_CLS[style.kind],
      )}
    >
      {style.kind === "active" && (
        <span className="size-1.5 animate-pulse rounded-full bg-current motion-reduce:animate-none" />
      )}
      {style.kind === "done" && <Check className="size-3" aria-hidden="true" />}
      {style.kind === "fail" && <X className="size-3" aria-hidden="true" />}
      {label ?? style.label}
    </span>
  );
}
