import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

// accounts.ts builds a DynamoDB document client at module load; swap it for a
// spy so we can assert on the seconds actually written.
const { send, markCallCharged, clearCallCharged } = vi.hoisted(() => ({
  send: vi.fn(),
  markCallCharged: vi.fn(),
  clearCallCharged: vi.fn(),
}));

vi.mock("@aws-sdk/client-dynamodb", () => ({ DynamoDBClient: class {} }));
vi.mock("@aws-sdk/lib-dynamodb", () => {
  class FakeCommand {
    constructor(public input: Record<string, unknown>) {}
  }
  return {
    DynamoDBDocumentClient: { from: () => ({ send }) },
    GetCommand: FakeCommand,
    QueryCommand: FakeCommand,
    UpdateCommand: FakeCommand,
  };
});
vi.mock("./ddb", () => ({ markCallCharged, clearCallCharged }));

const { MIN_BILLABLE_SECONDS, billableSeconds, chargeCall } = await import("./accounts");

/** Seconds passed to the one `ADD secondsUsed` write, or null if none happened. */
function chargedSeconds(): number | null {
  const calls = send.mock.calls.filter((c) =>
    String((c[0] as { input: { UpdateExpression?: string } }).input.UpdateExpression).includes(
      "ADD secondsUsed",
    ),
  );
  if (calls.length === 0) return null;
  expect(calls).toHaveLength(1);
  const input = (calls[0]![0] as { input: { ExpressionAttributeValues: Record<string, number> } })
    .input;
  return input.ExpressionAttributeValues[":n"]!;
}

beforeEach(() => {
  send.mockReset();
  send.mockResolvedValue({ Attributes: { secondsUsed: 0 } });
  markCallCharged.mockReset();
  markCallCharged.mockResolvedValue(true);
  clearCallCharged.mockReset();
  clearCallCharged.mockResolvedValue(undefined);
});

describe("billableSeconds", () => {
  it("applies the per-call minimum to short calls", () => {
    expect(billableSeconds(0)).toBe(MIN_BILLABLE_SECONDS);
    expect(billableSeconds(35)).toBe(120);
    expect(billableSeconds(119)).toBe(120);
    expect(billableSeconds(119.6)).toBe(120);
  });

  it("bills the actual duration once past the minimum", () => {
    expect(billableSeconds(120)).toBe(120);
    expect(billableSeconds(121)).toBe(121);
    expect(billableSeconds(605)).toBe(605);
  });

  it("rounds to whole seconds", () => {
    expect(billableSeconds(200.4)).toBe(200);
    expect(billableSeconds(200.5)).toBe(201);
  });
});

describe("chargeCall", () => {
  it("charges the minimum for a short call", async () => {
    await expect(chargeCall("u1", "t1", "c1", 35, false)).resolves.toBe(true);
    expect(markCallCharged).toHaveBeenCalledWith("t1", "c1");
    expect(chargedSeconds()).toBe(120);
  });

  it("charges the actual duration for a long call", async () => {
    await expect(chargeCall("u1", "t1", "c1", 305, false)).resolves.toBe(true);
    expect(chargedSeconds()).toBe(305);
  });

  it("charges nothing when the call was already charged", async () => {
    markCallCharged.mockResolvedValue(false);
    await expect(chargeCall("u1", "t1", "c1", 35, false)).resolves.toBe(false);
    expect(chargedSeconds()).toBeNull();
  });

  it("charges nothing for a comped account, and does not consume the guard", async () => {
    await expect(chargeCall("u1", "t1", "c1", 35, true)).resolves.toBe(false);
    expect(markCallCharged).not.toHaveBeenCalled();
    expect(chargedSeconds()).toBeNull();
  });

  it("charges nothing when the duration is missing or zero", async () => {
    await expect(chargeCall("u1", "t1", "c1", undefined, false)).resolves.toBe(false);
    await expect(chargeCall("u1", "t1", "c1", 0, false)).resolves.toBe(false);
    expect(markCallCharged).not.toHaveBeenCalled();
    expect(chargedSeconds()).toBeNull();
  });

  // markCallCharged is spent before the deduction lands, so a failed deduction
  // would otherwise lose those seconds for good.
  it("releases the charge guard when the deduction fails", async () => {
    send.mockRejectedValueOnce(new Error("dynamo unavailable"));
    await expect(chargeCall("u1", "t1", "c1", 35, false)).rejects.toThrow("dynamo unavailable");
    expect(clearCallCharged).toHaveBeenCalledWith("t1", "c1");
  });

  it("still throws the deduction error if releasing the guard also fails", async () => {
    send.mockRejectedValueOnce(new Error("dynamo unavailable"));
    clearCallCharged.mockRejectedValue(new Error("release failed"));
    await expect(chargeCall("u1", "t1", "c1", 35, false)).rejects.toThrow("dynamo unavailable");
  });
});

describe("charge call sites", () => {
  // No caller can pass a raw duration if none of them can reach the primitive.
  it("keeps incrementSecondsUsed private to accounts.ts", () => {
    const srcDir = join(import.meta.dirname, "..");
    const offenders = readdirSync(srcDir, { recursive: true, encoding: "utf8" })
      .filter((f) => f.endsWith(".ts") && !f.endsWith(".test.ts") && !f.endsWith("accounts.ts"))
      .filter((f) => readFileSync(join(srcDir, f), "utf8").includes("incrementSecondsUsed"));
    expect(offenders).toEqual([]);
  });
});
