export type TaskStatus =
  | "planning"
  | "ready"
  | "calling"
  | "generating_report"
  | "completed"
  | "failed";

export type CallStatus = "pending" | "calling" | "completed" | "failed";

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
  /**
   * True when the recipient is likely to answer with an automated phone menu
   * the agent must key its way through. Such calls are routed over the SIP
   * trunk, the only path where keypad presses actually reach the far end.
   */
  expectsPhoneMenu?: boolean;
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

export interface TranscriptTurn {
  role: "agent" | "user";
  message: string;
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
  /** Set once the call's duration has been deducted from the account balance. */
  charged?: boolean;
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
