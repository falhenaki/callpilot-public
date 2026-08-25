import { randomUUID } from "node:crypto";
import type {
  APIGatewayProxyEventV2WithJWTAuthorizer,
  APIGatewayProxyResultV2,
} from "aws-lambda";
import { canSchedule, getOrCreateAccount } from "../lib/accounts";
import { getIdentity, UnauthorizedError } from "../lib/auth";
import { isValidCron, nextCronRun } from "../lib/cron";
import { putSchedule } from "../lib/ddb";
import { badRequest, json, parseBody, paymentRequired, serverError, unauthorized } from "../lib/http";
import type { PhoneContext } from "../lib/phone";
import { normalizeBusinesses, validateTaskInput } from "./createTask";
import { CALL_STYLE_TOGGLES, type Business, type CallStyleToggle, type Recurrence, type Schedule } from "../lib/types";

interface ScheduleRequest {
  description?: string;
  businesses?: Business[];
  voiceId?: string;
  language?: string;
  context?: string;
  style?: CallStyleToggle[];
  recurrence?: Recurrence;
  cron?: string;
  timezone?: string;
  runAt?: string; // ISO, for one-time
  rememberPrevious?: boolean;
}

/** POST /schedules — create a one-time or recurring (cron) scheduled task. */
export async function handler(
  event: APIGatewayProxyEventV2WithJWTAuthorizer,
): Promise<APIGatewayProxyResultV2> {
  try {
    const { userId, email } = getIdentity(event);

    let body: ScheduleRequest;
    try {
      body = parseBody<ScheduleRequest>(event.body, event.isBase64Encoded);
    } catch {
      return badRequest("Invalid JSON body");
    }

    // Scheduling & recurring calls are a Pro-and-above feature. Free trial and
    // Starter can place calls on demand but not schedule them.
    const account = await getOrCreateAccount(userId, email);
    if (!canSchedule(account)) {
      return paymentRequired(
        "Scheduling and recurring calls are available on Pro and above. Upgrade to automate your calls.",
      );
    }

    // Numbers written without a country code are read against the account's
    // own callback number first, then the call language (Arabic → Saudi).
    const phoneCtx: PhoneContext = {
      language: body.language,
      callbackNumber: account.callbackNumber,
    };
    const taskError = validateTaskInput(body, phoneCtx);
    if (taskError) return badRequest(taskError);

    const recurrence: Recurrence = body.recurrence === "cron" ? "cron" : "once";
    let nextRunAt: string;
    if (recurrence === "cron") {
      if (!body.cron || !isValidCron(body.cron)) {
        return badRequest("A valid cron expression is required for a recurring schedule");
      }
      try {
        nextRunAt = nextCronRun(body.cron, body.timezone);
      } catch {
        return badRequest("Could not compute the next run from that cron expression");
      }
    } else {
      const at = body.runAt ? new Date(body.runAt) : null;
      if (!at || Number.isNaN(at.getTime())) return badRequest("A valid runAt time is required");
      nextRunAt = at.toISOString();
    }

    const description = body.description!.trim();
    const styleToggles = (body.style ?? []).filter((s): s is CallStyleToggle =>
      CALL_STYLE_TOGGLES.includes(s),
    );
    const now = new Date().toISOString();
    const schedule: Schedule = {
      scheduleId: randomUUID(),
      userId,
      title: description.length > 64 ? `${description.slice(0, 61)}...` : description,
      description,
      businesses: normalizeBusinesses(body.businesses!, phoneCtx),
      voiceId: body.voiceId,
      language: body.language,
      context: body.context?.trim() || undefined,
      ...(styleToggles.length ? { style: styleToggles } : {}),
      recurrence,
      ...(recurrence === "cron" ? { cron: body.cron, timezone: body.timezone } : {}),
      nextRunAt,
      rememberPrevious: recurrence === "cron" && Boolean(body.rememberPrevious),
      active: true,
      createdAt: now,
      updatedAt: now,
    };
    await putSchedule(schedule);
    return json(201, schedule);
  } catch (err) {
    if (err instanceof UnauthorizedError) return unauthorized();
    return serverError(err);
  }
}
