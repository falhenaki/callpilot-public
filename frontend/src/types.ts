export type TaskStatus =
  | "planning"
  | "ready"
  | "calling"
  | "generating_report"
  | "completed"
  | "failed";

export type CallStatus = "pending" | "queued" | "calling" | "completed" | "failed";

export interface CallPlan {
  title: string;
  objective: string;
  questions: string[];
  agentPrompt: string;
  firstMessage: string;
}

export interface Task {
  taskId: string;
  title: string;
  description: string;
  status: TaskStatus;
  plan?: CallPlan;
  voiceId?: string;
  language?: string;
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

export interface TaskBundle {
  task: Task;
  calls: Call[];
  report: Report | null;
}

export interface BusinessInput {
  name: string;
  phoneNumber: string;
}

export type Recurrence = "once" | "cron";

export interface Schedule {
  scheduleId: string;
  title: string;
  description: string;
  businesses: BusinessInput[];
  voiceId?: string;
  language?: string;
  context?: string;
  recurrence: Recurrence;
  cron?: string;
  timezone?: string;
  nextRunAt: string;
  rememberPrevious: boolean;
  active: boolean;
  lastTaskId?: string;
  createdAt: string;
}

export interface ScheduleInput {
  description: string;
  businesses: BusinessInput[];
  voiceId?: string;
  language?: string;
  context?: string;
  style?: string[];
  recurrence: Recurrence;
  cron?: string;
  timezone?: string;
  runAt?: string;
  rememberPrevious?: boolean;
}

export type Tier = "none" | "trial" | "starter" | "pro" | "scale" | "comped";

export interface Account {
  userId: string;
  email: string;
  name: string | null;
  callbackNumber: string | null;
  knowledge: string | null;
  tier: Tier;
  comped: boolean;
  secondsQuota: number;
  secondsUsed: number;
  secondsRemaining: number | null;
  minutesRemaining: number | null;
  currentPeriodEnd: string | null;
  hasSubscription: boolean;
}

export interface IntakeTurn {
  role: "user" | "assistant";
  content: string;
}

export interface IntakeResponse {
  reply: string;
  done: boolean;
  options: string[];
  allowMultiple: boolean;
  allowFreeText: boolean;
  task: { description: string; businesses: BusinessInput[] } | null;
}
