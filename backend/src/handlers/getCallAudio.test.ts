import type { APIGatewayProxyEventV2WithJWTAuthorizer } from "aws-lambda";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CallNotFoundError } from "../lib/cancel";
import { RecordingNotReadyError } from "../lib/recordings";
import { TaskForbiddenError } from "../lib/taskRead";
import { handler } from "./getCallAudio";

const { getRecordingLink } = vi.hoisted(() => ({ getRecordingLink: vi.fn() }));

vi.mock("../lib/recordings", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../lib/recordings")>()),
  getRecordingLink,
}));

function event(): APIGatewayProxyEventV2WithJWTAuthorizer {
  return {
    pathParameters: { taskId: "task-1", callId: "call-1" },
    requestContext: { authorizer: { jwt: { claims: { sub: "user-1" }, scopes: [] } } },
  } as unknown as APIGatewayProxyEventV2WithJWTAuthorizer;
}

afterEach(() => {
  vi.resetAllMocks();
});

describe("GET /tasks/{taskId}/calls/{callId}/audio", () => {
  it("returns a presigned link as JSON, never the mp3 bytes", async () => {
    // The old handler base64'd the mp3 into the response body; past Lambda's
    // 6 MB response cap that failed as a bare API Gateway 500.
    const link = {
      url: "https://s3.example/signed",
      expiresAt: "2026-09-15T00:15:00.000Z",
      bytes: 9 * 1024 * 1024,
      contentType: "audio/mpeg",
    };
    getRecordingLink.mockResolvedValue(link);

    const res = (await handler(event())) as { statusCode: number; body: string; isBase64Encoded?: boolean };

    expect(getRecordingLink).toHaveBeenCalledWith("user-1", "task-1", "call-1", "inline");
    expect(res.statusCode).toBe(200);
    expect(res.isBase64Encoded).toBeFalsy();
    expect(JSON.parse(res.body)).toEqual(link);
    expect(res.body.length).toBeLessThan(1024);
  });

  it("maps a missing or pending recording to 404 with its message", async () => {
    getRecordingLink.mockRejectedValue(new RecordingNotReadyError("Recording not available yet — try again in a minute"));
    const res = (await handler(event())) as { statusCode: number; body: string };
    expect(res.statusCode).toBe(404);
    expect(JSON.parse(res.body).error).toMatch(/try again/);

    getRecordingLink.mockRejectedValue(new CallNotFoundError("Call not found"));
    expect(((await handler(event())) as { statusCode: number }).statusCode).toBe(404);
  });

  it("maps another user's task to 403", async () => {
    getRecordingLink.mockRejectedValue(new TaskForbiddenError("This task belongs to another account"));
    expect(((await handler(event())) as { statusCode: number }).statusCode).toBe(403);
  });

  it("hides unexpected failures behind the generic 500", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    getRecordingLink.mockRejectedValue(new Error("ElevenLabs get audio failed (502)"));
    const res = (await handler(event())) as { statusCode: number; body: string };
    expect(res.statusCode).toBe(500);
    expect(res.body).not.toContain("ElevenLabs");
  });
});
