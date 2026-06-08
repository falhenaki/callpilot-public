import { createHmac, timingSafeEqual } from "node:crypto";

const BASE_URL = "https://api.elevenlabs.io";

/** Voices registered on the agent as override-able. Keep in sync with the agent's supported_voices. */
export const VOICES: { id: string; label: string }[] = [
  { id: "21m00Tcm4TlvDq8ikWAM", label: "Rachel — warm, female" },
  { id: "pNInz6obpgDQGcFmaJgB", label: "Adam — deep, male" },
  { id: "ErXwobaYiN019PkySvjV", label: "Antoni — friendly, male" },
  { id: "EXAVITQu4vr4xnSDxMaL", label: "Bella — soft, female" },
];

export function isValidVoiceId(voiceId: string): boolean {
  return VOICES.some((v) => v.id === voiceId);
}

/** Languages registered on the agent (must match its language_presets). en = default. */
export const LANGUAGES: { code: string; label: string }[] = [
  { code: "en", label: "English" },
  { code: "ar", label: "Arabic" },
  { code: "es", label: "Spanish" },
  { code: "fr", label: "French" },
  { code: "de", label: "German" },
  { code: "hi", label: "Hindi" },
  { code: "zh", label: "Mandarin Chinese" },
  { code: "pt", label: "Portuguese" },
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
