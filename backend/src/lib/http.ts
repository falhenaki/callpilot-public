import type { APIGatewayProxyResultV2 } from "aws-lambda";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "*",
  "Access-Control-Allow-Methods": "*",
};

export function json(statusCode: number, body: unknown): APIGatewayProxyResultV2 {
  return {
    statusCode,
    headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  };
}

export function badRequest(message: string): APIGatewayProxyResultV2 {
  return json(400, { error: message });
}

export function notFound(message = "Not found"): APIGatewayProxyResultV2 {
  return json(404, { error: message });
}

export function unauthorized(message = "Unauthorized"): APIGatewayProxyResultV2 {
  return json(401, { error: message });
}

export function forbidden(message = "Forbidden"): APIGatewayProxyResultV2 {
  return json(403, { error: message });
}

/** 402 — used when the caller is out of call quota / has no subscription. */
export function paymentRequired(message: string): APIGatewayProxyResultV2 {
  return json(402, { error: message });
}

export function serverError(err: unknown): APIGatewayProxyResultV2 {
  console.error(err);
  const message = err instanceof Error ? err.message : "Internal server error";
  return json(500, { error: message });
}

export function parseBody<T>(body: string | undefined, isBase64Encoded?: boolean): T {
  if (!body) throw new Error("Missing request body");
  const raw = isBase64Encoded ? Buffer.from(body, "base64").toString("utf8") : body;
  return JSON.parse(raw) as T;
}
