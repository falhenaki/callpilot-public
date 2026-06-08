import type {
  APIGatewayProxyEventV2WithJWTAuthorizer,
  APIGatewayProxyResultV2,
} from "aws-lambda";
import { getOrCreateAccount, updateProfile } from "../lib/accounts";
import { getIdentity, UnauthorizedError } from "../lib/auth";
import { badRequest, json, parseBody, serverError, unauthorized } from "../lib/http";

interface ProfileRequest {
  name?: string;
  callbackNumber?: string;
  knowledge?: string;
}

const PHONE_RE = /^\+[1-9]\d{6,14}$/; // E.164

/** PUT /me/profile — set the customer name + callback number used on calls. */
export async function handler(
  event: APIGatewayProxyEventV2WithJWTAuthorizer,
): Promise<APIGatewayProxyResultV2> {
  try {
    const { userId, email } = getIdentity(event);

    let body: ProfileRequest;
    try {
      body = parseBody<ProfileRequest>(event.body, event.isBase64Encoded);
    } catch {
      return badRequest("Invalid JSON body");
    }

    const name = body.name?.trim() || undefined;
    const callbackNumber = body.callbackNumber?.trim() || undefined;
    const knowledge = body.knowledge?.trim() || undefined;
    if (name && name.length > 100) return badRequest("Name is too long");
    if (knowledge && knowledge.length > 6000) return badRequest("Knowledge text is too long (max 6000 chars)");
    if (callbackNumber && !PHONE_RE.test(callbackNumber)) {
      return badRequest("Callback number must be in international format, e.g. +14155551234");
    }

    await getOrCreateAccount(userId, email);
    await updateProfile(userId, { name, callbackNumber, knowledge });
    return json(200, {
      name: name ?? null,
      callbackNumber: callbackNumber ?? null,
      knowledge: knowledge ?? null,
    });
  } catch (err) {
    if (err instanceof UnauthorizedError) return unauthorized();
    return serverError(err);
  }
}
