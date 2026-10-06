export type TaskStatus =
  | "planning"
  | "ready"
  | "calling"
  | "generating_report"
  | "completed"
  | "failed";

/**
 * `pending` = created, task not planned yet. `queued` = planned and waiting for
 * a free line (see `dispatchQueuedCalls`). `calling` = dialled, holds a slot.
 */
export type CallStatus = "pending" | "queued" | "calling" | "completed" | "failed";

export interface Business {
  name: string;
  phoneNumber: string;
}

/** Produced by Claude when planning a task. */
export interface CallPlan {
  title: string;
  objective: string;
  questions: string[];
  /** Voice-agent system prompt. Contains a {{business_name}} placeholder. */
  agentPrompt: string;
  /** Opening line for the call. Contains a {{business_name}} placeholder. */
  firstMessage: string;
}

/**
 * Optional persona/style toggles a user can turn on for a task. Most shape the
 * agent's TONE only; the hard limits always hold regardless of which are set.
 *
 * `disclose` is special: it forces the agent to reveal it's an AI. It is a
 * compliance toggle that the BACKEND auto-enables (and a client cannot strip)
 * whenever a destination number is in the EU/EEA — see isEuRegulatedNumber.
 */
export const CALL_STYLE_TOGGLES = ["witty", "flirty", "persistent", "improvise", "disclose"] as const;
export type CallStyleToggle = (typeof CALL_STYLE_TOGGLES)[number];

export interface Task {
  taskId: string;
  userId: string;
  title: string;
  description: string;
  status: TaskStatus;
  plan?: CallPlan;
  /** Optional ElevenLabs voice override for this task's calls (empty = agent default). */
  voiceId?: string;
  /** ISO language code the calls are conducted in (default "en"). */
  language?: string;
  /** Free-text knowledge/context the agent should have on the call. */
  context?: string;
  /** Optional persona/style toggles that shape the agent's tone. */
  style?: CallStyleToggle[];
  /** User-set spend cap for this task, in seconds. Calls stop once it's used. */
  budgetSecs?: number;
  /** Set if this task was spawned by a schedule. */
  scheduleId?: string;
  /** Previous-run call summaries (recurring memory), passed to the planner. */
  previousCallsContext?: string;
  error?: string;
  createdAt: string;
  updatedAt: string;
}

/**
 * A tool call the agent made during the call (keypad presses, `end_call`, …).
 * ElevenLabs reports these on turns with a null `message`, so they are the only
 * record of what the agent *did* as opposed to said.
 *
 * `status` describes the TOOL, not the world: `play_keypad_touch_tone` returns
 * success whether or not a tone reached the far end, so a successful action is
 * an attempt, never proof of effect.
 */
export interface TranscriptAction {
  /** ElevenLabs tool name, e.g. "play_keypad_touch_tone" or "end_call". */
  tool: string;
  /** Tool parameters, flattened to short strings (e.g. { dtmf_tones: "4" }). */
  params?: Record<string, string>;
  /**
   * success = the tool ran; error = it reported failure; pending = no result
   * ever arrived; not_executed = a result arrived saying it never ran.
   */
  status: "success" | "error" | "pending" | "not_executed";
  /** Short one-line rendering of the tool's result payload. */
  result?: string;
}

export interface TranscriptTurn {
  role: "agent" | "user";
  /** Spoken text. Empty string on an action-only turn. */
  message: string;
  /** Tool calls made on this turn. Absent when the turn is pure speech. */
  actions?: TranscriptAction[];
}

export interface Call {
  taskId: string;
  callId: string;
  businessName: string;
  phoneNumber: string;
  status: CallStatus;
  conversationId?: string;
  /** Provider call id — used to hang up the call if the budget is exceeded. */
  callSid?: string;
  /** Telephony path this call went out on. Absent on calls placed before routing existed (= twilio). */
  provider?: "twilio" | "sip_trunk";
  /** Max seconds this call may run before the monitor ends it (undefined = comped). */
  budgetSecs?: number;
  /** ISO timestamp the call was dialed (for elapsed-time monitoring). */
  startedAt?: string;
  /** ISO timestamp the call joined the dial queue. */
  queuedAt?: string;
  /** Position in the dial queue (sorts ascending) — see `queueKey` in calls.ts. */
  queueKey?: string;
  /** Dials the provider turned away for lack of capacity; bounds the re-queueing. */
  dialAttempts?: number;
  /** Set once the call's duration has been deducted from the account balance. */
  charged?: boolean;
  /** Seconds actually deducted (post-minimum), written with `charged` in one transaction. */
  chargedSecs?: number;
  /**
   * Set on the same write that finalizes a billable call, cleared once the
   * charge settles. A call left marked is one the sweep must charge — it is how
   * a charge survives a failed deduction instead of being lost.
   */
  chargePending?: boolean;
  /** ISO timestamp a charge was given up on — seconds owed but never billed. */
  chargeWrittenOff?: string;
  transcript?: TranscriptTurn[];
  summary?: string;
  durationSecs?: number;
  error?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ComparisonRow {
  businessName: string;
  price: string;
  availability: string;
  notes: string;
}

export interface Report {
  taskId: string;
  markdown: string;
  comparison: ComparisonRow[];
  recommendation: string;
  createdAt: string;
}

export const TERMINAL_CALL_STATUSES: CallStatus[] = ["completed", "failed"];

export type Recurrence = "once" | "cron";

export interface Schedule {
  scheduleId: string;
  userId: string;
  title: string;
  description: string;
  businesses: Business[];
  voiceId?: string;
  language?: string;
  /** Free-text knowledge/context for the agent on each run. */
  context?: string;
  /** Persona/style toggles applied to every run of this schedule. */
  style?: CallStyleToggle[];
  recurrence: Recurrence;
  /** Cron expression (when recurrence === "cron"). */
  cron?: string;
  /** IANA timezone the cron is evaluated in (e.g. "America/New_York"). */
  timezone?: string;
  /** Next fire time, ISO UTC. */
  nextRunAt: string;
  /** For recurring: give the agent the previous run's call summaries as context. */
  rememberPrevious: boolean;
  active: boolean;
  /** Most recent task this schedule spawned (used for cross-call memory). */
  lastTaskId?: string;
  createdAt: string;
  updatedAt: string;
}
