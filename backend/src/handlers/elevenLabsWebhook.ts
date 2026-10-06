import { InvokeCommand, LambdaClient } from "@aws-sdk/client-lambda";
import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from "aws-lambda";
import { chargeCall, chargePendingMarker, getAccount } from "../lib/accounts";
import { dispatchQueuedCalls } from "../lib/calls";
import {
  findCallByConversationId,
  getCallsForTask,
  getTask,
  updateCall,
  updateTask,
} from "../lib/ddb";
import { verifyWebhookSignature } from "../lib/elevenlabs";
import { json } from "../lib/http";
import { getElevenLabsWebhookSecret } from "../lib/secrets";
import { hasSpeech, mapTranscript, type RawTranscriptTurn } from "../lib/transcript";
import { TERMINAL_CALL_STATUSES, type TranscriptTurn } from "../lib/types";

const lambda = new LambdaClient({});

// One ended call frees one slot. One attempt — good or bad — also fits the 15s
// dial timeout inside this Lambda's 29s; two would not.
const WEBHOOK_MAX_DIAL_ATTEMPTS = 1;

interface PostCallWebhook {
  type: string;
  data?: {
    conversation_id?: string;
    status?: string;
    transcript?: RawTranscriptTurn[];
    metadata?: { call_duration_secs?: number };
    analysis?: { transcript_summary?: string; call_successful?: string };
  };
}

/**
 * POST /webhooks/elevenlabs — receives post-call transcription events,
 * stores the transcript on the matching call, and triggers report
 * generation once every call in the task has finished.
 */
export async function handler(event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> {
  const rawBody = event.isBase64Encoded
    ? Buffer.from(event.body ?? "", "base64").toString("utf8")
    : (event.body ?? "");

  const secret = await getElevenLabsWebhookSecret();
  const signature = event.headers["elevenlabs-signature"];
  if (!verifyWebhookSignature(rawBody, signature, secret)) {
    console.warn("Webhook signature verification failed");
    return json(401, { error: "Invalid signature" });
  }

  let payload: PostCallWebhook;
  try {
    payload = JSON.parse(rawBody) as PostCallWebhook;
  } catch {
    return json(400, { error: "Invalid JSON" });
  }

  // Ignore other event types (e.g. post_call_audio).
  if (payload.type !== "post_call_transcription" || !payload.data?.conversation_id) {
    return json(200, { ok: true, ignored: true });
  }

  const data = payload.data;
  const call = await findCallByConversationId(data.conversation_id!);
  if (!call) {
    console.warn(`No call found for conversation ${data.conversation_id}`);
    return json(200, { ok: true, ignored: true });
  }

  // Keeps tool-call turns (ElevenLabs sends those with message: null) so the
  // report can see what the agent actually did, not just what it said.
  const transcript: TranscriptTurn[] = mapTranscript(data.transcript);

  const failed = data.status === "failed" || data.analysis?.call_successful === "failure";
  const durationSecs = data.metadata?.call_duration_secs;
  // The account is read before the call is finalized because the finalizing
  // write carries the pending-charge marker.
  const task = await getTask(call.taskId);
  const account = task ? await getAccount(task.userId) : null;
  const comped = account?.comped ?? false;

  // Marking the charge owed on the same write that finalizes the call is what
  // keeps it recoverable: if the deduction below fails (or there's no account
  // record yet), the sweep still sees a call that owes seconds.
  await updateCall(call.taskId, call.callId, {
    status: failed ? "failed" : "completed",
    transcript,
    summary: data.analysis?.transcript_summary,
    durationSecs,
    ...chargePendingMarker(durationSecs, comped),
    ...(failed && !hasSpeech(transcript) ? { error: "Call was not answered or failed" } : {}),
  });

  // Charge the call's billable time exactly once.
  if (task) {
    await chargeCall(task.userId, call.taskId, call.callId, durationSecs, comped);
  }

  // If that was the last outstanding call, generate the report. Read after the
  // update above so this call's own terminal status counts.
  const calls = await getCallsForTask(call.taskId);
  const allDone = calls.every((c) => TERMINAL_CALL_STATUSES.includes(c.status));
  if (task && task.status === "calling" && allDone) {
    await updateTask(call.taskId, { status: "generating_report" });
    await lambda.send(
      new InvokeCommand({
        FunctionName: process.env.REPORT_FUNCTION_NAME,
        InvocationType: "Event",
        Payload: JSON.stringify({ taskId: call.taskId }),
      }),
    );
  }

  // The call that just ended freed a slot (released by the update above), so
  // dial whatever is next in the queue. Capped: this Lambda answers ElevenLabs
  // within 29s, and the sweep picks up anything left within a minute.
  try {
    await dispatchQueuedCalls({ maxAttempts: WEBHOOK_MAX_DIAL_ATTEMPTS });
  } catch (err) {
    console.error("webhook: queue dispatch failed", err);
  }

  return json(200, { ok: true });
}
