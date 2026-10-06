import type { APIGatewayProxyEventV2 } from "aws-lambda";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Account } from "./accounts";
import type { Call, Task } from "./types";

/**
 * The reconciler (browser poll / sweepCalls) and the ElevenLabs post-call
 * webhook race to finish the same call, and the sweep retries whatever neither
 * managed to charge. These tests drive those real call sites against one shared
 * store and assert the account is charged once, at the same billable amount,
 * whichever path gets there — and that a charge is never dropped on the floor.
 */

const h = vi.hoisted(() => ({
  send: vi.fn(),
  /** Call items keyed by callId, mirroring what the handlers write. */
  items: new Map<string, Record<string, unknown>>(),
  increments: [] as number[],
  account: null as Account | null,
  /** Set to fail the next charge transaction, as a transport error would. */
  failCharge: false,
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
    TransactWriteCommand: FakeCommand,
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

const TASK: Task = {
  taskId: "t1",
  userId: "u1",
  title: "Book a table",
  description: "Book a table",
  status: "calling",
  createdAt: "2026-08-25T00:00:00.000Z",
  updatedAt: "2026-08-25T00:00:00.000Z",
};

function callItem(callId: string): Call {
  return {
    taskId: "t1",
    callId,
    businessName: "Cafe",
    phoneNumber: "+15550000000",
    status: "calling",
    conversationId: "conv1",
    createdAt: "2026-08-25T00:00:00.000Z",
    updatedAt: "2026-08-25T00:00:00.000Z",
    ...h.items.get(callId),
  } as Call;
}

const ddbMocks = vi.hoisted(() => ({ updateTask: vi.fn(async () => {}) }));

vi.mock("./ddb", () => ({
  callKey: (taskId: string, callId: string) => ({ PK: `TASK#${taskId}`, SK: `CALL#${callId}` }),
  updateCall: vi.fn(async (_taskId: string, callId: string, attrs: Record<string, unknown>) => {
    const item: Record<string, unknown> = { ...h.items.get(callId) };
    // buildUpdate drops undefined values, so an absent optional field leaves
    // whatever another path already stored in place.
    for (const [k, v] of Object.entries(attrs)) if (v !== undefined) item[k] = v;
    h.items.set(callId, item);
  }),
  clearChargePending: vi.fn(async (_taskId: string, callId: string) => {
    const item = { ...h.items.get(callId) };
    delete item.chargePending;
    h.items.set(callId, item);
  }),
  writeOffChargePending: vi.fn(async (_taskId: string, callId: string) => {
    const item: Record<string, unknown> = {
      ...h.items.get(callId),
      chargeWrittenOff: "2026-08-25T12:00:00.000Z",
    };
    delete item.chargePending;
    h.items.set(callId, item);
  }),
  updateTask: ddbMocks.updateTask,
  updateTaskIfStatus: vi.fn(async () => false),
  getCallsForTask: vi.fn(async () => [callItem("c1")]),
  getTask: vi.fn(async () => TASK),
  findCallByConversationId: vi.fn(async () => callItem("c1")),
}));

// The webhook secret now comes from SSM at runtime, not the environment, so
// stub the fetch rather than let the test reach for a real parameter.
vi.mock("./secrets", () => ({ getElevenLabsWebhookSecret: async () => "whsec" }));
// The webhook also drains the call queue; that is callQueue.test.ts's subject.
vi.mock("./calls", () => ({ dispatchQueuedCalls: async () => 0 }));

vi.mock("./elevenlabs", () => ({
  getConversation: h.getConversation,
  verifyWebhookSignature: () => true,
}));

const { reconcileTask, chargePendingCalls } = await import("./sync");
const { handler: webhookHandler } = await import("../handlers/elevenLabsWebhook");

function webhookEvent(durationSecs?: number): APIGatewayProxyEventV2 {
  return {
    isBase64Encoded: false,
    headers: { "elevenlabs-signature": "sig" },
    body: JSON.stringify({
      type: "post_call_transcription",
      data: {
        conversation_id: "conv1",
        status: "done",
        transcript: [],
        metadata: durationSecs === undefined ? {} : { call_duration_secs: durationSecs },
        analysis: { transcript_summary: "Booked", call_successful: "success" },
      },
    }),
  } as unknown as APIGatewayProxyEventV2;
}

const reconcile = () => reconcileTask(TASK, [callItem("c1")]);
const webhook = (durationSecs?: number) => webhookHandler(webhookEvent(durationSecs));
const sweepPending = () =>
  chargePendingCalls([...h.items.entries()].filter(([, v]) => v.chargePending).map(([k]) => callItem(k)));

/** DynamoDB's all-or-nothing transaction, with the same conditions as production. */
function applyTransaction(items: { Update: Record<string, never> }[]) {
  const [call, account] = items.map((i) => i.Update) as unknown as {
    Key: { SK: string };
    ExpressionAttributeValues: Record<string, number>;
  }[];
  const callId = call!.Key.SK.replace("CALL#", "");
  const existing = h.items.get(callId);
  const reasons = [
    { Code: existing && !existing.charged ? "None" : "ConditionalCheckFailed" },
    { Code: h.account ? "None" : "ConditionalCheckFailed" },
  ];
  if (reasons.some((r) => r.Code !== "None")) {
    const err = new Error("Transaction cancelled");
    err.name = "TransactionCanceledException";
    Object.assign(err, { CancellationReasons: reasons });
    throw err;
  }
  const secs = account!.ExpressionAttributeValues[":secs"]!;
  const item: Record<string, unknown> = { ...existing, charged: true, chargedSecs: secs };
  delete item.chargePending;
  h.items.set(callId, item);
  h.increments.push(secs);
}

// Every fixture is stamped 2026-08-25, and the sweep writes off a pending
// charge older than CHARGE_RETRY_WINDOW_MS (24h) instead of retrying it — so
// the clock must be pinned near the fixtures or the retry tests rot in a day.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-08-25T01:00:00.000Z"));
});
afterEach(() => vi.useRealTimers());

beforeEach(() => {
  ddbMocks.updateTask.mockClear();
  h.items.clear();
  h.items.set("c1", {});
  h.increments.length = 0;
  h.failCharge = false;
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
    const input = cmd.input as unknown as { TransactItems?: { Update: Record<string, never> }[] };
    if (input.TransactItems) {
      if (h.failCharge) throw new Error("dynamo unavailable");
      applyTransaction(input.TransactItems);
      return {};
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
    h.items.set("c1", {});
    await webhook(306);
    await reconcile();
    expect(h.increments).toEqual([306]);
  });

  it("charges nothing on either path when the account is comped", async () => {
    h.account = { ...h.account!, comped: true };
    await reconcile();
    await webhook(36);
    expect(h.increments).toEqual([]);
    expect(h.items.get("c1")).not.toHaveProperty("chargePending");
  });

  // The finalizing update has to land before the "is every call done?" read,
  // or the webhook stops kicking off reports.
  it("still advances the task to its report when the webhook finalizes the call", async () => {
    await webhook(36);
    expect(ddbMocks.updateTask).toHaveBeenCalledWith("t1", { status: "generating_report" });
  });

  it("leaves nothing owing once a call is charged", async () => {
    await reconcile();
    expect(h.items.get("c1")).toMatchObject({ charged: true, chargedSecs: 120 });
    expect(h.items.get("c1")).not.toHaveProperty("chargePending");
    await sweepPending();
    expect(h.increments).toEqual([120]);
  });
});

describe("charges that don't settle when the call finishes", () => {
  // Charging a missing account would upsert a phantom account item, so the
  // transaction refuses — but the seconds are still owed and must not vanish.
  it("recovers a charge the missing account blocked, once the account is readable", async () => {
    h.account = null;
    await webhook(36);
    await reconcile();
    expect(h.increments).toEqual([]);
    expect(h.items.get("c1")).toMatchObject({ status: "completed", chargePending: true });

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
    await sweepPending();
    expect(h.increments).toEqual([120]);
    expect(h.items.get("c1")).not.toHaveProperty("chargePending");
  });

  it("stops retrying, loudly, once a charge is far past settling", async () => {
    h.account = null;
    await reconcile();
    expect(h.items.get("c1")).toMatchObject({ chargePending: true });

    // The marker carries the finalizing write's timestamp, so an item that can
    // never settle doesn't sit in the sweep's scan forever.
    const stale = vi.spyOn(console, "error").mockImplementation(() => {});
    h.items.set("c1", { ...h.items.get("c1"), updatedAt: "2026-08-01T00:00:00.000Z" });
    await sweepPending();
    expect(stale).toHaveBeenCalledWith(expect.stringContaining("BILLING WRITE-OFF"));
    expect(h.items.get("c1")).not.toHaveProperty("chargePending");
    // Forfeited seconds stay on the item, so they can be found after the alarm.
    expect(h.items.get("c1")).toHaveProperty("chargeWrittenOff");
    expect(h.increments).toEqual([]);
    stale.mockRestore();
  });

  // ElevenLabs' post-call metadata is optional, so the webhook can arrive with
  // no duration at all. "Nothing to charge" is that caller's view only — the
  // reconciler already marked this call owing off a real 35s.
  it("keeps a marker another path wrote when this caller has no duration", async () => {
    h.failCharge = true;
    await reconcile();
    expect(h.items.get("c1")).toMatchObject({ chargePending: true, durationSecs: 35 });

    h.failCharge = false;
    await webhook();
    expect(h.increments).toEqual([]);
    expect(h.items.get("c1")).toMatchObject({ chargePending: true });

    await sweepPending();
    expect(h.increments).toEqual([120]);
  });

  // The call is already terminal by the time the charge is attempted, so
  // without the marker no later pass would ever look at it again.
  it("recovers a charge a failed write blocked, and charges it only once", async () => {
    h.failCharge = true;
    await reconcile();
    expect(h.increments).toEqual([]);
    expect(h.items.get("c1")).toMatchObject({ status: "completed", chargePending: true });

    h.failCharge = false;
    await sweepPending();
    expect(h.increments).toEqual([120]);

    // A later sweep (or the webhook arriving late) must not charge it again.
    await sweepPending();
    await webhook(36);
    expect(h.increments).toEqual([120]);
  });
});
