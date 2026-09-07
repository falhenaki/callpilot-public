import {
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
  S3ServiceException,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { CallNotFoundError } from "./cancel";
import { getCallsForTask, getTask } from "./ddb";
import { getConversationAudio } from "./elevenlabs";
import { TaskForbiddenError, TaskNotFoundError } from "./taskRead";
import { TERMINAL_CALL_STATUSES } from "./types";

const s3 = new S3Client({});

/** How long a minted download link stays valid. */
export const RECORDING_URL_TTL_SECS = 15 * 60;

/** After this long past the call's last update, a missing recording is gone for good. */
const RECORDING_GRACE_MS = 60 * 60 * 1000;

export class RecordingNotReadyError extends Error {}

export interface RecordingLink {
  url: string;
  expiresAt: string;
  bytes: number;
  contentType: "audio/mpeg";
}

function bucket(): string {
  const name = process.env.RECORDINGS_BUCKET;
  if (!name) throw new Error("Missing RECORDINGS_BUCKET");
  return name;
}

const objectKey = (userId: string, taskId: string, callId: string) =>
  `recordings/${userId}/${taskId}/${callId}.mp3`;

async function headObject(key: string): Promise<number | null> {
  try {
    const head = await s3.send(new HeadObjectCommand({ Bucket: bucket(), Key: key }));
    return head.ContentLength ?? 0;
  } catch (err) {
    if (
      err instanceof S3ServiceException &&
      (err.name === "NotFound" || err.$metadata?.httpStatusCode === 404)
    ) {
      return null;
    }
    throw err;
  }
}

/**
 * Owner-checked, short-lived download link for a finished call's recording,
 * used by the MCP get_call_recording tool. MCP access tokens can't pass the
 * web routes' gateway authorizer, so instead of pointing agents at
 * GET /tasks/{taskId}/calls/{callId}/audio we copy the mp3 from ElevenLabs
 * into a private bucket (once) and hand back a presigned S3 URL. Callers need
 * the ElevenLabs key param and RECORDINGS_BUCKET in their environment.
 */
export async function getRecordingLink(
  userId: string,
  taskId: string,
  callId: string,
): Promise<RecordingLink> {
  const task = await getTask(taskId);
  if (!task) throw new TaskNotFoundError("Task not found");
  if (task.userId !== userId) throw new TaskForbiddenError("This task belongs to another account");

  const call = (await getCallsForTask(taskId)).find((c) => c.callId === callId);
  if (!call) throw new CallNotFoundError("Call not found");
  if (!TERMINAL_CALL_STATUSES.includes(call.status)) {
    throw new RecordingNotReadyError("The call is still in progress — recordings exist only for finished calls");
  }
  if (!call.conversationId) throw new RecordingNotReadyError("No recording exists for this call");

  const key = objectKey(userId, taskId, callId);
  let bytes = await headObject(key);
  if (bytes === null) {
    const audio = await getConversationAudio(call.conversationId);
    if (!audio) {
      // ElevenLabs posts the audio shortly after the call ends; a miss on an
      // old call means their retention (or ours) has lapsed, not "not yet".
      const endedAgoMs = Date.now() - Date.parse(call.updatedAt);
      throw new RecordingNotReadyError(
        endedAgoMs > RECORDING_GRACE_MS
          ? "Recording is no longer available for this call"
          : "Recording not available yet — try again in a minute",
      );
    }
    await s3.send(
      new PutObjectCommand({
        Bucket: bucket(),
        Key: key,
        Body: audio,
        ContentType: "audio/mpeg",
      }),
    );
    bytes = audio.byteLength;
  }

  const url = await getSignedUrl(
    s3,
    new GetObjectCommand({
      Bucket: bucket(),
      Key: key,
      ResponseContentType: "audio/mpeg",
      ResponseContentDisposition: `attachment; filename="call-${callId}.mp3"`,
    }),
    { expiresIn: RECORDING_URL_TTL_SECS },
  );
  return {
    url,
    expiresAt: new Date(Date.now() + RECORDING_URL_TTL_SECS * 1000).toISOString(),
    bytes,
    contentType: "audio/mpeg",
  };
}
