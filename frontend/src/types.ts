export type TaskStatus =
  | "planning"
  | "ready"
  | "calling"
  | "generating_report"
  | "completed"
  | "failed";

export type CallStatus = "pending" | "calling" | "completed" | "failed";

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
