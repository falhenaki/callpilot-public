import { CognitoJwtVerifier } from "aws-jwt-verify";
import { getAccount } from "./accounts";
import type { AuthIdentity } from "./auth";
import { UserFacingError } from "./errors";

export class McpAuthError extends UserFacingError {}

// The MCP OAuth flow yields Cognito ACCESS tokens from DCR-minted app clients,
// so two things differ from the web API's gateway authorizer: tokenUse is
// "access" (which also rejects the SPA's ID tokens outright), and clientId is
// explicitly null — registration mints unbounded client ids, and pool
// membership + token_use is the actual trust boundary (only clients we created
// exist in the pool). Module scope so the JWKS cache survives warm invocations.
const verifier = CognitoJwtVerifier.create({
  userPoolId: process.env.USER_POOL_ID ?? "",
  tokenUse: "access",
  clientId: null,
});

/**
 * Verify the bearer token and resolve who is calling. Cognito access tokens
 * carry `sub` but no email, so the email comes from the account row (anyone
 * who has used the product) or, for a first-ever touch, the hosted domain's
 * userinfo endpoint.
 */
export async function authenticateMcp(authHeader: string | undefined): Promise<AuthIdentity> {
  const token = authHeader?.match(/^Bearer (.+)$/i)?.[1];
  if (!token) throw new McpAuthError("Missing bearer token");

  let sub: string;
  try {
    const payload = await verifier.verify(token);
    sub = payload.sub;
  } catch {
    throw new McpAuthError("Invalid or expired token");
  }

  const account = await getAccount(sub);
  if (account) {
    return { userId: sub, email: account.email, name: account.name };
  }

  const userInfo = await fetch(`${process.env.COGNITO_DOMAIN_BASE}/oauth2/userInfo`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!userInfo.ok) throw new McpAuthError("Could not resolve user identity");
  const info = (await userInfo.json()) as { sub?: string; email?: string; name?: string };
  if (!info.email) throw new McpAuthError("Token is missing the email scope");
  return { userId: sub, email: info.email, name: info.name };
}
