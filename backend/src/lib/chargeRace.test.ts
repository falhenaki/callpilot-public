import type { APIGatewayProxyEventV2 } from "aws-lambda";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Account } from "./accounts";
import type { Call, Task } from "./types";

/**
 * The reconciler (browser poll / sweepCalls) and the ElevenLabs post-call
 * webhook race to finish the same call. These tests drive the two real call
 * sites against one shared `charged` guard, in both orders, and assert the
 * account sees exactly one charge at the same billable amount either way.
 */

const h = vi.hoisted(() => ({
  send: vi.fn(),
  charged: new Set<string>(),
  increments: [] as number[],
  account: null as Account | null,
  getConversation: vi.fn(),
}));

vi.mock("@aws-sdk/client-dynamodb", () => ({ DynamoDBClient: class {} }));
vi.mock("@aws-sdk/lib-dynamodb", () => {
  class FakeCommand {
    constructor(public input: Record<string, unknown>) {}
  }
  return {
    DynamoDBDocumentClient: { from: () => ({ send: h.send }) },
    GetCommand: FakeCommand,
    QueryCommand: FakeCommand,
    UpdateCommand: FakeCommand,
  };
});
vi.mock("@aws-sdk/client-lambda", () => ({
  LambdaClient: class {
    async send() {}
  },
  InvokeCommand: class {
    constructor(public input: unknown) {}
  },
}));

const CALL: Call = {
  taskId: "t1",
  callId: "c1",
  businessName: "Cafe",
  phoneNumber: "+15550000000",
  status: "calling",
  conversationId: "conv1",
  createdAt: "2026-08-25T00:00:00.000Z",
  updatedAt: "2026-08-25T00:00:00.000Z",
};

const TASK: Task = {
  taskId: "t1",
  userId: "u1",
  title: "Book a table",
  description: "Book a table",
  status: "calling",
  createdAt: "2026-08-25T00:00:00.000Z",
  updatedAt: "2026-08-25T00:00:00.000Z",
};

// The charge guard is the real conditional write, modelled as a set: the first
// path to claim a call wins, the loser is told it was already charged.
vi.mock("./ddb", () => ({
  markCallCharged: vi.fn(async (taskId: string, callId: string) => {
    const key = `${taskId}#${callId}`;
    if (h.charged.has(key)) return false;
    h.charged.add(key);
    return true;
  }),
  clearCallCharged: vi.fn(async (taskId: string, callId: string) => {
    h.charged.delete(`${taskId}#${callId}`);
  }),
  updateCall: vi.fn(async () => {}),
  updateTask: vi.fn(async () => {}),
  updateTaskIfStatus: vi.fn(async () => false),
  getCallsForTask: vi.fn(async () => [{ ...CALL, status: "completed" }]),
  getTask: vi.fn(async () => TASK),
  findCallByConversationId: vi.fn(async () => CALL),
}));

vi.mock("./elevenlabs", () => ({
  getConversation: h.getConversation,
  verifyWebhookSignature: () => true,
}));

const { reconcileTask } = await import("./sync");
const { handler: webhookHandler } = await import("../handlers/elevenLabsWebhook");

/** Post-call webhook delivery for the same call, reporting `durationSecs`. */
function webhookEvent(durationSecs: number): APIGatewayProxyEventV2 {
  return {
    isBase64Encoded: false,
    headers: { "elevenlabs-signature": "sig" },
    body: JSON.stringify({
      type: "post_call_transcription",
      data: {
        conversation_id: "conv1",
        status: "done",
        transcript: [],
        metadata: { call_duration_secs: durationSecs },
        analysis: { transcript_summary: "Booked", call_successful: "success" },
      },
    }),
  } as unknown as APIGatewayProxyEventV2;
}

const reconcile = () => reconcileTask(TASK, [CALL]);
const webhook = (durationSecs: number) => webhookHandler(webhookEvent(durationSecs));

beforeEach(() => {
  h.charged.clear();
  h.increments.length = 0;
  h.account = {
    userId: "u1",
    email: "u1@example.com",
    tier: "starter",
    secondsQuota: 3600,
    secondsUsed: 0,
    comped: false,
    createdAt: "2026-08-25T00:00:00.000Z",
    updatedAt: "2026-08-25T00:00:00.000Z",
  };
  h.getConversation.mockReset();
  h.getConversation.mockResolvedValue({
    status: "done",
    terminal: true,
    failed: false,
    connected: true,
    transcript: [{ role: "agent", message: "Hi" }],
    summary: "Booked",
    durationSecs: 35,
  });
  h.send.mockReset();
  h.send.mockImplementation(async (cmd: { input: Record<string, never> }) => {
    const input = cmd.input as {
      UpdateExpression?: string;
      ExpressionAttributeValues?: Record<string, number>;
    };
    if (input.UpdateExpression?.includes("ADD secondsUsed")) {
      const by = input.ExpressionAttributeValues?.[":n"] ?? 0;
      h.increments.push(by);
      return { Attributes: { secondsUsed: by } };
    }
    return { Item: h.account ?? undefined };
  });
});

describe("charging a finished call", () => {
  // The 4s task poll and the 60s sweep usually beat the webhook to a finished
  // call — the bug this guards was reconcileTask charging the raw 35s there.
  it("charges the 2-minute minimum once when the reconciler wins the race", async () => {
    await reconcile();
    await webhook(36);
    expect(h.increments).toEqual([120]);
  });

  it("charges the 2-minute minimum once when the webhook wins the race", async () => {
    await webhook(36);
    await reconcile();
    expect(h.increments).toEqual([120]);
  });

  it("charges the actual duration once past the minimum, either way round", async () => {
    h.getConversation.mockResolvedValue({
      status: "done",
      terminal: true,
      failed: false,
      connected: true,
      transcript: [{ role: "agent", message: "Hi" }],
      summary: "Booked",
      durationSecs: 305,
    });
    await reconcile();
    await webhook(306);
    expect(h.increments).toEqual([305]);

    h.increments.length = 0;
    h.charged.clear();
    await webhook(306);
    await reconcile();
    expect(h.increments).toEqual([306]);
  });

  it("charges nothing on either path when the account is comped", async () => {
    h.account = { ...h.account!, comped: true };
    await reconcile();
    await webhook(36);
    expect(h.increments).toEqual([]);
    expect(h.charged.size).toBe(0);
  });

  // Charging a missing account would upsert a phantom account item and burn the
  // once-only guard, so the call would never be charged to the real account.
  it("charges nothing and keeps the guard unspent when the account is missing", async () => {
    h.account = null;
    await webhook(36);
    await reconcile();
    expect(h.increments).toEqual([]);
    expect(h.charged.size).toBe(0);
  });
});
