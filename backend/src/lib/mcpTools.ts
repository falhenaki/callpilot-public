import { randomUUID } from "node:crypto";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import {
  canSchedule,
  getAccount,
  getOrCreateAccount,
  secondsRemaining,
  updateProfile,
} from "./accounts";
import type { AuthIdentity } from "./auth";
import { CallNotFoundError, cancelCallForUser } from "./cancel";
import { isValidCron, nextCronRun } from "./cron";
import { deleteSchedule, getSchedule, listSchedulesForUser, listTasksForUser, putSchedule } from "./ddb";
import { isValidVoiceId, LANGUAGES, VOICES } from "./elevenlabs";
import { normalizeBusinesses, validateTaskInput } from "../handlers/createTask";
import { getRecordingLink, RECORDING_URL_TTL_SECS, RecordingNotReadyError } from "./recordings";
import type { PhoneContext } from "./phone";
import { createAndPlanTask, FeatureError, QuotaError } from "./taskCreation";
import { getTaskBundle, TaskForbiddenError, TaskNotFoundError } from "./taskRead";
import { callLooksUnsuccessful, renderTranscript } from "./transcript";
import type { Call, Recurrence, Schedule, Task } from "./types";
import { CALL_STYLE_TOGGLES } from "./types";

const APP_URL = process.env.APP_URL ?? "https://callpilot.example.com";

const TRANSCRIPT_MAX_TURNS = 40;
const TRANSCRIPT_MAX_CHARS = 4000;
/** Whole-response cap on transcripts pulled in by the auto-include rule below. */
const AUTO_TRANSCRIPT_MAX_CALLS = 3;

const text = (t: string) => ({ content: [{ type: "text" as const, text: t }] });
const errText = (t: string) => ({ content: [{ type: "text" as const, text: t }], isError: true });

const upgradeHint = `Manage your plan at ${APP_URL} (Billing page).`;

const businessInput = z.object({
  name: z.string().describe("Business or person to call, e.g. \"Joe's Pizza\""),
  phone_number: z
    .string()
    .describe(
      "Phone number in E.164, e.g. +14155551234 or +966551234567. US formats and " +
        "national formats with a leading 0 are normalized, but a number with no " +
        "country code is only accepted when the call language makes it unambiguous — " +
        "prefer to include the country code.",
    ),
});

const styleInput = z
  .array(z.enum(CALL_STYLE_TOGGLES))
  .optional()
  .describe(
    "Optional tone toggles. 'disclose' makes the agent say it's an AI (auto-forced for EU numbers).",
  );

const voiceCatalog = (["en", "ar"] as const)
  .map(
    (lang) =>
      `${lang}: ${VOICES.filter((v) => v.lang === lang)
        .map((v) => `${v.id} = ${v.label}`)
        .join("; ")}`,
  )
  .join(". ");

const voiceInput = z
  .string()
  .optional()
  .describe(
    "Optional ElevenLabs voice override — must match the call language, else the " +
      `language default is used. ${voiceCatalog}`,
  );

/** Reject unknown or language-mismatched voice picks with the full catalog. */
function voiceInputError(voiceId: string | undefined, language: string | undefined): string | null {
  if (!voiceId) return null;
  if (!isValidVoiceId(voiceId)) {
    return `Unknown voice_id "${voiceId}". Available voices — ${voiceCatalog}`;
  }
  const voice = VOICES.find((v) => v.id === voiceId);
  if (voice && voice.lang !== (language ?? "en")) {
    return (
      `Voice "${voice.label}" is a ${voice.lang} voice but the call language is ` +
      `${language ?? "en"}. Pick a matching voice — ${voiceCatalog}`
    );
  }
  return null;
}

function taskStatusHint(status: Task["status"], queued = 0): string {
  // Only so many calls can be on the line at once; the rest wait their turn.
  if (status === "calling" && queued > 0) {
    return (
      `Calls are in progress; ${queued} ${queued === 1 ? "is" : "are"} queued for a free line and ` +
      "will be dialed automatically. Check again in a few minutes."
    );
  }
  switch (status) {
    case "planning":
      return "The call plan is being written; dialing starts shortly. Check again in about a minute.";
    case "calling":
      return "Calls are in progress. Check again in a minute or two.";
    case "generating_report":
      return "All calls finished; the report is being written. Check again shortly.";
    case "completed":
      return "Done — the report below is final.";
    case "failed":
      return "The task failed — see the error above.";
    default:
      return "";
  }
}

function formatCall(c: Call, i: number, includeTranscript: boolean): string {
  const dur = c.durationSecs ? `, ${c.durationSecs}s` : "";
  let out = `${i + 1}. ${c.businessName} (${c.phoneNumber}) — ${c.status}${dur} [call_id: ${c.callId}]`;
  if (c.error) out += `\n   Error: ${c.error}`;
  if (c.summary) out += `\n   Summary: ${c.summary}`;
  if (includeTranscript && c.transcript?.length) {
    const turns = c.transcript.slice(-TRANSCRIPT_MAX_TURNS);
    const lines = renderTranscript(turns, { otherLabel: c.businessName, indent: "   " }).split("\n");
    // Drop whole lines from the front: a mid-line cut would leave a fragment
    // that reads as a malformed `Agent [action] -> …` line.
    let kept = lines;
    let size = kept.join("\n").length;
    while (kept.length > 1 && size > TRANSCRIPT_MAX_CHARS) {
      kept = kept.slice(1);
      size = kept.join("\n").length;
    }
    // A single line longer than the budget survives the loop above, so cap the
    // text as well. Cutting a line's TAIL is safe — it was the leading fragment
    // that could read as a malformed action line.
    let body = kept.join("\n");
    const capped = body.length > TRANSCRIPT_MAX_CHARS;
    if (capped) body = `${body.slice(0, TRANSCRIPT_MAX_CHARS)}…`;
    const trimmed = turns.length < c.transcript.length || kept.length < lines.length || capped;
    out += `\n   Transcript${trimmed ? " (trimmed)" : ""}:\n${body}`;
  }
  return out;
}

/**
 * Build the per-request MCP server. Tools close over the already-authenticated
 * identity and call the same shared lib code paths as the HTTP handlers, so
 * quota, plan-tier and EU-disclosure enforcement are identical by construction.
 */
export function buildMcpServer(identity: AuthIdentity): McpServer {
  const { userId, email, name } = identity;
  const server = new McpServer(
    { name: "callpilot", version: "1.0.0" },
    {
      instructions:
        "CallPilot places real AI phone calls on the user's behalf and reports back. " +
        "Creating a task dials real businesses and spends the user's paid call minutes — " +
        "confirm the numbers and the ask with the user before calling. Tasks run " +
        "asynchronously: create_call_task returns immediately, then poll get_task no more " +
        "than once a minute until status is 'completed'.",
    },
  );

  server.registerTool(
    "create_call_task",
    {
      title: "Create a call task",
      description:
        "Place AI phone calls to one or more businesses and get answers/results back. " +
        "Calls launch automatically and typically finish within 2–5 minutes; returns a task_id " +
        "to poll with get_task (wait at least 60 seconds between checks). Costs the user call " +
        "minutes. Free/Starter plans call 1 number per task, Pro up to 5, Scale up to 10. " +
        `Languages: ${LANGUAGES.map((l) => `${l.code} (${l.label})`).join(", ")}. ` +
        "Arabic calls speak Saudi dialect; see voice_id for the voice lineup.",
      inputSchema: {
        description: z
          .string()
          .describe("What to accomplish on the call(s), e.g. \"Ask if they have a table for 4 tonight at 8pm and how much the tasting menu costs\""),
        businesses: z.array(businessInput).min(1).max(10),
        language: z.enum(["en", "ar"]).optional().describe("Call language (default en)"),
        voice_id: voiceInput,
        context: z
          .string()
          .optional()
          .describe("Extra knowledge the agent may need (names, account numbers, preferences)"),
        budget_minutes: z
          .number()
          .positive()
          .optional()
          .describe("Optional spend cap for this task, in minutes of call time"),
        style: styleInput,
      },
    },
    async (args) => {
      const businesses = (args.businesses ?? []).map((b) => ({
        name: b.name,
        phoneNumber: b.phone_number,
      }));
      // A number written without a country code is placed against the call
      // language (Arabic → Saudi) and the account's own callback number — the
      // same context create_schedule uses, so both paths accept the same input.
      const account = await getAccount(userId);
      const phoneCtx: PhoneContext = {
        language: args.language,
        callbackNumber: account?.callbackNumber,
      };
      const error = validateTaskInput({ description: args.description, businesses }, phoneCtx);
      if (error) return errText(error);
      const voiceError = voiceInputError(args.voice_id, args.language);
      if (voiceError) return errText(voiceError);
      try {
        const task = await createAndPlanTask({
          userId,
          email,
          name,
          description: args.description.trim(),
          businesses: normalizeBusinesses(businesses, phoneCtx),
          voiceId: args.voice_id,
          language: args.language,
          context: args.context?.trim() || undefined,
          style: args.style,
          budgetSecs: args.budget_minutes ? Math.round(args.budget_minutes * 60) : undefined,
        });
        return text(
          `Task created: ${task.taskId} (status: planning)\n` +
            `Calling ${businesses.length} number(s). Calls typically finish in 2–5 minutes — ` +
            `check progress with get_task, waiting at least 60 seconds between checks.\n` +
            `Web view: ${APP_URL}/tasks/${task.taskId}`,
        );
      } catch (e) {
        if (e instanceof QuotaError || e instanceof FeatureError) {
          return errText(`${e.message} ${upgradeHint}`);
        }
        throw e;
      }
    },
  );

  server.registerTool(
    "get_task",
    {
      title: "Get task status & results",
      description:
        "Status, per-call results and the final report for a call task. While calls are in " +
        "progress this returns live partial state — poll no more than once every 60 seconds. " +
        "Transcripts are long, so they are omitted for calls that went cleanly; a call that " +
        "failed or hit a tool error always includes its transcript so you can check the report " +
        "against it. Set include_transcripts to see every transcript, e.g. when the user asks " +
        "what was said or a report looks wrong. Bracketed transcript lines such as " +
        "`Agent [pressed keypad: 4] -> success` are actions the agent took; success means the " +
        "tool ran, not that it had any effect on the far end.",
      inputSchema: {
        task_id: z.string(),
        include_transcripts: z
          .boolean()
          .optional()
          .describe(
            "Include (trimmed) transcripts for every call. Default false — transcripts of " +
              "calls that did not go cleanly are included either way.",
          ),
      },
    },
    async (args) => {
      try {
        const { task, calls, report } = await getTaskBundle(userId, args.task_id);
        const lines: string[] = [
          `Task: "${task.title}"`,
          `Status: ${task.status} — ${taskStatusHint(task.status, calls.filter((c) => c.status === "queued").length)}`,
        ];
        if (task.error) lines.push(`Error: ${task.error}`);
        if (calls.length) {
          // Transcripts are long, so they are opt-in — except for a call that
          // did not go cleanly, which is exactly the call whose summary is
          // least safe to trust. Those bring their transcript along unasked,
          // bounded so a task full of failed calls can't flood the response.
          const all = args.include_transcripts ?? false;
          let budget = AUTO_TRANSCRIPT_MAX_CALLS;
          let withheld = 0;
          const callLines = calls.map((c, i) => {
            let show = all;
            if (!show && c.transcript?.length && callLooksUnsuccessful(c)) {
              if (budget > 0) {
                show = true;
                budget -= 1;
              } else {
                withheld += 1;
              }
            }
            return formatCall(c, i, show);
          });
          lines.push("", "Calls:", ...callLines);
          if (withheld) {
            lines.push(
              `(${withheld} more call${withheld > 1 ? "s" : ""} did not go cleanly; ` +
                "call again with include_transcripts: true to read those transcripts.)",
            );
          }
        }
        if (report) {
          lines.push("", "Report:", report.markdown);
          if (report.recommendation) lines.push("", `Recommendation: ${report.recommendation}`);
        }
        lines.push("", `Web view: ${APP_URL}/tasks/${task.taskId}`);
        return text(lines.join("\n"));
      } catch (e) {
        if (e instanceof TaskNotFoundError || e instanceof TaskForbiddenError) {
          return errText(e.message);
        }
        throw e;
      }
    },
  );

  server.registerTool(
    "list_tasks",
    {
      title: "List call tasks",
      description: "The user's call tasks, most recent first.",
      inputSchema: {
        limit: z.number().int().min(1).max(100).optional().describe("Max rows (default 20)"),
      },
    },
    async (args) => {
      const tasks = (await listTasksForUser(userId)).slice(0, args.limit ?? 20);
      if (!tasks.length) return text("No tasks yet.");
      return text(
        tasks
          .map((t) => `${t.taskId} | ${t.status} | ${t.createdAt} | ${t.title}`)
          .join("\n"),
      );
    },
  );

  server.registerTool(
    "cancel_call",
    {
      title: "Cancel an in-progress call",
      description:
        "Hang up one in-progress call of a task, or drop a queued one before it is dialed (call " +
        "ids come from get_task). If it was the " +
        "task's last live call, the report starts generating. A call placed over the SIP trunk " +
        "cannot be ended early; the tool says so and the call stays live.",
      inputSchema: { task_id: z.string(), call_id: z.string() },
    },
    async (args) => {
      try {
        const result = await cancelCallForUser(userId, args.task_id, args.call_id);
        if (result.alreadyEnded) return text("That call had already ended.");
        if (result.hangupUnsupported || result.message) {
          return errText(result.message ?? "The call could not be ended.");
        }
        return text("Call cancelled.");
      } catch (e) {
        if (
          e instanceof TaskNotFoundError ||
          e instanceof TaskForbiddenError ||
          e instanceof CallNotFoundError
        ) {
          return errText(e.message);
        }
        throw e;
      }
    },
  );

  server.registerTool(
    "get_call_recording",
    {
      title: "Get a call's audio recording",
      description:
        "A short-lived download link (mp3) for one finished call of a task (call ids come " +
        "from get_task). The link is valid for " + String(RECORDING_URL_TTL_SECS / 60) + " minutes " +
        "and needs no auth header — fetch it with any HTTP client. Recordings exist only for " +
        "calls that connected and ended; call this again to mint a fresh link after expiry.",
      inputSchema: { task_id: z.string(), call_id: z.string() },
    },
    async (args) => {
      try {
        const link = await getRecordingLink(userId, args.task_id, args.call_id);
        return text(
          `Recording (mp3, ${Math.round(link.bytes / 1024)} KB): ${link.url}\n` +
            `Link expires at ${link.expiresAt}. Download it before then, or call ` +
            "get_call_recording again for a fresh link.",
        );
      } catch (e) {
        if (
          e instanceof TaskNotFoundError ||
          e instanceof TaskForbiddenError ||
          e instanceof CallNotFoundError ||
          e instanceof RecordingNotReadyError
        ) {
          return errText(e.message);
        }
        throw e;
      }
    },
  );

  server.registerTool(
    "get_account",
    {
      title: "Get account & remaining minutes",
      description: "The user's plan tier and remaining call minutes.",
      inputSchema: {},
    },
    async () => {
      const account = await getOrCreateAccount(userId, email, name);
      const secs = account.comped ? null : secondsRemaining(account);
      const lines = [
        `Email: ${account.email}`,
        `Plan: ${account.tier}${account.comped ? " (comped — unlimited)" : ""}`,
      ];
      if (secs !== null) {
        lines.push(`Call minutes remaining: ${Math.floor(secs / 60)}`);
        if (secs < 300) lines.push(`Running low. ${upgradeHint}`);
      }
      if (account.currentPeriodEnd) lines.push(`Current period ends: ${account.currentPeriodEnd}`);
      return text(lines.join("\n"));
    },
  );

  server.registerTool(
    "update_profile",
    {
      title: "Update calling profile",
      description:
        "Update the name, callback number, and standing knowledge the AI agent uses on calls. " +
        "Omit a field to keep its current value; pass an empty string to clear it.",
      inputSchema: {
        name: z.string().optional().describe("Name the agent books/asks under (max 100 chars)"),
        callback_number: z
          .string()
          .optional()
          .describe("E.164 number businesses can call back, e.g. +14155551234"),
        knowledge: z
          .string()
          .optional()
          .describe("Standing context applied to every call (max 6000 chars)"),
      },
    },
    async (args) => {
      const account = await getOrCreateAccount(userId, email, name);
      // The lib overwrites all three fields, so merge with current values —
      // undefined means "keep", empty string means "clear".
      const merged = {
        name: args.name === undefined ? account.name : args.name.trim() || undefined,
        callbackNumber:
          args.callback_number === undefined
            ? account.callbackNumber
            : args.callback_number.trim() || undefined,
        knowledge:
          args.knowledge === undefined ? account.knowledge : args.knowledge.trim() || undefined,
      };
      if (merged.name && merged.name.length > 100) return errText("Name is too long (max 100 chars)");
      if (merged.knowledge && merged.knowledge.length > 6000) {
        return errText("Knowledge text is too long (max 6000 chars)");
      }
      if (merged.callbackNumber && !/^\+[1-9]\d{6,14}$/.test(merged.callbackNumber)) {
        return errText("Callback number must be in international format, e.g. +14155551234");
      }
      await updateProfile(userId, merged);
      return text(
        `Profile updated.\nName: ${merged.name ?? "—"}\nCallback: ${merged.callbackNumber ?? "—"}\n` +
          `Knowledge: ${merged.knowledge ? `${merged.knowledge.length} chars` : "—"}`,
      );
    },
  );

  server.registerTool(
    "create_schedule",
    {
      title: "Schedule a call task",
      description:
        "Schedule a call task for later — once at a specific time, or recurring on a cron " +
        "expression. Pro plans and above only.",
      inputSchema: {
        description: z.string().describe("What to accomplish on each run's call(s)"),
        businesses: z.array(businessInput).min(1).max(10),
        language: z.enum(["en", "ar"]).optional(),
        voice_id: voiceInput,
        context: z.string().optional(),
        style: styleInput,
        recurrence: z.enum(["once", "cron"]),
        run_at: z.string().optional().describe("ISO 8601 time, required when recurrence=once"),
        cron: z
          .string()
          .optional()
          .describe("5-field cron expression, required when recurrence=cron"),
        timezone: z.string().optional().describe("IANA timezone the cron runs in (default UTC)"),
        remember_previous: z
          .boolean()
          .optional()
          .describe("Recurring only: give each run the previous run's call summaries"),
      },
    },
    async (args) => {
      const account = await getOrCreateAccount(userId, email, name);
      if (!canSchedule(account)) {
        return errText(
          `Scheduling and recurring calls are available on Pro and above. ${upgradeHint}`,
        );
      }
      const businesses = (args.businesses ?? []).map((b) => ({
        name: b.name,
        phoneNumber: b.phone_number,
      }));
      const phoneCtx: PhoneContext = {
        language: args.language,
        callbackNumber: account.callbackNumber,
      };
      const taskError = validateTaskInput({ description: args.description, businesses }, phoneCtx);
      if (taskError) return errText(taskError);
      const voiceError = voiceInputError(args.voice_id, args.language);
      if (voiceError) return errText(voiceError);

      const recurrence: Recurrence = args.recurrence === "cron" ? "cron" : "once";
      let nextRunAt: string;
      if (recurrence === "cron") {
        if (!args.cron || !isValidCron(args.cron)) {
          return errText("A valid cron expression is required for a recurring schedule");
        }
        try {
          nextRunAt = nextCronRun(args.cron, args.timezone);
        } catch {
          return errText("Could not compute the next run from that cron expression");
        }
      } else {
        const at = args.run_at ? new Date(args.run_at) : null;
        if (!at || Number.isNaN(at.getTime())) {
          return errText("A valid run_at time (ISO 8601) is required");
        }
        nextRunAt = at.toISOString();
      }

      const description = args.description.trim();
      const now = new Date().toISOString();
      const schedule: Schedule = {
        scheduleId: randomUUID(),
        userId,
        title: description.length > 64 ? `${description.slice(0, 61)}...` : description,
        description,
        businesses: normalizeBusinesses(businesses, phoneCtx),
        voiceId: args.voice_id,
        language: args.language,
        context: args.context?.trim() || undefined,
        ...(args.style?.length ? { style: args.style } : {}),
        recurrence,
        ...(recurrence === "cron" ? { cron: args.cron, timezone: args.timezone } : {}),
        nextRunAt,
        rememberPrevious: recurrence === "cron" && Boolean(args.remember_previous),
        active: true,
        createdAt: now,
        updatedAt: now,
      };
      await putSchedule(schedule);
      return text(
        `Schedule created: ${schedule.scheduleId}\nNext run: ${schedule.nextRunAt}` +
          (schedule.cron ? `\nRecurs: ${schedule.cron} (${schedule.timezone ?? "UTC"})` : ""),
      );
    },
  );

  server.registerTool(
    "list_schedules",
    {
      title: "List schedules",
      description: "The user's scheduled call tasks.",
      inputSchema: {},
    },
    async () => {
      const schedules = await listSchedulesForUser(userId);
      if (!schedules.length) return text("No schedules.");
      return text(
        schedules
          .sort((a, b) => a.nextRunAt.localeCompare(b.nextRunAt))
          .map(
            (s) =>
              `${s.scheduleId} | ${s.active ? "active" : "inactive"} | next ${s.nextRunAt} | ` +
              `${s.recurrence === "cron" ? `cron ${s.cron}` : "once"} | ${s.title}`,
          )
          .join("\n"),
      );
    },
  );

  server.registerTool(
    "delete_schedule",
    {
      title: "Delete a schedule",
      description: "Delete one of the user's scheduled call tasks (ids from list_schedules).",
      inputSchema: { schedule_id: z.string() },
    },
    async (args) => {
      const existing = await getSchedule(userId, args.schedule_id);
      if (!existing) return errText("Schedule not found");
      await deleteSchedule(userId, args.schedule_id);
      return text(`Schedule deleted: ${existing.title}`);
    },
  );

  return server;
}
