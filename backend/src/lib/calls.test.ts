import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { chooseProvider } from "./calls";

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

  it("always takes the SIP trunk — the only path where keypad presses land", () => {
    expect(chooseProvider()).toBe("sip_trunk");
    expect(console.warn).not.toHaveBeenCalled();
  });

  it("falls back to Twilio when the SIP trunk is not configured", () => {
    vi.stubEnv("ELEVENLABS_SIP_PHONE_NUMBER_ID", undefined);
    expect(chooseProvider()).toBe("twilio");
    expect(console.warn).toHaveBeenCalledWith(expect.stringContaining("no SIP trunk configured"));
  });

  it("treats an empty trunk id as unconfigured", () => {
    vi.stubEnv("ELEVENLABS_SIP_PHONE_NUMBER_ID", "");
    expect(chooseProvider()).toBe("twilio");
  });
});
