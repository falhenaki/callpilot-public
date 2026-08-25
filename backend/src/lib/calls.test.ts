import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { chooseProvider } from "./calls";
import type { CallPlan, Task } from "./types";

const plan = (expectsPhoneMenu?: boolean): CallPlan => ({
  title: "Book a table",
  objective: "Reserve a table for four",
  questions: [],
  agentPrompt: "Call {{business_name}}",
  firstMessage: "Hi, this is a call for {{business_name}}",
  ...(expectsPhoneMenu === undefined ? {} : { expectsPhoneMenu }),
});

const task = (overrides: Partial<Task> = {}): Task => ({
  taskId: "t1",
  userId: "u1",
  title: "Book a table",
  description: "Book a table for four",
  status: "ready",
  plan: plan(false),
  createdAt: "2026-08-01T00:00:00.000Z",
  updatedAt: "2026-08-01T00:00:00.000Z",
  ...overrides,
});

describe("chooseProvider", () => {
  beforeEach(() => {
    // The SIP trunk is configured unless a test says otherwise.
    vi.stubEnv("ELEVENLABS_SIP_PHONE_NUMBER_ID", "pn_sip");
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("stays on Twilio when no phone menu is expected", () => {
    expect(chooseProvider(task(), 600)).toBe("twilio");
    expect(chooseProvider(task({ plan: plan(undefined) }), undefined)).toBe("twilio");
    // A task that was never planned has no menu expectation either.
    expect(chooseProvider(task({ plan: undefined }), undefined)).toBe("twilio");
  });

  it("falls back to Twilio when the SIP trunk is not configured", () => {
    vi.stubEnv("ELEVENLABS_SIP_PHONE_NUMBER_ID", undefined);
    expect(chooseProvider(task({ plan: plan(true) }), undefined)).toBe("twilio");
    expect(console.warn).toHaveBeenCalledWith(expect.stringContaining("no SIP trunk is"));
  });

  it("falls back to Twilio when a full-length call is unaffordable", () => {
    // A trunk call cannot be hung up mid-flight, so a sub-cap budget would be
    // unenforceable — overspending is the worse failure.
    expect(chooseProvider(task({ plan: plan(true) }), 599)).toBe("twilio");
    expect(chooseProvider(task({ plan: plan(true) }), 0)).toBe("twilio");
    expect(console.warn).toHaveBeenCalledWith(expect.stringContaining("under the 600s cap"));
  });

  it("takes the SIP trunk when a menu is expected and a full call is affordable", () => {
    // undefined budget = comped account, so the 600s cap is always affordable.
    expect(chooseProvider(task({ plan: plan(true) }), undefined)).toBe("sip_trunk");
    expect(chooseProvider(task({ plan: plan(true) }), 600)).toBe("sip_trunk");
    expect(chooseProvider(task({ plan: plan(true) }), 1200)).toBe("sip_trunk");
    expect(console.warn).not.toHaveBeenCalled();
  });
});
