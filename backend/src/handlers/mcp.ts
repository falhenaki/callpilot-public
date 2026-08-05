import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from "aws-lambda";
import { authenticateMcp, McpAuthError } from "../lib/mcpAuth";
import { buildMcpServer } from "../lib/mcpTools";
import { handleMcpEvent } from "../lib/mcpTransport";
import { serverError } from "../lib/http";

/**
 * POST/GET/DELETE /mcp — the MCP endpoint (Streamable HTTP, stateless).
 *
 * No gateway authorizer on purpose: the MCP spec requires an unauthenticated
 * request to get a 401 whose WWW-Authenticate header points at the protected-
 * resource metadata (that's how clients discover the OAuth flow), and Cognito
 * access tokens from DCR-minted clients wouldn't pass the web authorizer's
 * audience check anyway. Verification happens in-Lambda instead.
 */
export async function handler(event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> {
  try {
    let identity;
    try {
      identity = await authenticateMcp(event.headers?.authorization);
    } catch (err) {
      const message = err instanceof McpAuthError ? err.message : "Unauthorized";
      const prm = `https://${event.requestContext.domainName}/.well-known/oauth-protected-resource/mcp`;
      return {
        statusCode: 401,
        headers: {
          "WWW-Authenticate": `Bearer error="invalid_token", error_description="${message}", resource_metadata="${prm}"`,
          "Content-Type": "application/json",
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Headers": "*",
        },
        body: JSON.stringify({ error: "invalid_token", error_description: message }),
      };
    }

    return await handleMcpEvent(event, buildMcpServer(identity));
  } catch (err) {
    return serverError(err);
  }
}
