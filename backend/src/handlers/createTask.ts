import type {
  APIGatewayProxyEventV2WithJWTAuthorizer,
  APIGatewayProxyResultV2,
} from "aws-lambda";
import { getAccount } from "../lib/accounts";
import { getIdentity, UnauthorizedError } from "../lib/auth";
import { badRequest, json, parseBody, paymentRequired, serverError, unauthorized } from "../lib/http";
import { defaultCountries, isE164, normalizePhone, type PhoneContext } from "../lib/phone";
import { createAndPlanTask, FeatureError, QuotaError } from "../lib/taskCreation";
import type { Business, CallStyleToggle } from "../lib/types";

export { defaultCountries, normalizePhone };

interface CreateTaskRequest {
  description?: string;
  businesses?: Business[];
  voiceId?: string;
  language?: string;
  context?: string;
  budgetMinutes?: number;
  style?: CallStyleToggle[];
}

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

    // A number written without a country code is placed against the call
    // language (Arabic calls are Saudi) and the account's own callback number,
    // so both have to reach the normalizer — and the same context has to be
    // used for the stored copy. Read-only: createAndPlanTask creates the
    // account if it doesn't exist yet.
    const account = await getAccount(identity.userId);
    const phoneCtx: PhoneContext = {
      language: body.language,
      callbackNumber: account?.callbackNumber,
    };
    const error = validateTaskInput(body, phoneCtx);
    if (error) return badRequest(error);

    try {
      const task = await createAndPlanTask({
        userId: identity.userId,
        email: identity.email,
        name: identity.name,
        description: body.description!.trim(),
        businesses: normalizeBusinesses(body.businesses!, phoneCtx),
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

export function normalizeBusinesses(input: Business[], ctx?: PhoneContext): Business[] {
  const countries = defaultCountries(ctx);
  return (input ?? [])
    .map((b) => ({
      name: b.name?.trim() ?? "",
      phoneNumber: normalizePhone(b.phoneNumber ?? "", countries),
    }))
    .filter((b) => b.name || b.phoneNumber);
}

/** Returns an error string if the task input is invalid, else null. */
export function validateTaskInput(
  body: { description?: string; businesses?: Business[] },
  ctx?: PhoneContext,
): string | null {
  const description = body.description?.trim();
  const businesses = normalizeBusinesses(body.businesses ?? [], ctx);
  if (!description) return "description is required";
  if (businesses.length === 0) return "At least one business is required";
  if (businesses.length > 10) return "At most 10 businesses per task";
  for (const b of businesses) {
    if (!b.name) return "Every business needs a name";
    if (!isE164(b.phoneNumber)) {
      return (
        `Invalid phone number for "${b.name}" — include the country code, ` +
        `e.g. +14155551234 (US) or +966551234567 (Saudi Arabia)`
      );
    }
  }
  return null;
}
