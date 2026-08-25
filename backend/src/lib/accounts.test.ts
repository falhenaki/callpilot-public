import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Account, Tier } from "./accounts";

// accounts.ts builds a DynamoDB document client at module load; swap it for a
// spy so we can assert on what the charge transaction actually writes.
const { send, clearChargePending } = vi.hoisted(() => ({
  send: vi.fn(),
  clearChargePending: vi.fn(),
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
    TransactWriteCommand: FakeCommand,
    UpdateCommand: FakeCommand,
  };
});
vi.mock("./ddb", () => ({
  callKey: (taskId: string, callId: string) => ({ PK: `TASK#${taskId}`, SK: `CALL#${callId}` }),
  clearChargePending,
}));

const {
  MIN_BILLABLE_SECONDS,
  billableSeconds,
  canSchedule,
  chargeCall,
  chargePendingMarker,
  maxBusinessesPerTask,
  secondsRemaining,
} = await import("./accounts");

interface TransactItem {
  Update: {
    Key: Record<string, string>;
    UpdateExpression: string;
    ConditionExpression: string;
    ExpressionAttributeValues: Record<string, unknown>;
  };
}

/** The single charge transaction sent, or null if none was attempted. */
function chargeTransaction(): TransactItem[] | null {
  const sent = send.mock.calls.filter(
    (c) => (c[0] as { input: { TransactItems?: TransactItem[] } }).input.TransactItems,
  );
  if (sent.length === 0) return null;
  expect(sent).toHaveLength(1);
  return (sent[0]![0] as { input: { TransactItems: TransactItem[] } }).input.TransactItems;
}

/** Seconds the transaction deducts from the account. */
function chargedSeconds(): number | null {
  const items = chargeTransaction();
  return items ? (items[1]!.Update.ExpressionAttributeValues[":secs"] as number) : null;
}

/** DynamoDB's cancellation shape: one reason per transaction item. */
function transactionCancelled(failedIndex: number): Error {
  const err = new Error("Transaction cancelled");
  err.name = "TransactionCanceledException";
  Object.assign(err, {
    CancellationReasons: [0, 1].map((i) => ({
      Code: i === failedIndex ? "ConditionalCheckFailed" : "None",
    })),
  });
  return err;
}

beforeEach(() => {
  send.mockReset();
  send.mockResolvedValue({});
  clearChargePending.mockReset();
  clearChargePending.mockResolvedValue(undefined);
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

  it("never credits the account for a negative duration", () => {
    expect(billableSeconds(-30)).toBe(MIN_BILLABLE_SECONDS);
  });
});

describe("chargePendingMarker", () => {
  it("marks a billable call as owing a charge", () => {
    expect(chargePendingMarker(35, false)).toEqual({ chargePending: true });
  });

  it("marks nothing when there is nothing to charge", () => {
    expect(chargePendingMarker(35, true)).toEqual({});
    expect(chargePendingMarker(0, false)).toEqual({});
    expect(chargePendingMarker(undefined, false)).toEqual({});
  });
});

describe("chargeCall", () => {
  it("charges the minimum for a short call, in one transaction with the guard", async () => {
    await expect(chargeCall("u1", "t1", "c1", 35, false)).resolves.toBe("charged");
    const [callItem, accountItem] = chargeTransaction()!;
    // Guard and deduction are the same atomic write — neither can land alone.
    expect(callItem!.Update.Key).toEqual({ PK: "TASK#t1", SK: "CALL#c1" });
    expect(callItem!.Update.ExpressionAttributeValues[":secs"]).toBe(120);
    expect(callItem!.Update.UpdateExpression).toContain("REMOVE chargePending");
    // The call's own state is the guard: charge once, and only a call that exists.
    expect(callItem!.Update.ConditionExpression).toContain("attribute_not_exists(charged)");
    expect(callItem!.Update.ConditionExpression).toContain("attribute_exists(SK)");
    expect(accountItem!.Update.Key).toEqual({ PK: "USER#u1", SK: "ACCOUNT" });
    expect(accountItem!.Update.UpdateExpression).toContain("ADD secondsUsed :secs");
    expect(accountItem!.Update.ExpressionAttributeValues[":secs"]).toBe(120);
    // Never upsert an account: no row means the charge stays owed instead.
    expect(accountItem!.Update.ConditionExpression).toContain("attribute_exists(SK)");
  });

  it("charges the actual duration for a long call", async () => {
    await expect(chargeCall("u1", "t1", "c1", 305, false)).resolves.toBe("charged");
    expect(chargedSeconds()).toBe(305);
  });

  it("charges nothing when the call already carries a charge", async () => {
    send.mockRejectedValue(transactionCancelled(0));
    await expect(chargeCall("u1", "t1", "c1", 35, false)).resolves.toBe("already-charged");
    // Settled by someone else, so stop asking the sweep to retry it.
    expect(clearChargePending).toHaveBeenCalledWith("t1", "c1");
  });

  it("charges nothing for a comped account, and does not touch the guard", async () => {
    await expect(chargeCall("u1", "t1", "c1", 35, true)).resolves.toBe("not-billable");
    expect(chargeTransaction()).toBeNull();
    expect(clearChargePending).toHaveBeenCalledWith("t1", "c1");
  });

  // Only this caller's view of the call — another path may have marked it
  // pending off a real duration, and clearing here would drop that charge.
  it("charges nothing when the duration is missing or zero, and settles nothing", async () => {
    await expect(chargeCall("u1", "t1", "c1", undefined, false)).resolves.toBe("not-billable");
    await expect(chargeCall("u1", "t1", "c1", 0, false)).resolves.toBe("not-billable");
    expect(chargeTransaction()).toBeNull();
    expect(clearChargePending).not.toHaveBeenCalled();
  });

  // No account row: the transaction is refused as a whole, so nothing is
  // deducted and no phantom account item is created.
  it("leaves the charge pending when the account record is missing", async () => {
    send.mockRejectedValue(transactionCancelled(1));
    await expect(chargeCall("u1", "t1", "c1", 35, false)).resolves.toBe("pending");
    expect(clearChargePending).not.toHaveBeenCalled();
  });

  // The old failure mode: the guard was claimed in a separate write, so a failed
  // deduction either lost the seconds or, if compensated blindly, charged twice.
  it("leaves the charge pending when the write fails, without clearing the guard", async () => {
    send.mockRejectedValue(new Error("dynamo unavailable"));
    await expect(chargeCall("u1", "t1", "c1", 35, false)).resolves.toBe("pending");
    expect(clearChargePending).not.toHaveBeenCalled();
  });

  it("does not double-charge when a retry follows a failure that had landed", async () => {
    // Ambiguous first attempt (e.g. a timeout) whose transaction did apply.
    send.mockRejectedValueOnce(new Error("timeout"));
    await expect(chargeCall("u1", "t1", "c1", 35, false)).resolves.toBe("pending");

    // The retry is refused by the call's own condition — the seconds are not
    // added a second time.
    send.mockRejectedValue(transactionCancelled(0));
    await expect(chargeCall("u1", "t1", "c1", 35, false)).resolves.toBe("already-charged");
  });
});

describe("charge call sites", () => {
  // Deducting quota anywhere else is how the two paths drifted apart in the
  // first place: one applied the minimum, the other billed the raw duration.
  it("keeps the quota deduction inside accounts.ts", () => {
    const srcDir = join(import.meta.dirname, "..");
    const offenders = readdirSync(srcDir, { recursive: true, encoding: "utf8" })
      .filter((f) => f.endsWith(".ts") && !f.endsWith(".test.ts") && !f.endsWith("accounts.ts"))
      .filter((f) => readFileSync(join(srcDir, f), "utf8").includes("secondsUsed :"));
    expect(offenders).toEqual([]);
  });
});

function account(overrides: Partial<Account> = {}): Account {
  return {
    userId: "u1",
    email: "u1@example.com",
    tier: "starter",
    secondsQuota: 3600,
    secondsUsed: 0,
    comped: false,
    createdAt: "2026-08-01T00:00:00.000Z",
    updatedAt: "2026-08-01T00:00:00.000Z",
    ...overrides,
  };
}

describe("secondsRemaining", () => {
  it("returns the unused portion of the quota", () => {
    expect(secondsRemaining(account({ secondsQuota: 3600, secondsUsed: 600 }))).toBe(3000);
    expect(secondsRemaining(account({ secondsQuota: 3600, secondsUsed: 0 }))).toBe(3600);
  });

  it("never goes negative when usage overshoots the quota", () => {
    expect(secondsRemaining(account({ secondsQuota: 600, secondsUsed: 900 }))).toBe(0);
    expect(secondsRemaining(account({ secondsQuota: 0, secondsUsed: 0 }))).toBe(0);
  });

  it("is unbounded for comped accounts", () => {
    expect(secondsRemaining(account({ comped: true, secondsQuota: 0, secondsUsed: 99999 }))).toBe(
      Number.POSITIVE_INFINITY,
    );
  });

  it("treats missing counters as zero", () => {
    const partial = account({
      secondsQuota: undefined as unknown as number,
      secondsUsed: undefined as unknown as number,
    });
    expect(secondsRemaining(partial)).toBe(0);
  });
});

describe("maxBusinessesPerTask", () => {
  it("allows Pro and Scale to shop around", () => {
    expect(maxBusinessesPerTask(account({ tier: "pro" }))).toBe(5);
    expect(maxBusinessesPerTask(account({ tier: "scale" }))).toBe(10);
    expect(maxBusinessesPerTask(account({ tier: "none", comped: true }))).toBe(10);
  });

  it("limits Free and Starter to a single number", () => {
    for (const tier of ["none", "trial", "starter"] as Tier[]) {
      expect(maxBusinessesPerTask(account({ tier }))).toBe(1);
    }
  });
});

describe("canSchedule", () => {
  it("is a Pro-and-above feature", () => {
    expect(canSchedule(account({ tier: "pro" }))).toBe(true);
    expect(canSchedule(account({ tier: "scale" }))).toBe(true);
  });

  it("is enabled by a comp regardless of tier", () => {
    expect(canSchedule(account({ tier: "none", comped: true }))).toBe(true);
  });

  it("is off for Free, trial and Starter", () => {
    for (const tier of ["none", "trial", "starter"] as Tier[]) {
      expect(canSchedule(account({ tier }))).toBe(false);
    }
  });
});
