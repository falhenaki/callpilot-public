import { S3ServiceException } from "@aws-sdk/client-s3";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getRecordingLink, RecordingNotReadyError } from "./recordings";
import { TaskForbiddenError } from "./taskRead";
import { CallNotFoundError } from "./cancel";
import type { Call, Task } from "./types";

const { getTask, getCallsForTask, getConversationAudio, s3Send, getSignedUrl } = vi.hoisted(() => ({
  getTask: vi.fn(),
  getCallsForTask: vi.fn(),
  getConversationAudio: vi.fn(),
  s3Send: vi.fn(),
  getSignedUrl: vi.fn(),
}));

vi.mock("./ddb", () => ({ getTask, getCallsForTask }));
vi.mock("./elevenlabs", () => ({ getConversationAudio }));
vi.mock("@aws-sdk/s3-request-presigner", () => ({ getSignedUrl }));
vi.mock("@aws-sdk/client-s3", () => {
  class Cmd {
    constructor(public input: Record<string, unknown>) {}
  }
  class S3ServiceException extends Error {
    constructor(opts: { name: string; message: string }) {
      super(opts.message);
      this.name = opts.name;
    }
  }
  return {
    S3Client: class {
      send = s3Send;
    },
    S3ServiceException,
    HeadObjectCommand: class extends Cmd {},
    PutObjectCommand: class extends Cmd {},
    GetObjectCommand: class extends Cmd {},
  };
});

const USER = "user-1";
const TASK = { taskId: "task-1", userId: USER, status: "completed" } as Task;

function call(over: Partial<Call>): Call {
  return {
    taskId: TASK.taskId,
    callId: "call-1",
    businessName: "Joe's Pizza",
    phoneNumber: "+14155551234",
    status: "completed",
    conversationId: "conv-1",
    ...over,
  } as Call;
}

/** HeadObject miss the way the SDK raises it. */
function notFound() {
  return new S3ServiceException({ name: "NotFound", message: "no", $fault: "client", $metadata: {} });
}

beforeEach(() => {
  vi.stubEnv("RECORDINGS_BUCKET", "recordings-bucket");
  getTask.mockResolvedValue(TASK);
  getSignedUrl.mockResolvedValue("https://s3.example/signed");
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetAllMocks();
});

describe("getRecordingLink", () => {
  it("copies the mp3 from ElevenLabs on a cache miss and returns a signed link", async () => {
    getCallsForTask.mockResolvedValue([call({})]);
    s3Send.mockRejectedValueOnce(notFound()).mockResolvedValueOnce({});
    getConversationAudio.mockResolvedValue(Buffer.alloc(2048));

    const link = await getRecordingLink(USER, TASK.taskId, "call-1");

    expect(link.url).toBe("https://s3.example/signed");
    expect(link.bytes).toBe(2048);
    expect(getConversationAudio).toHaveBeenCalledWith("conv-1");
    const put = s3Send.mock.calls[1]?.[0].input;
    expect(put).toMatchObject({
      Bucket: "recordings-bucket",
      Key: `recordings/${USER}/${TASK.taskId}/call-1.mp3`,
      ContentType: "audio/mpeg",
    });
    expect(getSignedUrl).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        input: expect.objectContaining({
          Key: `recordings/${USER}/${TASK.taskId}/call-1.mp3`,
          ResponseContentDisposition: 'attachment; filename="call-call-1.mp3"',
        }),
      }),
      { expiresIn: 15 * 60 },
    );
  });

  it("signs an inline link for the web player", async () => {
    getCallsForTask.mockResolvedValue([call({})]);
    s3Send.mockResolvedValueOnce({ ContentLength: 4096 });

    await getRecordingLink(USER, TASK.taskId, "call-1", "inline");

    expect(getSignedUrl).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        input: expect.objectContaining({ ResponseContentDisposition: 'inline; filename="call-call-1.mp3"' }),
      }),
      { expiresIn: 15 * 60 },
    );
  });

  it("propagates a non-404 S3 error instead of treating it as a miss", async () => {
    getCallsForTask.mockResolvedValue([call({})]);
    s3Send.mockRejectedValueOnce(
      new S3ServiceException({ name: "AccessDenied", message: "denied", $fault: "client", $metadata: {} }),
    );
    await expect(getRecordingLink(USER, TASK.taskId, "call-1")).rejects.toThrow("denied");
    expect(getConversationAudio).not.toHaveBeenCalled();
  });

  it("reports a call that never produced a conversation", async () => {
    getCallsForTask.mockResolvedValue([call({ conversationId: undefined })]);
    await expect(getRecordingLink(USER, TASK.taskId, "call-1")).rejects.toBeInstanceOf(
      RecordingNotReadyError,
    );
    expect(s3Send).not.toHaveBeenCalled();
  });

  it("serves a cached copy without touching ElevenLabs", async () => {
    getCallsForTask.mockResolvedValue([call({})]);
    s3Send.mockResolvedValueOnce({ ContentLength: 4096 });

    const link = await getRecordingLink(USER, TASK.taskId, "call-1");

    expect(link.bytes).toBe(4096);
    expect(getConversationAudio).not.toHaveBeenCalled();
    expect(s3Send).toHaveBeenCalledTimes(1);
  });

  it("rejects another user's task", async () => {
    getTask.mockResolvedValue({ ...TASK, userId: "someone-else" });
    await expect(getRecordingLink(USER, TASK.taskId, "call-1")).rejects.toBeInstanceOf(
      TaskForbiddenError,
    );
    expect(s3Send).not.toHaveBeenCalled();
  });

  it("rejects an unknown call id", async () => {
    getCallsForTask.mockResolvedValue([call({})]);
    await expect(getRecordingLink(USER, TASK.taskId, "nope")).rejects.toBeInstanceOf(
      CallNotFoundError,
    );
  });

  it("refuses while the call is still live", async () => {
    getCallsForTask.mockResolvedValue([call({ status: "calling" })]);
    await expect(getRecordingLink(USER, TASK.taskId, "call-1")).rejects.toBeInstanceOf(
      RecordingNotReadyError,
    );
    expect(s3Send).not.toHaveBeenCalled();
  });

  it("asks for a retry when a fresh call's recording is not posted yet", async () => {
    getCallsForTask.mockResolvedValue([call({ updatedAt: new Date().toISOString() })]);
    s3Send.mockRejectedValueOnce(notFound());
    getConversationAudio.mockResolvedValue(null);
    await expect(getRecordingLink(USER, TASK.taskId, "call-1")).rejects.toThrow(/try again/);
  });

  it("reports an old call's missing recording as gone, not pending", async () => {
    const twoDaysAgo = new Date(Date.now() - 2 * 24 * 3600 * 1000).toISOString();
    getCallsForTask.mockResolvedValue([call({ updatedAt: twoDaysAgo })]);
    s3Send.mockRejectedValueOnce(notFound());
    getConversationAudio.mockResolvedValue(null);
    await expect(getRecordingLink(USER, TASK.taskId, "call-1")).rejects.toThrow(/no longer available/);
  });
});
