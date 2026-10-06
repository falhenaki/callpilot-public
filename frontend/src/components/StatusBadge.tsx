import { Check, X } from "lucide-react";
import type { CallStatus, TaskStatus } from "../types";
import { useI18n } from "@/i18n";
import type { StringKey } from "@/i18n";
import { cn } from "@/lib/utils";

type Kind = "active" | "done" | "fail" | "idle";

const STYLES: Record<TaskStatus | CallStatus, { label: StringKey; kind: Kind }> = {
  planning: { label: "status.planning", kind: "active" },
  ready: { label: "status.ready", kind: "idle" },
  pending: { label: "status.pending", kind: "idle" },
  queued: { label: "status.queued", kind: "idle" },
  calling: { label: "status.calling", kind: "active" },
  generating_report: { label: "status.generating_report", kind: "active" },
  completed: { label: "status.completed", kind: "done" },
  failed: { label: "status.failed", kind: "fail" },
};

const KIND_CLS: Record<Kind, string> = {
  active: "border-primary/30 bg-primary/10 text-primary",
  done: "border-primary/25 bg-primary/[0.07] text-primary",
  fail: "border-destructive/30 bg-destructive/10 text-destructive",
  idle: "border-border/70 bg-secondary/40 text-muted-foreground",
};

export default function StatusBadge({
  status,
  label,
}: {
  status: TaskStatus | CallStatus;
  label?: string;
}) {
  const { t } = useI18n();
  const style = STYLES[status];
  return (
    <span
      className={cn(
        "telemetry inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 !tracking-[0.12em] backdrop-blur-sm",
        KIND_CLS[style.kind],
      )}
    >
      {style.kind === "active" && (
        <span className="size-1.5 rounded-full bg-current shadow-[var(--glow-signal)] animate-signal-pulse motion-reduce:animate-none" />
      )}
      {style.kind === "done" && <Check className="size-3" aria-hidden="true" />}
      {style.kind === "fail" && <X className="size-3" aria-hidden="true" />}
      {label ?? t(style.label)}
    </span>
  );
}
