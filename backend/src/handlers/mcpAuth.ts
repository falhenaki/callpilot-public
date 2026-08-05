import { createHash } from "node:crypto";
import {
  CognitoIdentityProviderClient,
  CreateUserPoolClientCommand,
} from "@aws-sdk/client-cognito-identity-provider";
import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from "aws-lambda";
import { getDcrClient, incrementDcrCount, putDcrClient } from "../lib/dcr";
import { json, notFound, parseBody, serverError } from "../lib/http";

/**
 * OAuth discovery + dynamic client registration for the MCP endpoint.
 *
 * Cognito is the actual authorization server, but its metadata is unusable for
 * MCP clients as-is: the pool's openid-configuration has no
 * `registration_endpoint` and doesn't advertise PKCE, both of which the MCP
 * spec requires clients to check. So this Lambda serves:
 *
 *   GET  /.well-known/oauth-protected-resource[/mcp]   RFC 9728 (who guards /mcp)
 *   GET  /.well-known/oauth-authorization-server[/…]   RFC 8414, pointing at the
 *   GET  /.well-known/openid-configuration             Cognito hosted domain
 *   POST /oauth/register                               RFC 7591 → CreateUserPoolClient
 */

const cognito = new CognitoIdentityProviderClient({});

/** Hosts allowed as https redirect targets (subdomains included). */
const DEFAULT_REDIRECT_HOSTS =
  "claude.ai,claude.com,chatgpt.com,chat.openai.com,cursor.com,vscode.dev,windsurf.com";

/** Lifetime cap on minted clients — tripwire, not a scaling plan. */
const MAX_DCR_CLIENTS = 500;

const SCOPES = ["openid", "email", "profile"];

interface RegistrationRequest {
  redirect_uris?: string[];
  client_name?: string;
  grant_types?: string[];
  response_types?: string[];
  token_endpoint_auth_method?: string;
  scope?: string;
}

export async function handler(event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> {
  const path = event.rawPath;
  const method = event.requestContext.http.method;
  const apiBase = `https://${event.requestContext.domainName}`;

  try {
    if (method === "GET" && path.startsWith("/.well-known/oauth-protected-resource")) {
      return json(200, protectedResourceMetadata(apiBase));
    }
    if (
      method === "GET" &&
      (path.startsWith("/.well-known/oauth-authorization-server") ||
        path === "/.well-known/openid-configuration")
    ) {
      return json(200, authorizationServerMetadata(apiBase));
    }
    if (method === "POST" && path === "/oauth/register") {
      return await register(event);
    }
    return notFound();
  } catch (err) {
    return serverError(err);
  }
}

function protectedResourceMetadata(apiBase: string) {
  return {
    resource: `${apiBase}/mcp`,
    authorization_servers: [apiBase],
    bearer_methods_supported: ["header"],
    scopes_supported: SCOPES,
    resource_name: "CallPilot",
    resource_documentation: "https://callpilot.example.com",
  };
}

function authorizationServerMetadata(apiBase: string) {
  const cognitoDomain = process.env.COGNITO_DOMAIN_BASE ?? "";
  const region = process.env.AWS_REGION ?? "us-east-1";
  const userPoolId = process.env.USER_POOL_ID ?? "";
  return {
    // The issuer is where this document is discovered, not the Cognito issuer:
    // strict RFC 8414 clients require the two to match. Only our own resource
    // server ever validates the token's real `iss` (the Cognito pool URL).
    issuer: apiBase,
    authorization_endpoint: `${cognitoDomain}/oauth2/authorize`,
    token_endpoint: `${cognitoDomain}/oauth2/token`,
    userinfo_endpoint: `${cognitoDomain}/oauth2/userInfo`,
    jwks_uri: `https://cognito-idp.${region}.amazonaws.com/${userPoolId}/.well-known/jwks.json`,
    registration_endpoint: `${apiBase}/oauth/register`,
    response_types_supported: ["code"],
    grant_types_supported: ["authorization_code", "refresh_token"],
    code_challenge_methods_supported: ["S256"],
    token_endpoint_auth_methods_supported: ["none"],
    scopes_supported: SCOPES,
    subject_types_supported: ["public"],
    id_token_signing_alg_values_supported: ["RS256"],
  };
}

function isAllowedRedirect(raw: string): boolean {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return false;
  }
  // Cognito itself only permits http for loopback addresses (Claude Code,
  // MCP Inspector); everything else must be https on an allowlisted host.
  if (url.protocol === "http:") {
    return url.hostname === "localhost" || url.hostname === "127.0.0.1";
  }
  if (url.protocol !== "https:") return false;
  const hosts = (process.env.MCP_REDIRECT_HOSTS || DEFAULT_REDIRECT_HOSTS)
    .split(",")
    .map((h) => h.trim().toLowerCase())
    .filter(Boolean);
  return hosts.some((h) => url.hostname === h || url.hostname.endsWith(`.${h}`));
}

async function register(event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> {
  let body: RegistrationRequest;
  try {
    body = parseBody<RegistrationRequest>(event.body, event.isBase64Encoded);
  } catch {
    return json(400, { error: "invalid_client_metadata", error_description: "Body must be JSON" });
  }

  const redirectUris = body.redirect_uris ?? [];
  if (redirectUris.length === 0 || redirectUris.length > 10) {
    return json(400, {
      error: "invalid_redirect_uri",
      error_description: "redirect_uris must contain 1-10 entries",
    });
  }
  const rejected = redirectUris.filter((u) => !isAllowedRedirect(u));
  if (rejected.length > 0) {
    return json(400, {
      error: "invalid_redirect_uri",
      error_description: `Redirect URI not allowed: ${rejected[0]}`,
    });
  }

  // Connectors re-register on every install — identical requests reuse the
  // already-minted client instead of growing the user pool.
  const clientName = (body.client_name ?? "").slice(0, 100);
  const fingerprint = createHash("sha256")
    .update(JSON.stringify([clientName, ...[...redirectUris].sort()]))
    .digest("hex");
  const existing = await getDcrClient(fingerprint);
  if (existing) return json(201, toRegistrationResponse(existing));

  if (!(await incrementDcrCount(MAX_DCR_CLIENTS))) {
    return json(429, {
      error: "invalid_client_metadata",
      error_description: "Registration limit reached — contact support@callpilot.example.com",
    });
  }

  const safeName = clientName.replace(/[^\w -]/g, "").slice(0, 40) || "client";
  const out = await cognito.send(
    new CreateUserPoolClientCommand({
      UserPoolId: process.env.USER_POOL_ID,
      ClientName: `mcp-dcr-${safeName}-${fingerprint.slice(0, 8)}`,
      GenerateSecret: false,
      AllowedOAuthFlows: ["code"],
      AllowedOAuthFlowsUserPoolClient: true,
      AllowedOAuthScopes: SCOPES,
      CallbackURLs: redirectUris,
      SupportedIdentityProviders: ["COGNITO"],
      ExplicitAuthFlows: ["ALLOW_REFRESH_TOKEN_AUTH"],
      PreventUserExistenceErrors: "ENABLED",
      AccessTokenValidity: 8,
      IdTokenValidity: 8,
      RefreshTokenValidity: 30,
      TokenValidityUnits: { AccessToken: "hours", IdToken: "hours", RefreshToken: "days" },
    }),
  );
  const clientId = out.UserPoolClient?.ClientId;
  if (!clientId) throw new Error("Cognito returned no client id");

  const record = {
    fingerprint,
    clientId,
    clientName: clientName || undefined,
    redirectUris,
    createdAt: new Date().toISOString(),
  };
  await putDcrClient(record);
  return json(201, toRegistrationResponse(record));
}

function toRegistrationResponse(client: {
  clientId: string;
  clientName?: string;
  redirectUris: string[];
  createdAt: string;
}) {
  return {
    client_id: client.clientId,
    client_id_issued_at: Math.floor(new Date(client.createdAt).getTime() / 1000),
    redirect_uris: client.redirectUris,
    token_endpoint_auth_method: "none",
    grant_types: ["authorization_code", "refresh_token"],
    response_types: ["code"],
    scope: SCOPES.join(" "),
    ...(client.clientName ? { client_name: client.clientName } : {}),
  };
}
