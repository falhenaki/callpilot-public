import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Call, Task } from "./types";

/**
 * The provider allows only so many concurrent calls, and a dial past that is
 * rejected outright. These tests drive the real launch / dispatch / heal code
 * against one in-memory table whose slot store has the same all-or-nothing
 * semantics as the conditional write in ddb.ts, and assert the cap holds when
 * several tasks launch at once and that every queued call is still dialled.
 */

const h = vi.hoisted(() => ({
  cap: 10,
  tasks: new Map<string, Record<string, unknown>>(),
  calls: new Map<string, Record<string, unknown>>(),
  holders: new Map<string, number>(),
  /** Most slots ever held at once. */
  peak: 0,
  /** callIds in the order they were dialled. */
  dialled: [] as string[],
  startOutboundCall: vi.fn(),
  lambdaSend: vi.fn(),
  remaining: 6000,
  comped: false,
}));

vi.mock("@aws-sdk/client-lambda", () => ({
  LambdaClient: class {
    send = h.lambdaSend;
  },
  InvokeCommand: class {
    constructor(public input: unknown) {}
  },
}));

vi.mock("./accounts", () => ({
  getAccount: async () => ({ comped: h.comped }),
  secondsRemaining: () => h.remaining,
}));

vi.mock("./elevenlabs", () => {
  class ProviderCapacityError extends Error {}
  return {
    ProviderCapacityError,
    sipTrunkAvailable: () => true,
    startOutboundCall: h.startOutboundCall,
  };
});

vi.mock("./ddb", () => {
  // Every await below yields, so concurrent dispatchers genuinely interleave.
  const tick = () => new Promise<void>((resolve) => setImmediate(resolve));
  const terminal = (s: unknown) => s === "completed" || s === "failed";
  const write = (callId: string, attrs: Record<string, unknown>) => {
    const item = { ...h.calls.get(callId) };
    for (const [k, v] of Object.entries(attrs)) if (v !== undefined) item[k] = v;
    item.updatedAt = new Date().toISOString();
    h.calls.set(callId, item);
    if (terminal(attrs.status)) h.holders.delete(callId);
  };
  return {
    getTask: async (taskId: string) => {
      await tick();
      return h.tasks.get(taskId) ?? null;
    },
    updateTask: async (taskId: string, attrs: Record<string, unknown>) => {
      await tick();
      h.tasks.set(taskId, { ...h.tasks.get(taskId), ...attrs });
    },
    updateTaskIfStatus: async (taskId: string, expected: string, attrs: Record<string, unknown>) => {
      await tick();
      const task = h.tasks.get(taskId);
      if (task?.status !== expected) return false;
      h.tasks.set(taskId, { ...task, ...attrs });
      return true;
    },
    getCallsForTask: async (taskId: string) => {
      await tick();
      return [...h.calls.values()].filter((c) => c.taskId === taskId);
    },
    updateCall: async (_taskId: string, callId: string, attrs: Record<string, unknown>) => {
      await tick();
      write(callId, attrs);
    },
    updateCallIfStatus: async (
      _taskId: string,
      callId: string,
      expected: string,
      attrs: Record<string, unknown>,
    ) => {
      await tick();
      if (h.calls.get(callId)?.status !== expected) return false;
      write(callId, attrs);
      return true;
    },
    failUndialledCall: async (_taskId: string, callId: string, error: string) => {
      await tick();
      const call = h.calls.get(callId);
      if (call?.status !== "calling" || call.conversationId) return false;
      write(callId, { status: "failed", error });
      return true;
    },
    listQueuedCalls: async (limit: number) => {
      await tick();
      return [...h.calls.values()]
        .filter((c) => c.status === "queued")
        .sort((a, b) => String(a.queueKey).localeCompare(String(b.queueKey)))
        .slice(0, limit);
    },
    // The check and the write are one synchronous step after the await — the
    // in-memory equivalent of DynamoDB's conditional update.
    acquireCallSlot: async (callId: string) => {
      await tick();
      if (h.holders.has(callId)) return "held";
      if (h.holders.size >= h.cap) return "full";
      h.holders.set(callId, Date.now());
      h.peak = Math.max(h.peak, h.holders.size);
      return "acquired";
    },
    releaseCallSlot: async (callId: string) => {
      await tick();
      return h.holders.delete(callId);
    },
    getCallSlotHolders: async () => {
      await tick();
      return Object.fromEntries(h.holders);
    },
  };
});

import { dispatchQueuedCalls, healCallQueue, launchTaskCalls, queueKey } from "./calls";
import { ProviderCapacityError } from "./elevenlabs";

const PLAN = { title: "t", objective: "o", questions: [], agentPrompt: "p", firstMessage: "hi" };

function seedTask(taskId: string, callCount: number, over: Partial<Task> = {}): Task {
  const now = new Date().toISOString();
  const task = {
    taskId,
    userId: `user-${taskId}`,
    title: "t",
    description: "d",
    status: "planning",
    plan: PLAN,
    createdAt: now,
    updatedAt: now,
    ...over,
  } as Task;
  h.tasks.set(taskId, { ...task });
  for (let i = 0; i < callCount; i++) {
    const callId = `${taskId}-c${i}`;
    h.calls.set(callId, {
      taskId,
      callId,
      businessName: `Biz ${i}`,
      phoneNumber: "+15550000000",
      status: "pending",
      createdAt: now,
      updatedAt: now,
    });
  }
  return task;
}

const call = (callId: string) => h.calls.get(callId) as unknown as Call;
const withStatus = (status: string) => [...h.calls.values()].filter((c) => c.status === status);

/** The post-call webhook: finalize the call (which frees its slot), then drain. */
async function endCall(callId: string): Promise<void> {
  h.calls.set(callId, { ...h.calls.get(callId), status: "completed", durationSecs: 60 });
  h.holders.delete(callId);
  await dispatchQueuedCalls();
}

beforeEach(() => {
  vi.stubEnv("ELEVENLABS_SIP_PHONE_NUMBER_ID", "pn_sip");
  vi.stubEnv("REPORT_FUNCTION_NAME", "report-fn");
  h.cap = 10;
  h.remaining = 6000;
  h.comped = false;
  h.peak = 0;
  h.dialled.length = 0;
  h.tasks.clear();
  h.calls.clear();
  h.holders.clear();
  h.startOutboundCall.mockImplementation(async () => {
    const n = h.startOutboundCall.mock.calls.length;
    return { conversationId: `conv-${n}`, callSid: `sip-${n}`, provider: "sip_trunk" };
  });
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

/** Record dial order by reading back which call just went `calling` un-dialled. */
function trackDials() {
  h.startOutboundCall.mockImplementation(async () => {
    const claimed = [...h.calls.values()].find(
      (c) => c.status === "calling" && !c.conversationId && !h.dialled.includes(String(c.callId)),
    );
    h.dialled.push(String(claimed?.callId));
    const n = h.dialled.length;
    return { conversationId: `conv-${n}`, callSid: `sip-${n}`, provider: "sip_trunk" };
  });
}

describe("call queue", () => {
  it("never exceeds the cap when three tasks launch at once, and dials every call", async () => {
    const tasks = [seedTask("a", 10), seedTask("b", 10), seedTask("c", 10)];

    await Promise.all(tasks.map((t) => launchTaskCalls(t)));

    expect(h.startOutboundCall).toHaveBeenCalledTimes(10);
    expect(withStatus("calling")).toHaveLength(10);
    expect(withStatus("queued")).toHaveLength(20);
    expect(withStatus("failed")).toHaveLength(0);
    // Tasks with only queued calls are still `calling`, not finished or failed.
    for (const t of tasks) expect(h.tasks.get(t.taskId)?.status).toBe("calling");

    // Calls end one at a time; each freed slot goes to the next queued call.
    for (let live = withStatus("calling"); live.length > 0; live = withStatus("calling")) {
      await endCall(String(live[0]!.callId));
      expect(h.holders.size).toBeLessThanOrEqual(10);
    }

    expect(h.peak).toBe(10);
    expect(h.startOutboundCall).toHaveBeenCalledTimes(30);
    expect(withStatus("completed")).toHaveLength(30);
    expect(h.holders.size).toBe(0);
  });

  it("holds the cap when many dispatchers race over the same queue", async () => {
    h.cap = 4;
    for (const id of ["a", "b", "c"]) {
      const task = seedTask(id, 10);
      h.tasks.set(id, { ...task, status: "calling" });
      for (let i = 0; i < 10; i++) {
        const callId = `${id}-c${i}`;
        h.calls.set(callId, { ...h.calls.get(callId), status: "queued", queueKey: queueKey(0, i, callId) });
      }
    }

    await Promise.all(Array.from({ length: 8 }, () => dispatchQueuedCalls()));

    expect(h.peak).toBe(4);
    expect(h.startOutboundCall).toHaveBeenCalledTimes(4);
    // No call was dialled twice.
    expect(new Set(withStatus("calling").map((c) => c.conversationId)).size).toBe(4);
  });

  it("lets another user's single call in ahead of the rest of a large task", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(Date.now());
    h.cap = 1;
    trackDials();

    await launchTaskCalls(seedTask("big", 10));
    vi.setSystemTime(Date.now() + 5_000);
    await launchTaskCalls(seedTask("solo", 1));

    await endCall("big-c0");
    expect(h.dialled).toEqual(["big-c0", "solo-c0"]);
    // …and the large task is not starved in turn: it carries on afterwards.
    await endCall("solo-c0");
    expect(h.dialled[2]).toBe("big-c1");
  });

  it("re-queues a call the provider turns away for capacity, then fails it once retries run out", async () => {
    await launchTaskCalls(seedTask("ok", 1));
    h.startOutboundCall.mockRejectedValue(new ProviderCapacityError("403 User channel limit exceeded"));
    await launchTaskCalls(seedTask("a", 2));

    // Re-queued, not failed — and the slot it took was handed back.
    expect(call("a-c0").status).toBe("queued");
    expect(call("a-c0").dialAttempts).toBe(1);
    expect(call("a-c0").error).toBeUndefined();
    expect(h.holders.has("a-c0")).toBe(false);
    // The run stopped there instead of burning the next call's retries too.
    expect(call("a-c1").dialAttempts).toBeUndefined();
    expect(h.tasks.get("a")?.status).toBe("calling");

    for (let i = 0; i < 20 && call("a-c0").status === "queued"; i++) await dispatchQueuedCalls();
    expect(call("a-c0").status).toBe("failed");
    expect(call("a-c0").error).toBe("We couldn't connect this call. Please try again.");
    // 1 for task "ok", then 8 attempts at a-c0, the last of which failed it.
    expect(h.startOutboundCall).toHaveBeenCalledTimes(9);
  });

  it("dials a re-queued call once capacity returns", async () => {
    h.startOutboundCall.mockRejectedValueOnce(new ProviderCapacityError("concurrency limit reached"));
    await launchTaskCalls(seedTask("a", 1));
    expect(call("a-c0").status).toBe("queued");

    await dispatchQueuedCalls();
    expect(call("a-c0").status).toBe("calling");
    expect(call("a-c0").conversationId).toBeDefined();
  });

  it("still fails a genuine dial error straight away, and the task with it", async () => {
    h.startOutboundCall.mockRejectedValue(new Error("ElevenLabs outbound call failed (400): bad number"));
    await launchTaskCalls(seedTask("a", 1));

    expect(call("a-c0").status).toBe("failed");
    expect(call("a-c0").error).toBe("We couldn't connect this call. Please try again.");
    expect(h.holders.size).toBe(0);
    expect(h.tasks.get("a")).toMatchObject({ status: "failed", error: "All calls failed to start" });
    expect(h.lambdaSend).not.toHaveBeenCalled();
  });

  it("stamps startedAt and the budget when a queued call is actually dialled", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const launchedAt = Date.now();
    vi.setSystemTime(launchedAt);
    h.cap = 1;
    h.remaining = 900;

    await launchTaskCalls(seedTask("a", 2));
    // Two calls outstanding share the balance.
    expect(call("a-c0").budgetSecs).toBe(450);
    expect(call("a-c1").startedAt).toBeUndefined();
    expect(call("a-c1").budgetSecs).toBeUndefined();

    // Five minutes on, the first call has ended and 300s of balance is left.
    vi.setSystemTime(launchedAt + 5 * 60_000);
    h.remaining = 300;
    await endCall("a-c0");

    expect(call("a-c1").status).toBe("calling");
    expect(call("a-c1").startedAt).toBe(new Date(launchedAt + 5 * 60_000).toISOString());
    expect(call("a-c1").budgetSecs).toBe(300);
  });

  it("fails a queued call whose account ran out of minutes while it waited", async () => {
    h.cap = 1;
    await launchTaskCalls(seedTask("a", 2));
    h.remaining = 0;
    await endCall("a-c0");

    expect(call("a-c1")).toMatchObject({
      status: "failed",
      error: "You're out of call minutes. Top up on the Billing page.",
    });
    expect(h.startOutboundCall).toHaveBeenCalledTimes(1);
    // That was the task's last call, and one call did go out — so it reports.
    expect(h.tasks.get("a")?.status).toBe("generating_report");
    expect(h.lambdaSend).toHaveBeenCalledOnce();
  });

  it("fails the task outright when the account is already out of minutes at launch", async () => {
    h.remaining = 0;
    await launchTaskCalls(seedTask("a", 2));
    expect(h.tasks.get("a")?.status).toBe("failed");
    expect(h.startOutboundCall).not.toHaveBeenCalled();
  });
});

describe("dispatch against stale reads and concurrent writers", () => {
  const queuedCall = (callId: string, over: Record<string, unknown> = {}) => {
    h.calls.set(callId, { ...h.calls.get(callId), status: "queued", queueKey: queueKey(0, 0, callId), ...over });
    return call(callId);
  };

  it("leaves a call queued when its task is still mid-launch", async () => {
    // A dispatcher running for another task reads this one's calls before its
    // launch has finished. It must not fail them.
    seedTask("a", 1); // status: planning
    queuedCall("a-c0");

    await dispatchQueuedCalls();

    expect(call("a-c0").status).toBe("queued");
    expect(h.holders.size).toBe(0);
    expect(h.startOutboundCall).not.toHaveBeenCalled();

    h.tasks.set("a", { ...h.tasks.get("a"), status: "calling" });
    await dispatchQueuedCalls();
    expect(call("a-c0").status).toBe("calling");
  });

  it("does not overwrite a finished call it only knows as queued", async () => {
    seedTask("a", 1, { status: "completed" });
    const stale = queuedCall("a-c0");
    h.calls.set("a-c0", { ...h.calls.get("a-c0"), status: "completed", conversationId: "conv-x" });

    await dispatchQueuedCalls({ hint: [stale] });

    expect(call("a-c0")).toMatchObject({ status: "completed", conversationId: "conv-x" });
    expect(call("a-c0").error).toBeUndefined();
    expect(h.holders.size).toBe(0);
  });

  it("does not overwrite a call cancelled while it waited, on the out-of-minutes path", async () => {
    seedTask("a", 1, { status: "calling" });
    const stale = queuedCall("a-c0");
    h.calls.set("a-c0", { ...h.calls.get("a-c0"), status: "failed", error: "Cancelled by you." });
    h.remaining = 0;

    await dispatchQueuedCalls({ hint: [stale] });

    expect(call("a-c0").error).toBe("Cancelled by you.");
    expect(h.holders.size).toBe(0);
  });

  it("does not resurrect a call that ended while the provider was turning it away", async () => {
    seedTask("a", 1, { status: "calling" });
    queuedCall("a-c0");
    h.startOutboundCall.mockImplementation(async () => {
      // Something else ends the call during the dial window.
      h.calls.set("a-c0", { ...h.calls.get("a-c0"), status: "failed", error: "Cancelled by you." });
      h.holders.delete("a-c0");
      throw new ProviderCapacityError("concurrency limit reached");
    });

    await dispatchQueuedCalls();

    expect(call("a-c0")).toMatchObject({ status: "failed", error: "Cancelled by you." });
    expect(h.holders.size).toBe(0);
  });

  it("counts failed attempts against maxAttempts, not just successful dials", async () => {
    seedTask("a", 3, { status: "calling" });
    for (let i = 0; i < 3; i++) queuedCall(`a-c${i}`, { queueKey: queueKey(0, i, `a-c${i}`) });
    h.startOutboundCall.mockRejectedValue(new Error("ElevenLabs outbound call failed (400): bad number"));

    const dialled = await dispatchQueuedCalls({ maxAttempts: 1 });

    expect(dialled).toBe(0);
    expect(h.startOutboundCall).toHaveBeenCalledTimes(1);
    expect(withStatus("queued")).toHaveLength(2);
  });

  it("does not re-queue a call a second launch of the same task finds already dialled", async () => {
    const task = seedTask("a", 1);
    await launchTaskCalls(task);
    expect(call("a-c0").status).toBe("calling");

    await launchTaskCalls(task);
    expect(call("a-c0").status).toBe("calling");
    expect(h.startOutboundCall).toHaveBeenCalledTimes(1);
  });
});

describe("healCallQueue", () => {
  it("releases a leaked slot so capacity recovers, and leaves live and fresh ones", async () => {
    const now = Date.now();
    h.holders.set("leaked", now - 3 * 60_000); // call long gone, release never ran
    h.holders.set("live", now - 3 * 60_000); // still on the line
    h.holders.set("fresh", now - 5_000); // just acquired, not indexed as calling yet
    h.holders.set("ancient", now - 30 * 60_000); // "calling" far past any real call

    const inFlight = ["live", "ancient"].map(
      (callId) =>
        ({ callId, taskId: "t", status: "calling", conversationId: "c", startedAt: new Date(now).toISOString() }) as Call,
    );
    await healCallQueue(inFlight, now);

    expect([...h.holders.keys()].sort()).toEqual(["fresh", "live"]);
  });

  it("frees a wedged queue: with every slot leaked, the next sweep dials again", async () => {
    h.cap = 2;
    const now = Date.now();
    h.holders.set("gone-1", now - 5 * 60_000);
    h.holders.set("gone-2", now - 5 * 60_000);
    await launchTaskCalls(seedTask("a", 1));
    expect(call("a-c0").status).toBe("queued");

    await healCallQueue([], now);
    await dispatchQueuedCalls();
    expect(call("a-c0").status).toBe("calling");
  });

  it("fails a call that was claimed but never dialled, and finishes its task", async () => {
    const now = Date.now();
    seedTask("a", 1, { status: "calling" });
    const stale = new Date(now - 3 * 60_000).toISOString();
    h.calls.set("a-c0", { ...h.calls.get("a-c0"), status: "calling", startedAt: stale });
    h.holders.set("a-c0", now - 3 * 60_000);

    await healCallQueue([call("a-c0")], now);

    expect(call("a-c0").status).toBe("failed");
    expect(h.holders.size).toBe(0);
    expect(h.tasks.get("a")?.status).toBe("failed");
  });

  it("leaves a call alone while its dial is still in progress", async () => {
    const now = Date.now();
    seedTask("a", 1, { status: "calling" });
    h.calls.set("a-c0", { ...h.calls.get("a-c0"), status: "calling", startedAt: new Date(now - 5_000).toISOString() });

    await healCallQueue([call("a-c0")], now);
    expect(call("a-c0").status).toBe("calling");
  });
});

describe("queueKey", () => {
  it("orders a task's calls behind one another by the fairness step", () => {
    const t = 1_800_000_000_000;
    // Another task's first call, arriving 10s later, beats this task's second.
    expect(queueKey(t + 10_000, 0, "x") < queueKey(t, 1, "y")).toBe(true);
    // But not its first — arrival order still decides between equals.
    expect(queueKey(t, 0, "y") < queueKey(t + 10_000, 0, "x")).toBe(true);
    // And a late arrival never jumps a call that has waited long enough.
    expect(queueKey(t, 9, "y") < queueKey(t + 10 * 60_000, 0, "x")).toBe(true);
  });
});
