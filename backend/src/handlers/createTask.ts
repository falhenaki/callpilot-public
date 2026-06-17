import type {
  APIGatewayProxyEventV2WithJWTAuthorizer,
  APIGatewayProxyResultV2,
} from "aws-lambda";
import { getIdentity, UnauthorizedError } from "../lib/auth";
import { badRequest, json, parseBody, paymentRequired, serverError, unauthorized } from "../lib/http";
import { createAndPlanTask, FeatureError, QuotaError } from "../lib/taskCreation";
import type { Business, CallStyleToggle } from "../lib/types";

interface CreateTaskRequest {
  description?: string;
  businesses?: Business[];
  voiceId?: string;
  language?: string;
  context?: string;
  budgetMinutes?: number;
  style?: CallStyleToggle[];
}

const PHONE_RE = /^\+[1-9]\d{6,14}$/; // E.164

/** POST /tasks — create + plan + auto-launch an immediate task. */
export async function handler(
  event: APIGatewayProxyEventV2WithJWTAuthorizer,
): Promise<APIGatewayProxyResultV2> {
  try {
    let identity;
    try {
      identity = getIdentity(event);
    } catch (e) {
      if (e instanceof UnauthorizedError) return unauthorized();
      throw e;
    }

    let body: CreateTaskRequest;
    try {
      body = parseBody<CreateTaskRequest>(event.body, event.isBase64Encoded);
    } catch {
      return badRequest("Invalid JSON body");
    }

    const error = validateTaskInput(body);
    if (error) return badRequest(error);

    try {
      const task = await createAndPlanTask({
        userId: identity.userId,
        email: identity.email,
        name: identity.name,
        description: body.description!.trim(),
        businesses: normalizeBusinesses(body.businesses!),
        voiceId: body.voiceId,
        language: body.language,
        context: body.context?.trim() || undefined,
        style: body.style,
        budgetSecs:
          typeof body.budgetMinutes === "number" && body.budgetMinutes > 0
            ? Math.round(body.budgetMinutes * 60)
            : undefined,
      });
      return json(201, task);
    } catch (e) {
      if (e instanceof QuotaError) {
        return paymentRequired(
          "You need call minutes to make calls. Choose a plan on the Billing page.",
        );
      }
      if (e instanceof FeatureError) {
        return paymentRequired(e.message);
      }
      throw e;
    }
  } catch (err) {
    return serverError(err);
  }
}

/**
 * Coerce a human-entered phone number into E.164. People (and the intake LLM)
 * write "+1-202-555-0117", "(202) 555-0117", "202.555.0117", etc. — strip the
 * formatting rather than reject it. Bare 10-digit numbers are assumed US/Canada.
 */
export function normalizePhone(raw: string): string {
  const trimmed = (raw ?? "").trim();
  if (!trimmed) return "";
  const digits = trimmed.replace(/\D/g, "");
  if (!digits) return "";
  if (trimmed.startsWith("+")) return `+${digits}`;
  if (digits.length === 10) return `+1${digits}`; // bare NANP number
  return `+${digits}`;
}

export function normalizeBusinesses(input: Business[]): Business[] {
  return (input ?? [])
    .map((b) => ({ name: b.name?.trim() ?? "", phoneNumber: normalizePhone(b.phoneNumber ?? "") }))
    .filter((b) => b.name || b.phoneNumber);
}

/** Returns an error string if the task input is invalid, else null. */
export function validateTaskInput(body: { description?: string; businesses?: Business[] }): string | null {
  const description = body.description?.trim();
  const businesses = normalizeBusinesses(body.businesses ?? []);
  if (!description) return "description is required";
  if (businesses.length === 0) return "At least one business is required";
  if (businesses.length > 10) return "At most 10 businesses per task";
  for (const b of businesses) {
    if (!b.name) return "Every business needs a name";
    if (!PHONE_RE.test(b.phoneNumber)) {
      return `Invalid phone number for "${b.name}" — use E.164 format, e.g. +14155551234`;
    }
  }
  return null;
}
