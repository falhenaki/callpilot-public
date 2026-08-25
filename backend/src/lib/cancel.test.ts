import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cancelCallForUser } from "./cancel";
import type { Call, Task } from "./types";

const { getTask, getCallsForTask, updateCall, updateTaskIfStatus, lambdaSend } = vi.hoisted(() => ({
  getTask: vi.fn(),
  getCallsForTask: vi.fn(),
  updateCall: vi.fn(),
  updateTaskIfStatus: vi.fn(),
  lambdaSend: vi.fn(),
}));

vi.mock("./ddb", () => ({ getTask, getCallsForTask, updateCall, updateTaskIfStatus }));
// The Twilio auth token now comes from SSM at runtime, not the environment, so
// stub the fetch rather than let the test reach for a real parameter.
vi.mock("./secrets", () => ({ getTwilioAuthToken: async () => "tok" }));
vi.mock("@aws-sdk/client-lambda", () => ({
  LambdaClient: class {
    send = lambdaSend;
  },
  InvokeCommand: class {
    constructor(public input: unknown) {}
  },
}));

const USER = "user-1";
const TASK = { taskId: "task-1", userId: USER, status: "calling" } as Task;

function liveCall(over: Partial<Call>): Call {
  return {
    taskId: TASK.taskId,
    callId: "call-1",
    businessName: "Joe's Pizza",
    phoneNumber: "+14155551234",
    status: "calling",
    ...over,
  } as Call;
}

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  vi.stubEnv("TWILIO_ACCOUNT_SID", "AC123");
  vi.stubEnv("REPORT_FUNCTION_NAME", "report-fn");
  getTask.mockResolvedValue(TASK);
  updateTaskIfStatus.mockResolvedValue(true);
  fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 200, text: async () => "" });
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("cancelCallForUser", () => {
  it("hangs up a Twilio call and marks it cancelled", async () => {
    const call = liveCall({ callSid: "CA999", provider: "twilio" });
    getCallsForTask
      .mockResolvedValueOnce([call])
      .mockResolvedValueOnce([{ ...call, status: "failed" }]);

    const result = await cancelCallForUser(USER, TASK.taskId, call.callId);

    expect(result).toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledOnce();
    expect(fetchMock.mock.calls[0]?.[0]).toContain("/Calls/CA999.json");
    expect(updateCall).toHaveBeenCalledWith(TASK.taskId, call.callId, {
      status: "failed",
      error: "Cancelled by you.",
    });
    // Last in-flight call ended, so the report starts.
    expect(updateTaskIfStatus).toHaveBeenCalledWith(TASK.taskId, "calling", {
      status: "generating_report",
    });
    expect(lambdaSend).toHaveBeenCalledOnce();
  });

  it("leaves a SIP-trunk call untouched and explains why", async () => {
    const call = liveCall({ callSid: "sip-call-abc", provider: "sip_trunk" });
    getCallsForTask.mockResolvedValue([call]);
    vi.spyOn(console, "warn").mockImplementation(() => {});

    const result = await cancelCallForUser(USER, TASK.taskId, call.callId);

    expect(result.ok).toBe(true);
    expect(result.hangupUnsupported).toBe(true);
    expect(result.message).toMatch(/SIP trunk/);
    // No Twilio request against a SIP call id, and the call stays `calling` so
    // the sweeper keeps watching it and the report does not start early.
    expect(fetchMock).not.toHaveBeenCalled();
    expect(updateCall).not.toHaveBeenCalled();
    expect(updateTaskIfStatus).not.toHaveBeenCalled();
    expect(lambdaSend).not.toHaveBeenCalled();
  });

  it("treats a call with no provider recorded as Twilio", async () => {
    const call = liveCall({ callSid: "CA111" });
    getCallsForTask.mockResolvedValue([call]);

    const result = await cancelCallForUser(USER, TASK.taskId, call.callId);

    expect(result.hangupUnsupported).toBeUndefined();
    expect(fetchMock.mock.calls[0]?.[0]).toContain("/Calls/CA111.json");
    expect(updateCall).toHaveBeenCalledOnce();
  });

  it("still marks the call cancelled when the Twilio hangup errors", async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 500, text: async () => "boom" });
    const call = liveCall({ callSid: "CA222", provider: "twilio" });
    getCallsForTask.mockResolvedValue([call]);
    vi.spyOn(console, "error").mockImplementation(() => {});

    await expect(cancelCallForUser(USER, TASK.taskId, call.callId)).resolves.toEqual({ ok: true });
    expect(updateCall).toHaveBeenCalledOnce();
  });

  it("reports a call that already ended without hanging anything up", async () => {
    getCallsForTask.mockResolvedValue([liveCall({ status: "completed", callSid: "CA333" })]);

    const result = await cancelCallForUser(USER, TASK.taskId, "call-1");

    expect(result).toEqual({ ok: true, alreadyEnded: true });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(updateCall).not.toHaveBeenCalled();
  });
});
