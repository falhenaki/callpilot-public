import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * The call cap and every "only if it is still in this status" guard rest on the
 * condition expressions sent to DynamoDB. These tests pin those expressions and
 * how each helper reads the outcome; the dispatcher's behaviour on top of them
 * is callQueue.test.ts.
 */

const h = vi.hoisted(() => ({ send: vi.fn() }));

vi.mock("@aws-sdk/client-dynamodb", () => ({ DynamoDBClient: class {} }));
vi.mock("@aws-sdk/lib-dynamodb", () => {
  const command = (kind: string) =>
    class {
      kind = kind;
      constructor(public input: Record<string, unknown>) {}
    };
  return {
    DynamoDBDocumentClient: { from: () => ({ send: h.send }) },
    BatchWriteCommand: command("BatchWrite"),
    DeleteCommand: command("Delete"),
    GetCommand: command("Get"),
    PutCommand: command("Put"),
    QueryCommand: command("Query"),
    TransactWriteCommand: command("TransactWrite"),
    UpdateCommand: command("Update"),
  };
});

import { acquireCallSlot, failUndialledCall, releaseCallSlot, updateCall, updateCallIfStatus } from "./ddb";

interface Sent {
  kind: string;
  input: Record<string, any>;
}
const sent = (): Sent[] => h.send.mock.calls.map((c) => c[0] as Sent);
const conditionFailed = () => Object.assign(new Error("nope"), { name: "ConditionalCheckFailedException" });

/** Every #name and :value an expression uses must be declared, or DynamoDB rejects the write. */
function expectDeclared(input: Record<string, any>) {
  const text = `${input.UpdateExpression ?? ""} ${input.ConditionExpression ?? ""}`;
  for (const name of text.match(/#\w+/g) ?? []) expect(input.ExpressionAttributeNames).toHaveProperty(name);
  for (const value of text.match(/:\w+/g) ?? []) expect(input.ExpressionAttributeValues).toHaveProperty(value);
}

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  h.send.mockReset();
});

describe("acquireCallSlot", () => {
  it("takes a slot with one write conditioned on the cap and on not already holding one", async () => {
    vi.stubEnv("CALL_CONCURRENCY_CAP", "7");
    h.send.mockResolvedValue({});

    expect(await acquireCallSlot("call-1")).toBe("acquired");

    const [write] = sent();
    expect(sent()).toHaveLength(1);
    expect(write!.input.Key).toEqual({ PK: "CALL_SLOTS", SK: "META" });
    expect(write!.input.ConditionExpression).toBe(
      "attribute_exists(holders) AND size(holders) < :cap AND attribute_not_exists(holders.#id)",
    );
    expect(write!.input.ExpressionAttributeNames).toEqual({ "#id": "call-1" });
    expect(write!.input.ExpressionAttributeValues[":cap"]).toBe(7);
    expectDeclared(write!.input);
  });

  it("defaults the cap to 10 when the variable is unset or nonsense", async () => {
    h.send.mockResolvedValue({});
    await acquireCallSlot("a");
    vi.stubEnv("CALL_CONCURRENCY_CAP", "lots");
    await acquireCallSlot("b");
    expect(sent().map((s) => s.input.ExpressionAttributeValues[":cap"])).toEqual([10, 10]);
  });

  it("reports full when the condition fails and every slot is taken", async () => {
    vi.stubEnv("CALL_CONCURRENCY_CAP", "2");
    h.send
      .mockRejectedValueOnce(conditionFailed())
      .mockResolvedValueOnce({ Item: { holders: { x: 1, y: 2 } } });
    expect(await acquireCallSlot("call-1")).toBe("full");
  });

  it("reports held when this call already has a slot", async () => {
    h.send
      .mockRejectedValueOnce(conditionFailed())
      .mockResolvedValueOnce({ Item: { holders: { "call-1": 1 } } });
    expect(await acquireCallSlot("call-1")).toBe("held");
  });

  it("creates the slot item on first use, without clobbering one a racer created", async () => {
    h.send
      .mockRejectedValueOnce(conditionFailed()) // no item yet
      .mockResolvedValueOnce({}) // read: nothing there
      .mockRejectedValueOnce(conditionFailed()) // someone else created it first
      .mockResolvedValueOnce({}); // retry takes the slot
    expect(await acquireCallSlot("call-1")).toBe("acquired");
    const put = sent()[2]!;
    expect(put.kind).toBe("Put");
    expect(put.input.ConditionExpression).toBe("attribute_not_exists(PK)");
    expect(put.input.Item.holders).toEqual({});
  });

  it("does not swallow a real DynamoDB error", async () => {
    h.send.mockRejectedValue(new Error("throttled"));
    await expect(acquireCallSlot("call-1")).rejects.toThrow("throttled");
  });
});

describe("releaseCallSlot", () => {
  it("removes only this call's entry, and says so when there was none", async () => {
    h.send.mockResolvedValueOnce({}).mockRejectedValueOnce(conditionFailed());
    expect(await releaseCallSlot("call-1")).toBe(true);
    expect(await releaseCallSlot("call-1")).toBe(false);
    const [first] = sent();
    expect(first!.input.UpdateExpression).toBe("REMOVE holders.#id");
    expect(first!.input.ConditionExpression).toBe("attribute_exists(holders.#id)");
    expectDeclared(first!.input);
  });
});

describe("call status writes", () => {
  it("releases the slot on a terminal status and not otherwise", async () => {
    h.send.mockResolvedValue({});
    await updateCall("t", "c", { conversationId: "conv" });
    expect(sent()).toHaveLength(1);
    await updateCall("t", "c", { status: "completed" });
    expect(sent()).toHaveLength(3);
    expect(sent()[2]!.input.UpdateExpression).toBe("REMOVE holders.#id");
  });

  it("moves a call between the queue and in-flight partitions of the sparse index", async () => {
    h.send.mockResolvedValue({});
    await updateCall("t", "c", { status: "queued", queueKey: "000#c" });
    await updateCall("t", "c", { status: "calling", startedAt: "2000-01-01T00:00:00.000Z" });
    await updateCall("t", "c", { status: "failed" });
    const [queued, calling, failed] = sent();
    expect(queued!.input.ExpressionAttributeValues).toMatchObject({ ":GSI4PK": "CALL_QUEUED", ":GSI4SK": "000#c" });
    expect(calling!.input.ExpressionAttributeValues).toMatchObject({
      ":GSI4PK": "CALL_ACTIVE",
      ":GSI4SK": "2000-01-01T00:00:00.000Z",
    });
    expect(failed!.input.UpdateExpression).toMatch(/REMOVE .*#GSI4PK/);
    await expect(updateCall("t", "c", { status: "queued" })).rejects.toThrow(/queueKey/);
  });

  it("updateCallIfStatus conditions on the expected status and reports a lost race", async () => {
    h.send.mockResolvedValueOnce({}).mockRejectedValueOnce(conditionFailed());
    expect(await updateCallIfStatus("t", "c", "queued", { status: "calling" })).toBe(true);
    expect(await updateCallIfStatus("t", "c", "queued", { status: "failed" })).toBe(false);
    const [won] = sent();
    expect(won!.input.ConditionExpression).toBe("#status = :expectedStatus");
    expect(won!.input.ExpressionAttributeValues[":expectedStatus"]).toBe("queued");
    expectDeclared(won!.input);
    // The lost race freed no slot: only the two conditional writes were sent.
    expect(sent()).toHaveLength(2);
  });

  it("updateCallIfStatus declares #status even when the update itself does not set it", async () => {
    h.send.mockResolvedValue({});
    await updateCallIfStatus("t", "c", "calling", { dialAttempts: 2 });
    expectDeclared(sent()[0]!.input);
  });

  it("failUndialledCall only fails a call that is still calling with no conversation", async () => {
    h.send.mockResolvedValueOnce({}).mockResolvedValueOnce({}).mockRejectedValueOnce(conditionFailed());
    expect(await failUndialledCall("t", "c", "nope")).toBe(true);
    expect(await failUndialledCall("t", "c", "nope")).toBe(false);
    const [write, release] = sent();
    expect(write!.input.ConditionExpression).toBe("#status = :calling AND attribute_not_exists(conversationId)");
    expectDeclared(write!.input);
    expect(release!.input.UpdateExpression).toBe("REMOVE holders.#id");
  });
});
