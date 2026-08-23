import type { TranscriptAction } from "./types";

/**
 * How a tool call the agent made is phrased for a human or for the reporter.
 *
 * This file is duplicated VERBATIM at `frontend/src/transcript.ts` — the two
 * workspaces share no package (same as `types.ts`), and the UI and the report
 * must never disagree about what an action says. `scripts/check-transcript-sync.mjs`
 * (run by `npm run typecheck`) fails the build if the copies drift, so edit one
 * and copy it across whole.
 */

/**
 * Tools after which the agent's leg of the call is over, so a missing result is
 * normal rather than a failure. `transfer_to_agent` is deliberately NOT here:
 * it hands off within the same conversation, which then continues, so a
 * never-returning one is a real failure.
 */
export const TERMINAL_TOOLS = new Set(["end_call", "transfer_to_number"]);

/**
 * Flatten text so it cannot forge the line grammar the reporter reads.
 *
 * Tool names, params and results all carry far-end-influenced text (an IVR's
 * own words end up in an `end_call` reason), and REPORTER_SYSTEM treats the
 * transcript as ground truth that outranks the provider's summary. A stray
 * newline, `]` or `->` must therefore not be able to fabricate an action line.
 */
export function sanitize(s: string): string {
  return s
    .replace(/\s+/g, " ")
    .replace(/\[/g, "(")
    .replace(/\]/g, ")")
    .replace(/->/g, "→")
    .trim();
}

/** Human-readable phrasing per tool; falls back to the raw name + params. */
export function describeCall(action: TranscriptAction): string {
  const p = action.params ?? {};
  switch (action.tool) {
    case "play_keypad_touch_tone": {
      // `params` is the catch-all key used when a payload's arguments could
      // not be parsed into named fields — better than showing "?".
      const tones = p.dtmf_tones ?? p.tones ?? p.digits ?? p.dtmf ?? p.params ?? "?";
      return `pressed keypad: ${tones}`;
    }
    case "end_call":
      return p.reason ? `ended the call: ${p.reason}` : "ended the call";
    case "transfer_to_number":
      return `transferred the call to ${p.transfer_to ?? p.phone_number ?? "another number"}`;
    case "transfer_to_agent":
      return `handed the call to another agent${p.reason ? `: ${p.reason}` : ""}`;
    case "skip_turn":
      return "stayed silent (waited rather than speaking)";
    case "language_detection":
      return `switched language to ${p.language ?? "?"}`;
    case "voicemail_detection":
      return `flagged voicemail${p.reason ? `: ${p.reason}` : ""}`;
    default: {
      const args = Object.entries(p)
        .map(([k, v]) => `${k}=${v}`)
        .join(", ");
      const tool = sanitize(action.tool);
      return args ? `used tool ${tool} (${args})` : `used tool ${tool}`;
    }
  }
}

/** How an action turned out, in the words the reporter prompt keys off. */
export function actionOutcome(action: TranscriptAction): string {
  const detail = action.result ? `: ${action.result}` : "";
  switch (action.status) {
    case "not_executed":
      // The payload says so explicitly — never excuse this as "the call ended".
      return `not executed (the tool was requested but never ran)${detail}`;
    case "pending":
      return TERMINAL_TOOLS.has(action.tool)
        ? `no result recorded (expected — the call ended here)${detail}`
        : `no result recorded (tool did not report back)${detail}`;
    case "error":
      return `error${detail || ""}`;
    default:
      return action.result && !/success/i.test(action.result) ? `success${detail}` : "success";
  }
}

/** `[pressed keypad: 4] -> success` — the bracketed action line body. */
export function describeAction(action: TranscriptAction): string {
  return `[${describeCall(action)}] -> ${actionOutcome(action)}`;
}

/** True when an action failed, or should have reported back and never did. */
export function actionFailed(action: TranscriptAction): boolean {
  if (action.status === "error" || action.status === "not_executed") return true;
  // A call-ending tool routinely has no result — the call was over.
  return action.status === "pending" && !TERMINAL_TOOLS.has(action.tool);
}
