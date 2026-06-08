import type {
  APIGatewayProxyEventV2WithJWTAuthorizer,
  APIGatewayProxyResultV2,
} from "aws-lambda";
import { getIdentity, UnauthorizedError } from "../lib/auth";
import { getCallsForTask, getTask } from "../lib/ddb";
import { getConversationAudio } from "../lib/elevenlabs";
import { badRequest, forbidden, notFound, serverError, unauthorized } from "../lib/http";

/**
 * GET /tasks/{taskId}/calls/{callId}/audio — stream the call recording (mp3)
 * from ElevenLabs to the owner. Returned as a binary (base64) response;
 * API Gateway HTTP API decodes it back to audio for the browser.
 */
export async function handler(
  event: APIGatewayProxyEventV2WithJWTAuthorizer,
): Promise<APIGatewayProxyResultV2> {
  try {
    const { userId } = getIdentity(event);
    const taskId = event.pathParameters?.taskId;
    const callId = event.pathParameters?.callId;
    if (!taskId || !callId) return badRequest("taskId and callId are required");

    const task = await getTask(taskId);
    if (!task) return notFound("Task not found");
    if (task.userId !== userId) return forbidden("This task belongs to another account");

    const call = (await getCallsForTask(taskId)).find((c) => c.callId === callId);
    if (!call || !call.conversationId) return notFound("No recording for this call");

    const audio = await getConversationAudio(call.conversationId);
    if (!audio) return notFound("Recording not available yet");

    return {
      statusCode: 200,
      headers: {
        "Content-Type": "audio/mpeg",
        "Access-Control-Allow-Origin": "*",
        "Cache-Control": "private, max-age=3600",
      },
      body: audio.toString("base64"),
      isBase64Encoded: true,
    };
  } catch (err) {
    if (err instanceof UnauthorizedError) return unauthorized();
    return serverError(err);
  }
}
