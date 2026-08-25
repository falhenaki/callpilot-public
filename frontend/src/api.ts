import { getIdToken } from "./auth/cognito";
import { tStatic } from "./i18n";
import type { Locale } from "./i18n";
import type {
  Account,
  BusinessInput,
  IntakeResponse,
  IntakeTurn,
  Schedule,
  ScheduleInput,
  Task,
  TaskBundle,
} from "./types";

const API_URL = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, "") ?? "";

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

async function request<T>(path: string, init?: RequestInit & { timeoutMs?: number }): Promise<T> {
  const token = await getIdToken();
  const { timeoutMs, ...rest } = init ?? {};
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      ...rest,
      // Surface a hung request as an error instead of spinning forever.
      signal: timeoutMs ? AbortSignal.timeout(timeoutMs) : rest.signal,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...rest.headers,
      },
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === "TimeoutError") {
      throw new ApiError(tStatic("api.timeout"), 0);
    }
    throw err;
  }
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(body?.error ?? `Request failed (${res.status})`, res.status);
  }
  return res.json() as Promise<T>;
}

export const api = {
  getMe: () => request<Account>("/me"),
  updateProfile: (name: string, callbackNumber: string, knowledge: string) =>
    request<{ name: string | null; callbackNumber: string | null; knowledge: string | null }>(
      "/me/profile",
      { method: "PUT", body: JSON.stringify({ name, callbackNumber, knowledge }) },
    ),

  // Conversational intake
  // `locale` tells the intake model which language to answer in, so an Arabic
  // UI gets an Arabic conversation (and Arabic option chips) rather than English.
  intake: (history: IntakeTurn[], locale: Locale) =>
    request<IntakeResponse>("/intake", {
      method: "POST",
      body: JSON.stringify({ history, locale }),
      timeoutMs: 30000,
    }),

  // Tasks
  listTasks: () => request<Task[]>("/tasks"),
  createTask: (
    description: string,
    businesses: BusinessInput[],
    voiceId?: string,
    language?: string,
    context?: string,
    budgetMinutes?: number,
    style?: string[],
  ) =>
    request<Task>("/tasks", {
      method: "POST",
      body: JSON.stringify({ description, businesses, voiceId, language, context, budgetMinutes, style }),
    }),
  getTask: (taskId: string) => request<TaskBundle>(`/tasks/${taskId}`),
  cancelCall: (taskId: string, callId: string) =>
    // hangupUnsupported: the call's provider has no hangup API (SIP trunk), so
    // nothing was cancelled and the call is still live — `message` says why.
    request<{ ok: boolean; alreadyEnded?: boolean; hangupUnsupported?: boolean; message?: string }>(
      `/tasks/${taskId}/calls/${callId}/cancel`,
      { method: "POST" },
    ),

  // Schedules
  listSchedules: () => request<Schedule[]>("/schedules"),
  createSchedule: (input: ScheduleInput) =>
    request<Schedule>("/schedules", { method: "POST", body: JSON.stringify(input) }),
  deleteSchedule: (scheduleId: string) =>
    request<{ ok: boolean }>(`/schedules/${scheduleId}`, { method: "DELETE" }),

  // Returns an object URL for a call's recording (authenticated fetch → blob).
  callAudioUrl: async (taskId: string, callId: string): Promise<string> => {
    const token = await getIdToken();
    const res = await fetch(`${API_URL}/tasks/${taskId}/calls/${callId}/audio`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as { error?: string } | null;
      throw new ApiError(body?.error ?? `Request failed (${res.status})`, res.status);
    }
    return URL.createObjectURL(await res.blob());
  },

  // Billing
  checkout: (tier: string) =>
    request<{ url: string }>("/billing/checkout", { method: "POST", body: JSON.stringify({ tier }) }),
  portal: () => request<{ url: string }>("/billing/portal", { method: "POST" }),
  redeemPromo: (code: string) =>
    request<{ ok: boolean; tier: string; grantedMinutes?: number }>("/billing/promo", {
      method: "POST",
      body: JSON.stringify({ code }),
    }),
};
