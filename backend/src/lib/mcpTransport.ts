import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import type { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from "aws-lambda";

/**
 * Bridge an API Gateway v2 event into the MCP SDK's Streamable HTTP transport.
 *
 * Uses the SDK's web-standard transport (fetch Request in, Response out), which
 * maps 1:1 onto a Lambda proxy event — no Node http server involved. The
 * transport runs stateless (no session ids, JSON responses instead of SSE) with
 * a fresh server per invocation, so the whole exchange is one buffered
 * request/response pair. Isolated here so a future SDK v2 migration touches
 * only this file.
 */
export async function handleMcpEvent(
  event: APIGatewayProxyEventV2,
  server: McpServer,
): Promise<APIGatewayProxyStructuredResultV2> {
  const method = event.requestContext.http.method;
  // Stateless tools-only server: no SSE stream to GET, no session to DELETE.
  // Answering 405 here (allowed by the spec) also avoids the transport opening
  // an SSE stream whose body would never end inside a buffered Lambda response.
  if (method !== "POST") {
    return {
      statusCode: 405,
      headers: { "Content-Type": "application/json", Allow: "POST" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        error: { code: -32000, message: "Method not allowed." },
        id: null,
      }),
    };
  }
  const url =
    `https://${event.requestContext.domainName}${event.rawPath}` +
    (event.rawQueryString ? `?${event.rawQueryString}` : "");
  const headers = new Headers();
  for (const [k, v] of Object.entries(event.headers ?? {})) {
    if (v !== undefined) headers.set(k, v);
  }
  const body =
    event.body !== undefined
      ? event.isBase64Encoded
        ? Buffer.from(event.body, "base64")
        : event.body
      : undefined;

  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });
  await server.connect(transport);
  try {
    const response = await transport.handleRequest(new Request(url, { method, headers, body }));
    const responseHeaders: Record<string, string> = {};
    response.headers.forEach((v, k) => {
      responseHeaders[k] = v;
    });
    return {
      statusCode: response.status,
      headers: responseHeaders,
      body: await response.text(),
    };
  } finally {
    // Fresh server + transport per invocation; don't leak across warm starts.
    await transport.close().catch(() => undefined);
  }
}
