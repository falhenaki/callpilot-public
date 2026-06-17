import type { APIGatewayProxyEventV2WithJWTAuthorizer } from "aws-lambda";

export class UnauthorizedError extends Error {}

export interface AuthIdentity {
  userId: string;
  email: string;
  /** Display name from the Cognito `name` attribute, set at sign-up. */
  name?: string;
}

/**
 * Extract the caller's identity from the API Gateway JWT authorizer claims.
 * The HTTP API JWT authorizer validates the Cognito token before invoking us,
 * so the presence of `sub` is sufficient.
 */
export function getIdentity(event: APIGatewayProxyEventV2WithJWTAuthorizer): AuthIdentity {
  const claims = event.requestContext?.authorizer?.jwt?.claims as
    | Record<string, string | number | boolean | string[]>
    | undefined;
  const userId = claims?.sub;
  if (!userId || typeof userId !== "string") {
    throw new UnauthorizedError("Missing authenticated user");
  }
  const email = typeof claims?.email === "string" ? claims.email : "";
  const name = typeof claims?.name === "string" && claims.name.trim() ? claims.name.trim() : undefined;
  return { userId, email, name };
}
