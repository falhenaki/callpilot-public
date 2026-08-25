import { randomUUID } from "node:crypto";
import { InvokeCommand, LambdaClient } from "@aws-sdk/client-lambda";
import { getOrCreateAccount, maxBusinessesPerTask, secondsRemaining } from "./accounts";
import { putCall, putTask } from "./ddb";
import { isValidLanguage, resolveVoiceForLanguage } from "./elevenlabs";
import { isEuRegulatedNumber } from "./compliance";
import { UserFacingError } from "./errors";
import { CALL_STYLE_TOGGLES, type Business, type Call, type CallStyleToggle, type Task } from "./types";

const lambda = new LambdaClient({});
const MIN_SECONDS = 60;

export class QuotaError extends UserFacingError {}
/** A requested feature requires a higher plan (mapped to HTTP 402). */
export class FeatureError extends UserFacingError {}

export interface CreateTaskInput {
  userId: string;
  email: string;
  /** Display name from the Cognito sign-up attribute; seeds the account profile. */
  name?: string;
  description: string;
  businesses: Business[];
  voiceId?: string;
  language?: string;
  context?: string;
  style?: CallStyleToggle[];
  /** User-set spend cap for this task, in seconds. */
  budgetSecs?: number;
  scheduleId?: string;
  previousCallsContext?: string;
}

/**
 * Create a task + its pending calls and kick off planning (which auto-launches
 * the calls). Shared by the HTTP create handler and the scheduler. Throws
 * QuotaError if the account is out of minutes.
 */
export async function createAndPlanTask(input: CreateTaskInput): Promise<Task> {
  const account = await getOrCreateAccount(input.userId, input.email, input.name);
  // No plan, no calls — the 2 free trial calls are unlocked by registering for a
  // plan (Starter checkout puts the card on file and starts the free trial), not
  // before. A brand-new account is tier "none" until it has been through checkout.
  if (!account.comped && account.tier === "none") {
    throw new QuotaError("Choose a plan to start calling — your free calls are included.");
  }
  if (!account.comped && secondsRemaining(account) < MIN_SECONDS) {
    throw new QuotaError("Out of call minutes");
  }
  // Calling multiple numbers with one prompt is gated by plan (Free/Starter 1,
  // Pro up to 5, Scale up to 10).
  const maxBiz = maxBusinessesPerTask(account);
  if (input.businesses.length > maxBiz) {
    throw new FeatureError(
      maxBiz === 1
        ? "Calling multiple numbers with one prompt is a Pro feature. Upgrade to call several places at once, or call a single number on your current plan."
        : `Your plan can call up to ${maxBiz} numbers in one task — upgrade for more, or remove a few.`,
    );
  }

  const language = input.language && isValidLanguage(input.language) ? input.language : "en";
  // Only keep a voice that exists and matches the language; otherwise the
  // language default applies (agent default for en, `ar` preset for ar).
  const voiceId = resolveVoiceForLanguage(input.voiceId, language);
  // Keep only recognized toggles, de-duplicated.
  const styleSet = new Set(
    (input.style ?? []).filter((s): s is CallStyleToggle => CALL_STYLE_TOGGLES.includes(s)),
  );
  // Compliance (enforced server-side, regardless of what the client sent): the
  // EU AI Act requires AI disclosure on calls to EU/EEA numbers. If any
  // destination is EU/EEA, force the `disclose` toggle on — a client cannot
  // strip it by omitting it from the request.
  if (input.businesses.some((b) => isEuRegulatedNumber(b.phoneNumber))) {
    styleSet.add("disclose");
  }
  const style = styleSet.size ? [...styleSet] : undefined;

  const now = new Date().toISOString();
  const task: Task = {
    taskId: randomUUID(),
    userId: input.userId,
    title: input.description.length > 64 ? `${input.description.slice(0, 61)}...` : input.description,
    description: input.description,
    status: "planning",
    ...(voiceId ? { voiceId } : {}),
    language,
    ...(input.context ? { context: input.context } : {}),
    ...(style?.length ? { style } : {}),
    ...(input.budgetSecs ? { budgetSecs: input.budgetSecs } : {}),
    ...(input.scheduleId ? { scheduleId: input.scheduleId } : {}),
    ...(input.previousCallsContext ? { previousCallsContext: input.previousCallsContext } : {}),
    createdAt: now,
    updatedAt: now,
  };
  await putTask(task);

  await Promise.all(
    input.businesses.map((b) => {
      const call: Call = {
        taskId: task.taskId,
        callId: randomUUID(),
        businessName: b.name,
        phoneNumber: b.phoneNumber,
        status: "pending",
        createdAt: now,
        updatedAt: now,
      };
      return putCall(call);
    }),
  );

  await lambda.send(
    new InvokeCommand({
      FunctionName: process.env.PLAN_FUNCTION_NAME,
      InvocationType: "Event",
      Payload: JSON.stringify({ taskId: task.taskId }),
    }),
  );
  return task;
}
