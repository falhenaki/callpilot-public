import { createHmac } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  phoneNumberIdFor,
  ProviderCapacityError,
  resolveVoiceForLanguage,
  sipTrunkAvailable,
  startOutboundCall,
  verifyWebhookSignature,
  VOICES,
} from "./elevenlabs";

vi.mock("./secrets", () => ({ getElevenLabsApiKey: async () => "xi-key" }));

const BRIAN = "gPPH6SLdL8XSX6GNJ40G"; // en
const SARA = "AVxixRiQaPENWadYo6VD"; // ar

describe("resolveVoiceForLanguage", () => {
  it("keeps a voice that matches the call language", () => {
    expect(resolveVoiceForLanguage(BRIAN, "en")).toBe(BRIAN);
    expect(resolveVoiceForLanguage(SARA, "ar")).toBe(SARA);
  });

  it("drops a voice whose language does not match the call", () => {
    // The web UI defaults to an English voice; on an Arabic call it must not
    // override the `ar` preset.
    expect(resolveVoiceForLanguage(BRIAN, "ar")).toBeUndefined();
    expect(resolveVoiceForLanguage(SARA, "en")).toBeUndefined();
  });

  it("falls back to the agent default for an unset or unknown voice", () => {
    expect(resolveVoiceForLanguage(undefined, "en")).toBeUndefined();
    expect(resolveVoiceForLanguage("", "en")).toBeUndefined();
    expect(resolveVoiceForLanguage("not-a-real-voice-id", "en")).toBeUndefined();
  });

  it("resolves every curated voice against its own language", () => {
    for (const voice of VOICES) {
      expect(resolveVoiceForLanguage(voice.id, voice.lang)).toBe(voice.id);
    }
  });
});

describe("phoneNumberIdFor", () => {
  beforeEach(() => {
    vi.unstubAllEnvs();
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("returns the number id configured for each provider", () => {
    vi.stubEnv("ELEVENLABS_PHONE_NUMBER_ID", "pn_twilio");
    vi.stubEnv("ELEVENLABS_SIP_PHONE_NUMBER_ID", "pn_sip");
    expect(phoneNumberIdFor("twilio")).toBe("pn_twilio");
    expect(phoneNumberIdFor("sip_trunk")).toBe("pn_sip");
    expect(sipTrunkAvailable()).toBe(true);
  });

  it("returns null when the provider's number is unset or blank", () => {
    vi.stubEnv("ELEVENLABS_PHONE_NUMBER_ID", "");
    vi.stubEnv("ELEVENLABS_SIP_PHONE_NUMBER_ID", undefined);
    expect(phoneNumberIdFor("twilio")).toBeNull();
    expect(phoneNumberIdFor("sip_trunk")).toBeNull();
    expect(sipTrunkAvailable()).toBe(false);
  });

  it("does not fall back to the Twilio number for the SIP trunk", () => {
    // Falling back would silently route a keypad call over a path where DTMF
    // is dropped — the trunk must be configured explicitly.
    vi.stubEnv("ELEVENLABS_PHONE_NUMBER_ID", "pn_twilio");
    vi.stubEnv("ELEVENLABS_SIP_PHONE_NUMBER_ID", undefined);
    expect(phoneNumberIdFor("sip_trunk")).toBeNull();
    expect(sipTrunkAvailable()).toBe(false);
  });
});

describe("verifyWebhookSignature", () => {
  const secret = "whsec_test";
  const body = JSON.stringify({ type: "post_call_transcription", event_timestamp: 1 });

  // The replay window is asserted at its exact edges, so the clock is frozen:
  // deriving `now` from the wall clock would let a slow runner drift a case
  // across the boundary and flake.
  const NOW_MS = Date.parse("2026-08-20T12:00:00.000Z");
  const now = Math.floor(NOW_MS / 1000);
  const WINDOW_SECS = 30 * 60;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW_MS);
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  function sign(rawBody: string, timestamp: number, withSecret = secret): string {
    const hmac = createHmac("sha256", withSecret).update(`${timestamp}.${rawBody}`).digest("hex");
    return `t=${timestamp},v0=${hmac}`;
  }

  it("accepts a freshly signed payload", () => {
    expect(verifyWebhookSignature(body, sign(body, now), secret)).toBe(true);
  });

  it("tolerates whitespace around the header segments", () => {
    const header = sign(body, now).replace(",", ", ");
    expect(verifyWebhookSignature(body, header, secret)).toBe(true);
  });

  it("rejects a missing or malformed header", () => {
    expect(verifyWebhookSignature(body, undefined, secret)).toBe(false);
    expect(verifyWebhookSignature(body, "", secret)).toBe(false);
    expect(verifyWebhookSignature(body, "garbage", secret)).toBe(false);
    // Timestamp present, signature missing.
    expect(verifyWebhookSignature(body, `t=${now}`, secret)).toBe(false);
    // Signature present, timestamp missing.
    expect(verifyWebhookSignature(body, "v0=deadbeef", secret)).toBe(false);
    // Non-numeric timestamp must not slip through the age check as NaN.
    expect(verifyWebhookSignature(body, sign(body, now).replace(/^t=\d+/, "t=later"), secret)).toBe(
      false,
    );
  });

  it("accepts a timestamp on the last second of the replay window", () => {
    expect(verifyWebhookSignature(body, sign(body, now - WINDOW_SECS), secret)).toBe(true);
    expect(verifyWebhookSignature(body, sign(body, now + WINDOW_SECS), secret)).toBe(true);
  });

  it("rejects a timestamp one second past the replay window", () => {
    expect(verifyWebhookSignature(body, sign(body, now - WINDOW_SECS - 1), secret)).toBe(false);
    // A future timestamp is equally suspect — the age check is absolute.
    expect(verifyWebhookSignature(body, sign(body, now + WINDOW_SECS + 1), secret)).toBe(false);
  });

  it("rejects a plainly stale timestamp", () => {
    expect(verifyWebhookSignature(body, sign(body, now - 24 * 60 * 60), secret)).toBe(false);
  });

  it("rejects a signature made with the wrong secret", () => {
    expect(verifyWebhookSignature(body, sign(body, now, "whsec_other"), secret)).toBe(false);
  });

  it("rejects a payload that was modified after signing", () => {
    const header = sign(body, now);
    expect(verifyWebhookSignature(`${body} `, header, secret)).toBe(false);
  });

  it("rejects a signature of the wrong length without throwing", () => {
    expect(verifyWebhookSignature(body, `t=${now},v0=abc123`, secret)).toBe(false);
  });
});

describe("startOutboundCall error classification", () => {
  const DIAL = { toNumber: "+15550000000", prompt: "p", firstMessage: "hi", provider: "sip_trunk" as const };

  beforeEach(() => {
    vi.stubEnv("ELEVENLABS_AGENT_ID", "agent_1");
    vi.stubEnv("ELEVENLABS_SIP_PHONE_NUMBER_ID", "pn_sip");
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  const respond = (status: number, body: string) =>
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: status < 400, status, text: async () => body }));

  // A rejection for want of a free line is re-queued by the dispatcher, so it
  // must be told apart from a call that can never connect.
  it.each([
    [429, '{"detail":{"status":"too_many_concurrent_requests"}}'],
    [429, "anything at all"],
    [400, '{"detail":"Workspace concurrency limit reached"}'],
    [200, '{"success":false,"message":"SIP 403 User channel limit exceeded D1"}'],
  ])("treats %i %s as a capacity rejection", async (status, body) => {
    respond(status, body);
    await expect(startOutboundCall(DIAL)).rejects.toBeInstanceOf(ProviderCapacityError);
  });

  it.each([
    [400, '{"detail":"Invalid phone number"}'],
    [401, '{"detail":"Invalid API key"}'],
    [200, '{"success":false,"message":"SIP 404 Not Found"}'],
    [200, '{"success":true,"conversation_id":null}'],
  ])("treats %i %s as a genuine failure", async (status, body) => {
    respond(status, body);
    const err = await startOutboundCall(DIAL).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(Error);
    expect(err).not.toBeInstanceOf(ProviderCapacityError);
  });
});
