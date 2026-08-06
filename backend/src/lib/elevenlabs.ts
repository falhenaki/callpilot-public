import { createHmac, timingSafeEqual } from "node:crypto";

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
}

export interface OutboundCallResult {
  conversationId: string;
  callSid: string | null;
}

/**
 * Start an outbound call through ElevenLabs' native Twilio integration.
 * Requires the agent to have prompt + first-message overrides enabled in its
 * Security settings.
 */
export async function startOutboundCall(opts: OutboundCallOptions): Promise<OutboundCallResult> {
  const apiKey = process.env.ELEVENLABS_API_KEY;
  const agentId = process.env.ELEVENLABS_AGENT_ID;
  const phoneNumberId = process.env.ELEVENLABS_PHONE_NUMBER_ID;
  if (!apiKey || !agentId || !phoneNumberId) {
    throw new Error("Missing ELEVENLABS_API_KEY / ELEVENLABS_AGENT_ID / ELEVENLABS_PHONE_NUMBER_ID");
  }

  const res = await fetch(`${BASE_URL}/v1/convai/twilio/outbound-call`, {
    method: "POST",
    headers: { "xi-api-key": apiKey, "Content-Type": "application/json" },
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
    throw new Error(`ElevenLabs outbound call failed (${res.status}): ${text}`);
  }

  const data = JSON.parse(text) as {
    success?: boolean;
    message?: string;
    conversation_id?: string | null;
    callSid?: string | null;
  };
  if (data.success === false || !data.conversation_id) {
    throw new Error(`ElevenLabs outbound call rejected: ${data.message ?? text}`);
  }
  return { conversationId: data.conversation_id, callSid: data.callSid ?? null };
}

/**
 * Hang up an in-progress call via the Twilio API (used by the budget monitor to
 * end calls that exceed the user's remaining minutes). Best-effort.
 */
export async function hangupTwilioCall(callSid: string): Promise<void> {
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  if (!sid || !token) throw new Error("Missing TWILIO_ACCOUNT_SID / TWILIO_AUTH_TOKEN");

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
  transcript: { role: "agent" | "user"; message: string }[];
  summary?: string;
  durationSecs?: number;
}

/**
 * Fetch a conversation's current state from ElevenLabs. Used to reconcile calls
 * that are still marked "calling" (polling fallback for the post-call webhook).
 */
export async function getConversation(conversationId: string): Promise<ConversationResult | null> {
  const apiKey = process.env.ELEVENLABS_API_KEY;
  if (!apiKey) throw new Error("Missing ELEVENLABS_API_KEY");

  const res = await fetch(`${BASE_URL}/v1/convai/conversations/${conversationId}`, {
    headers: { "xi-api-key": apiKey },
  });
  if (res.status === 404) return null;
  const text = await res.text();
  if (!res.ok) throw new Error(`ElevenLabs get conversation failed (${res.status}): ${text}`);

  const data = JSON.parse(text) as {
    status?: string;
    transcript?: { role?: string; message?: string | null }[];
    metadata?: { call_duration_secs?: number; accepted_time_unix_secs?: number | null };
    analysis?: { transcript_summary?: string } | null;
  };

  // Conversation lifecycle: initiated → in-progress → processing → done | failed.
  // An unanswered call sits in "initiated" indefinitely (never connected).
  const status = data.status ?? "";
  const transcript = (data.transcript ?? [])
    .filter((t) => typeof t.message === "string" && (t.message as string).trim().length > 0)
    .map((t) => ({
      role: t.role === "agent" ? ("agent" as const) : ("user" as const),
      message: t.message as string,
    }));

  const connected =
    transcript.length > 0 ||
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
  const apiKey = process.env.ELEVENLABS_API_KEY;
  if (!apiKey) throw new Error("Missing ELEVENLABS_API_KEY");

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
