import { createHmac, timingSafeEqual } from "node:crypto";
import { getElevenLabsApiKey, getTwilioAuthToken } from "./secrets";
import { hasSpeech, mapTranscript, type RawTranscriptTurn } from "./transcript";
import type { TranscriptTurn } from "./types";

const BASE_URL = "https://api.elevenlabs.io";

/**
 * Curated voices, all present in the ElevenLabs workspace. Defaults when no
 * voice is picked: English calls use the agent's default voice (Brian); Arabic
 * calls use the agent's `ar` language preset (Sara). An explicitly chosen voice
 * is passed as a per-call `tts.voice_id` override, which replaces the default /
 * preset voice. Keep in sync with the agent config.
 */
export const VOICES: { id: string; label: string; lang: "en" | "ar" }[] = [
  { id: "gPPH6SLdL8XSX6GNJ40G", label: "Brian — English, male (natural, default)", lang: "en" },
  { id: "4m3xt3xfssayzO1e9shv", label: "Pete — English, male (warm, laid-back Southern)", lang: "en" },
  { id: "56AoDkrOh6qfVPDXZ7Pt", label: "Cassidy — English, female (crisp, direct, clear)", lang: "en" },
  { id: "aMSt68OGf4xUZAnLpTU8", label: "Juniper — English, female (grounded, professional)", lang: "en" },
  { id: "DODLEQrClDo8wCz460ld", label: "Lauren — English, female (warm, comforting, soft)", lang: "en" },
  { id: "EST9Ui6982FZPSi7gCHi", label: "Elise — English, female (warm, natural, engaging)", lang: "en" },
  { id: "g6xIsTj2HwM6VR4iXFCw", label: "Jessica — English, female (chatty, friendly, articulate)", lang: "en" },
  { id: "kdmDKE6EkgrWrrykO9Qt", label: "Alexandra — English, female (youthful, conversational, down-to-earth)", lang: "en" },
  { id: "OYTbf65OHHFELVut7v2H", label: "Hope — English, female (natural, clear, calm)", lang: "en" },
  { id: "DXFkLCBUTmvXpp2QwZjA", label: "Eryn — English, female (calm customer-service assistant)", lang: "en" },
  { id: "gJx1vCzNCD1EQHT212Ls", label: "Ava — English, female (eager, helpful, support-flow)", lang: "en" },
  { id: "MClEFoImJXBTgLwdLI5n", label: "Ivy — English, female (sophisticated, articulate)", lang: "en" },
  { id: "exsUS4vynmxd379XN4yO", label: "Blondie — English, female (British, warm, relaxed)", lang: "en" },
  { id: "56bWURjYFHyYyVf490Dp", label: "Emma — English, female (Australian, warm, sweet)", lang: "en" },
  { id: "4O1sYUnmtThcBoSBrri7", label: "Maya — English, female (Indian accent, cheerful, upbeat)", lang: "en" },
  { id: "vZzlAds9NzvLsFSWp0qk", label: "Maria — English, female (soft, calm, gentle)", lang: "en" },
  { id: "1SM7GgM6IMuvQlz2BwM3", label: "Mark — English, male (casual, relaxed, light)", lang: "en" },
  { id: "s3TPKV1kjDlVtZbl4Ksh", label: "Adam — English, male (engaging, friendly, bright)", lang: "en" },
  { id: "DMyrgzQFny3JI1Y1paM5", label: "Donovan — English, male (articulate, strong, deep)", lang: "en" },
  { id: "sB7vwSCyX0tQmU24cW2C", label: "Jon — English, male (natural authority, assistant-style)", lang: "en" },
  { id: "scOwDtmlUjD3prqpp97I", label: "Sam — English, male (support agent, pleasant)", lang: "en" },
  { id: "xKhbyU7E3bC6T89Kn26c", label: "Spencer — English, male (intelligent, kind, calm)", lang: "en" },
  { id: "vBKc2FfBKJfcZNyEt1n6", label: "Finn — English, male (youthful, eager, energetic)", lang: "en" },
  { id: "c6SfcYrb2t09NHXiT80T", label: "Jarnathan — English, male (confident, versatile)", lang: "en" },
  { id: "Fahco4VZzobUeiPqni1S", label: "Archer — English, male (British, calm, conversational)", lang: "en" },
  { id: "mZ8K1MPRiT5wDQaasg3i", label: "Alexander — English, male (British, polished, studio-clear)", lang: "en" },
  { id: "0lp4RIz96WD1RUtvEu3Q", label: "Joe — English, male (British, gentle, wise, older)", lang: "en" },
  { id: "AVxixRiQaPENWadYo6VD", label: "Sara — Saudi Arabic, female (default for Arabic)", lang: "ar" },
  { id: "8KMBeKnOSHXjLqGuWsAE", label: "Sultan — Saudi Arabic, male (warm, wise)", lang: "ar" },
  { id: "MI88rOZjXbH22N8KHXUo", label: "Ali — Saudi Arabic, male (calm, deep)", lang: "ar" },
  { id: "LCDnCIYLTaVg7otERNkl", label: "Mohammad — Saudi Arabic, male (calm, clear)", lang: "ar" },
  { id: "aMmeBf0lzDYlouyfqNjh", label: "Maryam — Saudi Arabic, female (calm, warm)", lang: "ar" },
  { id: "3GgICclK01zog9nyLmX1", label: "Hanan — Gulf Arabic, female (polished, commanding)", lang: "ar" },
  { id: "ZBf5V86GjdTx6Sdsex5C", label: "Samira — Gulf Arabic, female (rich, commanding)", lang: "ar" },
  { id: "isQLuoVuANx6FjDxyasX", label: "Noura — Gulf Arabic, female (soft, polished)", lang: "ar" },
  { id: "ulJ49j1YlxrYnPoj5o12", label: "Lama — Gulf Arabic, female (soft, emotional)", lang: "ar" },
];

export function isValidVoiceId(voiceId: string): boolean {
  return VOICES.some((v) => v.id === voiceId);
}

/**
 * Resolve the effective per-call voice override for a task: the chosen voice
 * must exist AND match the call language, otherwise fall back to the language's
 * default (undefined → agent default for en, `ar` preset for ar). This is what
 * keeps a stale/mismatched client selection (e.g. the web UI's default English
 * voice on an Arabic call) from overriding the Arabic preset.
 */
export function resolveVoiceForLanguage(
  voiceId: string | undefined,
  language: string,
): string | undefined {
  if (!voiceId) return undefined;
  const voice = VOICES.find((v) => v.id === voiceId);
  return voice && voice.lang === language ? voice.id : undefined;
}

/**
 * Languages the app supports (must match the agent's language_presets). en =
 * default (Mark voice); ar uses the Saudi `ar` preset (Sara voice). Limited to
 * en/ar so every language + voice can be quality-checked.
 */
export const LANGUAGES: { code: string; label: string }[] = [
  { code: "en", label: "English" },
  { code: "ar", label: "Arabic" },
];

export function isValidLanguage(code: string): boolean {
  return LANGUAGES.some((l) => l.code === code);
}

export function languageLabel(code: string): string {
  return LANGUAGES.find((l) => l.code === code)?.label ?? "English";
}

/**
 * Which telephony path a call goes out on.
 *
 * `twilio` is ElevenLabs' native Twilio integration — our default, and the
 * number users see. `sip_trunk` is the Telnyx trunk, which exists for one
 * reason: **DTMF only works there.** On Twilio Native, keypad presses never
 * reach the far end — `play_keypad_touch_tone` returns `play_dtmf_success`
 * while the IVR sits unresponsive (A/B verified 2026-08-17; see
 * internal notes). ElevenLabs' own docs say out-of-band DTMF
 * "will be ignored for Twilio Native integration calls", and the in-band
 * fallback produces no audible tones either, so a phone menu is unnavigable
 * on Twilio at any setting.
 */
export type TelephonyProvider = "twilio" | "sip_trunk";

/** The phone-number id to dial from for a given provider, or null if unconfigured. */
export function phoneNumberIdFor(provider: TelephonyProvider): string | null {
  const id =
    provider === "sip_trunk"
      ? process.env.ELEVENLABS_SIP_PHONE_NUMBER_ID
      : process.env.ELEVENLABS_PHONE_NUMBER_ID;
  return id || null;
}

/** True when a SIP-trunk number is configured and keypad-capable calls are possible. */
export function sipTrunkAvailable(): boolean {
  return phoneNumberIdFor("sip_trunk") !== null;
}

export interface OutboundCallOptions {
  toNumber: string;
  /** Per-call system prompt override (business name already substituted). */
  prompt: string;
  /** Per-call first-message override. */
  firstMessage: string;
  /** Optional voice override; falls back to the agent's default when omitted. */
  voiceId?: string;
  /** ISO language code (e.g. "ar"); defaults to the agent's English. */
  language?: string;
  /** Telephony path to dial out on. Defaults to `twilio`. */
  provider?: TelephonyProvider;
}

export interface OutboundCallResult {
  conversationId: string;
  /**
   * Provider call identifier. Twilio returns a hangup-capable `CA…` SID; the
   * SIP trunk returns a `sip_call_id` that no API of ours can hang up — see
   * `endLiveCall`.
   */
  callSid: string | null;
  provider: TelephonyProvider;
}

/**
 * Raised when the provider turns a dial away for lack of capacity (its
 * concurrency / channel limit) rather than because of the call itself. The
 * caller re-queues such a call instead of failing it.
 */
export class ProviderCapacityError extends Error {}

// ElevenLabs' workspace concurrency limit and Telnyx's "403 User channel limit
// exceeded" both surface through the outbound-call response. The exact wording
// ElevenLabs relays is not documented, so this matches the family of phrases
// rather than one string — see internal notes.
const CAPACITY_PATTERN = /concurren|channel limit|too many (calls|requests)|rate.?limit|capacity/i;

function outboundCallError(message: string, httpStatus?: number): Error {
  return httpStatus === 429 || CAPACITY_PATTERN.test(message)
    ? new ProviderCapacityError(message)
    : new Error(message);
}

// Long enough for a slow dial, short enough that a hung request cannot hold a
// slot (and the webhook Lambda that may be dispatching) hostage.
const OUTBOUND_CALL_TIMEOUT_MS = 15_000;

/**
 * Start an outbound call through ElevenLabs. Requires the agent to have prompt
 * + first-message overrides enabled in its Security settings.
 *
 * Twilio and the SIP trunk are different endpoints with different response
 * shapes, so the provider is resolved here rather than by the caller.
 */
export async function startOutboundCall(opts: OutboundCallOptions): Promise<OutboundCallResult> {
  const provider = opts.provider ?? "twilio";
  const agentId = process.env.ELEVENLABS_AGENT_ID;
  const phoneNumberId = phoneNumberIdFor(provider);
  if (!agentId || !phoneNumberId) {
    const idVar =
      provider === "sip_trunk" ? "ELEVENLABS_SIP_PHONE_NUMBER_ID" : "ELEVENLABS_PHONE_NUMBER_ID";
    throw new Error(`Missing ELEVENLABS_AGENT_ID / ${idVar}`);
  }
  const apiKey = await getElevenLabsApiKey();

  const path =
    provider === "sip_trunk" ? "/v1/convai/sip-trunk/outbound-call" : "/v1/convai/twilio/outbound-call";

  const res = await fetch(`${BASE_URL}${path}`, {
    method: "POST",
    headers: { "xi-api-key": apiKey, "Content-Type": "application/json" },
    signal: AbortSignal.timeout(OUTBOUND_CALL_TIMEOUT_MS),
    body: JSON.stringify({
      agent_id: agentId,
      agent_phone_number_id: phoneNumberId,
      to_number: opts.toNumber,
      conversation_initiation_client_data: {
        conversation_config_override: {
          agent: {
            prompt: { prompt: opts.prompt },
            first_message: opts.firstMessage,
            ...(opts.language && opts.language !== "en" ? { language: opts.language } : {}),
          },
          ...(opts.voiceId ? { tts: { voice_id: opts.voiceId } } : {}),
        },
      },
    }),
  });

  const text = await res.text();
  if (!res.ok) {
    throw outboundCallError(`ElevenLabs outbound call failed (${res.status}): ${text}`, res.status);
  }

  const data = JSON.parse(text) as {
    success?: boolean;
    message?: string;
    conversation_id?: string | null;
    /** Twilio native integration. */
    callSid?: string | null;
    /** SIP trunk. */
    sip_call_id?: string | null;
  };
  if (data.success === false || !data.conversation_id) {
    throw outboundCallError(`ElevenLabs outbound call rejected: ${data.message ?? text}`);
  }
  return {
    conversationId: data.conversation_id,
    callSid: (provider === "sip_trunk" ? data.sip_call_id : data.callSid) ?? null,
    provider,
  };
}

/** Raised when a live call cannot be ended because its provider offers no hangup path. */
export class HangupUnsupportedError extends Error {}

/**
 * End an in-progress call (used by the budget monitor to stop calls that exceed
 * the user's remaining minutes).
 *
 * Only Twilio calls can be ended: ElevenLabs exposes no API to terminate a
 * conversation (remote control over the monitoring socket is enterprise-only),
 * and the SIP trunk returns a SIP call id rather than a Telnyx call-control id,
 * so there is nothing to hang up against. Telnyx's hangup API only accepts a
 * call-control id, which a plain SIP trunk connection never produces.
 *
 * Since every call now takes the trunk (see `chooseProvider`), this throws on
 * the normal path: both the budget sweeper and the user's Cancel button must
 * handle `HangupUnsupportedError` and let the call run to the agent's 600s cap.
 * Throwing is still right — a silent no-op would look like a successful hangup.
 * The agent's own `end_call` tool is unaffected and ends trunk calls normally.
 */
export async function endLiveCall(
  callSid: string,
  provider: TelephonyProvider = "twilio",
): Promise<void> {
  if (provider === "sip_trunk") {
    throw new HangupUnsupportedError(
      `Cannot hang up SIP-trunk call ${callSid}: no provider hangup API. ` +
        "The call will stop at the agent's max_duration_seconds cap.",
    );
  }
  await hangupTwilioCall(callSid);
}

/**
 * Hang up an in-progress call via the Twilio API. Best-effort.
 */
export async function hangupTwilioCall(callSid: string): Promise<void> {
  const sid = process.env.TWILIO_ACCOUNT_SID;
  if (!sid) throw new Error("Missing TWILIO_ACCOUNT_SID");
  const token = await getTwilioAuthToken();

  const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Calls/${callSid}.json`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${Buffer.from(`${sid}:${token}`).toString("base64")}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: "Status=completed",
  });
  // 404 = call already ended; treat as success.
  if (!res.ok && res.status !== 404) {
    throw new Error(`Twilio hangup failed (${res.status}): ${await res.text()}`);
  }
}

export interface ConversationResult {
  /** Raw ElevenLabs conversation status (initiated | in-progress | processing | done | failed). */
  status: string;
  /** True once the call has reached a terminal state (done or failed). */
  terminal: boolean;
  failed: boolean;
  /** True if the call actually connected (was answered / produced conversation). */
  connected: boolean;
  /** Spoken turns AND the agent's tool calls (keypad presses, end_call, …). */
  transcript: TranscriptTurn[];
  summary?: string;
  durationSecs?: number;
}

/**
 * Fetch a conversation's current state from ElevenLabs. Used to reconcile calls
 * that are still marked "calling" (polling fallback for the post-call webhook).
 */
export async function getConversation(conversationId: string): Promise<ConversationResult | null> {
  const apiKey = await getElevenLabsApiKey();

  const res = await fetch(`${BASE_URL}/v1/convai/conversations/${conversationId}`, {
    headers: { "xi-api-key": apiKey },
  });
  if (res.status === 404) return null;
  const text = await res.text();
  if (!res.ok) throw new Error(`ElevenLabs get conversation failed (${res.status}): ${text}`);

  const data = JSON.parse(text) as {
    status?: string;
    transcript?: RawTranscriptTurn[];
    metadata?: { call_duration_secs?: number; accepted_time_unix_secs?: number | null };
    analysis?: { transcript_summary?: string } | null;
  };

  // Conversation lifecycle: initiated → in-progress → processing → done | failed.
  // An unanswered call sits in "initiated" indefinitely (never connected).
  const status = data.status ?? "";
  // Keeps tool-call turns (message: null) — they carry every action the agent took.
  const transcript = mapTranscript(data.transcript);

  // Gated on SPEECH, not on turn count: the transcript now also carries
  // action-only turns, and a tool turn on an unanswered call (voicemail
  // detection, end_call) must not read as "somebody picked up".
  const connected =
    hasSpeech(transcript) ||
    status === "in-progress" ||
    status === "processing" ||
    status === "done" ||
    Boolean(data.metadata?.accepted_time_unix_secs);

  return {
    status,
    terminal: status === "done" || status === "failed",
    failed: status === "failed",
    connected,
    transcript,
    summary: data.analysis?.transcript_summary ?? undefined,
    durationSecs: data.metadata?.call_duration_secs ?? undefined,
  };
}

/** Download the recorded audio (mp3) for a conversation, or null if absent. */
export async function getConversationAudio(conversationId: string): Promise<Buffer | null> {
  const apiKey = await getElevenLabsApiKey();

  const res = await fetch(`${BASE_URL}/v1/convai/conversations/${conversationId}/audio`, {
    headers: { "xi-api-key": apiKey },
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`ElevenLabs get audio failed (${res.status})`);
  return Buffer.from(await res.arrayBuffer());
}

/**
 * Verify the `elevenlabs-signature` header on post-call webhooks.
 * Format: `t=<unix-seconds>,v0=<hex hmac-sha256 of "<t>.<rawBody>">`.
 */
export function verifyWebhookSignature(
  rawBody: string,
  signatureHeader: string | undefined,
  secret: string,
): boolean {
  if (!signatureHeader) return false;

  const parts = new Map<string, string>();
  for (const segment of signatureHeader.split(",")) {
    const idx = segment.indexOf("=");
    if (idx > 0) parts.set(segment.slice(0, idx).trim(), segment.slice(idx + 1).trim());
  }
  const timestamp = parts.get("t");
  const signature = parts.get("v0");
  if (!timestamp || !signature) return false;

  // Reject stale events (> 30 minutes old) to limit replay.
  const ageSeconds = Math.abs(Date.now() / 1000 - Number(timestamp));
  if (!Number.isFinite(ageSeconds) || ageSeconds > 30 * 60) return false;

  const expected = createHmac("sha256", secret).update(`${timestamp}.${rawBody}`).digest("hex");
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(signature, "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}
