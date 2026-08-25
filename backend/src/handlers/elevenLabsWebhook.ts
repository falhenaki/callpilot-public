import { InvokeCommand, LambdaClient } from "@aws-sdk/client-lambda";
import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from "aws-lambda";
import { chargeCall, getAccount } from "../lib/accounts";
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
  await updateCall(call.taskId, call.callId, {
    status: failed ? "failed" : "completed",
    transcript,
    summary: data.analysis?.transcript_summary,
    durationSecs,
    ...(failed && !hasSpeech(transcript) ? { error: "Call was not answered or failed" } : {}),
  });

  const [task, calls] = await Promise.all([getTask(call.taskId), getCallsForTask(call.taskId)]);

  // Charge the call's billable time exactly once.
  if (task && durationSecs) {
    const account = await getAccount(task.userId);
    // No account record means we can't tell comped from billable — charging
    // would upsert a phantom account and burn the once-only guard, so leave the
    // call uncharged and let the reconciler try again.
    if (account) {
      await chargeCall(task.userId, call.taskId, call.callId, durationSecs, account.comped);
    } else {
      console.warn(`webhook: no account for ${task.userId}; call ${call.callId} left uncharged`);
    }
  }

  // If that was the last outstanding call, generate the report.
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

  return json(200, { ok: true });
}
