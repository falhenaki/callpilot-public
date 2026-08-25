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

/**
 * The only body a 500 ever returns. Upstream failures carry vendor payloads,
 * request ids, agent/phone-number ids and which env var is unset — detail that
 * helps whoever reads the logs and nobody else — so the error is logged in full
 * (CloudWatch, where the OpsMonitoring log-error filter picks it up) and the
 * caller gets this instead. Messages meant for the user are raised as
 * `UserFacingError` and returned by the handler's own catch, not from here.
 */
const GENERIC_ERROR = "Something went wrong. Please try again.";

export function serverError(err: unknown): APIGatewayProxyResultV2 {
  console.error(err);
  return json(500, { error: GENERIC_ERROR });
}

export function parseBody<T>(body: string | undefined, isBase64Encoded?: boolean): T {
  if (!body) throw new Error("Missing request body");
  const raw = isBase64Encoded ? Buffer.from(body, "base64").toString("utf8") : body;
  return JSON.parse(raw) as T;
}
