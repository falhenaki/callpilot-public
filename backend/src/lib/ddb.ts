import { randomUUID } from "node:crypto";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
  DeleteCommand,
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  QueryCommand,
  ScanCommand,
  UpdateCommand,
} from "@aws-sdk/lib-dynamodb";
import { TERMINAL_CALL_STATUSES } from "./types";
import type { Call, CallStatus, Report, Schedule, Task, TaskStatus } from "./types";

const TABLE_NAME = process.env.TABLE_NAME ?? "";
/** Temporary escape hatch: sweep in-flight calls with the old full-table Scan. */
const SWEEP_SCAN_FALLBACK = process.env.SWEEP_SCAN_FALLBACK === "true";

const doc = DynamoDBDocumentClient.from(new DynamoDBClient({}), {
  marshallOptions: { removeUndefinedValues: true },
});

type Item = Record<string, unknown>;

/** Strip table key attributes before returning items to callers. */
function clean<T>(item: Item): T {
  const { PK, SK, GSI1PK, GSI1SK, GSI2PK, GSI3PK, GSI3SK, GSI4PK, GSI4SK, type, ...rest } = item;
  return rest as T;
}

function buildUpdate(attrs: Item, remove: string[] = []) {
  const names: Record<string, string> = {};
  const values: Record<string, unknown> = {};
  const sets: string[] = [];
  for (const [key, value] of Object.entries(attrs)) {
    if (value === undefined) continue;
    names[`#${key}`] = key;
    values[`:${key}`] = value;
    sets.push(`#${key} = :${key}`);
  }
  const removes: string[] = [];
  for (const key of remove) {
    if (key in attrs && attrs[key] !== undefined) continue; // SET wins over REMOVE
    names[`#${key}`] = key;
    removes.push(`#${key}`);
  }
  const clauses: string[] = [];
  if (sets.length) clauses.push(`SET ${sets.join(", ")}`);
  if (removes.length) clauses.push(`REMOVE ${removes.join(", ")}`);
  return {
    UpdateExpression: clauses.join(" "),
    ExpressionAttributeNames: names,
    ExpressionAttributeValues: values,
  };
}

// ── Tasks ────────────────────────────────────────────────────────────────

export async function putTask(task: Task): Promise<void> {
  await doc.send(
    new PutCommand({
      TableName: TABLE_NAME,
      Item: {
        PK: `TASK#${task.taskId}`,
        SK: "META",
        GSI1PK: `USER#${task.userId}`,
        GSI1SK: task.createdAt,
        type: "task",
        ...task,
      },
    }),
  );
}

export async function getTask(taskId: string): Promise<Task | null> {
  const res = await doc.send(
    new GetCommand({ TableName: TABLE_NAME, Key: { PK: `TASK#${taskId}`, SK: "META" } }),
  );
  return res.Item ? clean<Task>(res.Item) : null;
}

export async function updateTask(taskId: string, attrs: Partial<Task>): Promise<void> {
  await doc.send(
    new UpdateCommand({
      TableName: TABLE_NAME,
      Key: { PK: `TASK#${taskId}`, SK: "META" },
      ...buildUpdate({ ...attrs, updatedAt: new Date().toISOString() }),
    }),
  );
}

/**
 * Update a task only if it is currently in `expected` status. Returns false if
 * the condition failed (someone else already transitioned it). Used to make the
 * calling → generating_report handoff idempotent across concurrent callers.
 */
export async function updateTaskIfStatus(
  taskId: string,
  expected: TaskStatus,
  attrs: Partial<Task>,
): Promise<boolean> {
  const upd = buildUpdate({ ...attrs, updatedAt: new Date().toISOString() });
  try {
    await doc.send(
      new UpdateCommand({
        TableName: TABLE_NAME,
        Key: { PK: `TASK#${taskId}`, SK: "META" },
        ...upd,
        ConditionExpression: "#status = :expectedStatus",
        ExpressionAttributeNames: { ...upd.ExpressionAttributeNames, "#status": "status" },
        ExpressionAttributeValues: { ...upd.ExpressionAttributeValues, ":expectedStatus": expected },
      }),
    );
    return true;
  } catch (err) {
    if (err instanceof Error && err.name === "ConditionalCheckFailedException") return false;
    throw err;
  }
}

export async function listTasksForUser(userId: string): Promise<Task[]> {
  const res = await doc.send(
    new QueryCommand({
      TableName: TABLE_NAME,
      IndexName: "GSI1",
      KeyConditionExpression: "GSI1PK = :pk",
      ExpressionAttributeValues: { ":pk": `USER#${userId}` },
      ScanIndexForward: false,
      Limit: 100,
    }),
  );
  return (res.Items ?? []).map((i) => clean<Task>(i));
}

// ── Calls ────────────────────────────────────────────────────────────────

/**
 * GSI4 is a *sparse* index holding only the calls that are currently in flight,
 * so the budget monitor can Query for them instead of scanning the whole table.
 * The attributes are written while a call is "calling" and removed the moment it
 * leaves that state — see `activeCallKeys` / `updateCall`.
 *
 * The same index carries the dial queue under a second partition: a "queued"
 * call sits in CALL_QUEUED, sorted by its `queueKey`, until it is dialled.
 */
const CALL_ACTIVE_PK = "CALL_ACTIVE";
const CALL_QUEUED_PK = "CALL_QUEUED";
const ACTIVE_CALL_KEYS = ["GSI4PK", "GSI4SK"];

function activeCallKeys(startedAt: string): Item {
  return { GSI4PK: CALL_ACTIVE_PK, GSI4SK: startedAt };
}

function queuedCallKeys(queueKey: string): Item {
  return { GSI4PK: CALL_QUEUED_PK, GSI4SK: queueKey };
}

export async function putCall(call: Call): Promise<void> {
  await doc.send(
    new PutCommand({
      TableName: TABLE_NAME,
      Item: {
        ...callKey(call.taskId, call.callId),
        type: "call",
        ...(call.status === "calling" ? activeCallKeys(call.startedAt ?? call.createdAt) : {}),
        ...call,
      },
    }),
  );
}

function callUpdate(taskId: string, callId: string, attrs: Partial<Call>) {
  const now = new Date().toISOString();
  const extra: Item = {};
  const remove: string[] = [];
  // Index calls by ElevenLabs conversation id so the webhook can find them.
  if (attrs.conversationId) extra.GSI2PK = `CONV#${attrs.conversationId}`;
  // Join / leave the sparse in-flight index (and the dial queue that shares it)
  // as the call's status changes, so it only ever holds live and waiting calls.
  // `undefined` status = a non-status update, leave the current membership alone.
  if (attrs.status === "calling") Object.assign(extra, activeCallKeys(attrs.startedAt ?? now));
  else if (attrs.status === "queued") {
    if (!attrs.queueKey) throw new Error("updateCall: a queued call needs a queueKey");
    Object.assign(extra, queuedCallKeys(attrs.queueKey));
  } else if (attrs.status) remove.push(...ACTIVE_CALL_KEYS);
  return {
    TableName: TABLE_NAME,
    Key: callKey(taskId, callId),
    ...buildUpdate({ ...attrs, ...extra, updatedAt: now }, remove),
  };
}

/**
 * A call that reaches a terminal status gives its slot back here, on the one
 * write every terminal path goes through (webhook, reconcile, sweep, cancel,
 * failed dial), so no path can forget to. Releasing is idempotent, and a
 * release that fails is recovered by the sweep's reaper.
 */
async function releaseSlotIfEnded(callId: string, status: CallStatus | undefined): Promise<void> {
  if (!status || !TERMINAL_CALL_STATUSES.includes(status)) return;
  try {
    await releaseCallSlot(callId);
  } catch (err) {
    console.warn(`updateCall: slot release failed for ${callId}; the sweep will reap it`, err);
  }
}

export async function updateCall(
  taskId: string,
  callId: string,
  attrs: Partial<Call> & { conversationId?: string },
): Promise<void> {
  await doc.send(new UpdateCommand(callUpdate(taskId, callId, attrs)));
  await releaseSlotIfEnded(callId, attrs.status);
}

/**
 * Update a call only if it is currently in `expected` status. Returns false if
 * the condition failed. This is the claim that keeps two dispatchers (or a
 * dispatcher and a stale queue read) from dialling the same call twice.
 */
export async function updateCallIfStatus(
  taskId: string,
  callId: string,
  expected: CallStatus,
  attrs: Partial<Call>,
): Promise<boolean> {
  const upd = callUpdate(taskId, callId, attrs);
  try {
    await doc.send(
      new UpdateCommand({
        ...upd,
        ConditionExpression: "#status = :expectedStatus",
        ExpressionAttributeNames: { ...upd.ExpressionAttributeNames, "#status": "status" },
        ExpressionAttributeValues: { ...upd.ExpressionAttributeValues, ":expectedStatus": expected },
      }),
    );
  } catch (err) {
    if (err instanceof Error && err.name === "ConditionalCheckFailedException") return false;
    throw err;
  }
  await releaseSlotIfEnded(callId, attrs.status);
  return true;
}

/**
 * Fail a call that was claimed for dialling but never got a conversation id —
 * its dispatcher died between the claim and the dial. Conditioned on the id
 * still being absent so a dial that lands late is never overwritten.
 */
export async function failUndialledCall(taskId: string, callId: string, error: string): Promise<boolean> {
  const upd = callUpdate(taskId, callId, { status: "failed", error });
  try {
    await doc.send(
      new UpdateCommand({
        ...upd,
        ConditionExpression: "#status = :calling AND attribute_not_exists(conversationId)",
        ExpressionAttributeNames: { ...upd.ExpressionAttributeNames, "#status": "status" },
        ExpressionAttributeValues: { ...upd.ExpressionAttributeValues, ":calling": "calling" },
      }),
    );
  } catch (err) {
    if (err instanceof Error && err.name === "ConditionalCheckFailedException") return false;
    throw err;
  }
  await releaseSlotIfEnded(callId, "failed");
  return true;
}

/**
 * The head of the dial queue, in dial order. One page only: a dispatcher can
 * place at most `callConcurrencyCap()` calls per run, so it never needs more.
 */
export async function listQueuedCalls(limit: number): Promise<Call[]> {
  const res = await doc.send(
    new QueryCommand({
      TableName: TABLE_NAME,
      IndexName: "GSI4",
      KeyConditionExpression: "GSI4PK = :pk",
      ExpressionAttributeValues: { ":pk": CALL_QUEUED_PK },
      Limit: limit,
    }),
  );
  return (res.Items ?? []).map((i) => clean<Call>(i));
}

export async function getCallsForTask(taskId: string): Promise<Call[]> {
  const res = await doc.send(
    new QueryCommand({
      TableName: TABLE_NAME,
      KeyConditionExpression: "PK = :pk AND begins_with(SK, :sk)",
      ExpressionAttributeValues: { ":pk": `TASK#${taskId}`, ":sk": "CALL#" },
    }),
  );
  return (res.Items ?? []).map((i) => clean<Call>(i));
}

/**
 * Every call currently in the "calling" state (budget monitor).
 *
 * Reads the sparse GSI4 index, whose size tracks the number of live calls rather
 * than the size of the table, so this stays cheap and fast as history piles up.
 */
export async function listCallingCalls(): Promise<Call[]> {
  if (SWEEP_SCAN_FALLBACK) return scanCallingCalls();
  const items: Item[] = [];
  let ExclusiveStartKey: Record<string, unknown> | undefined;
  do {
    const res = await doc.send(
      new QueryCommand({
        TableName: TABLE_NAME,
        IndexName: "GSI4",
        KeyConditionExpression: "GSI4PK = :pk",
        ExpressionAttributeValues: { ":pk": CALL_ACTIVE_PK },
        ExclusiveStartKey,
      }),
    );
    items.push(...(res.Items ?? []));
    ExclusiveStartKey = res.LastEvaluatedKey;
  } while (ExclusiveStartKey);
  return items.map((i) => clean<Call>(i));
}

/**
 * Pre-GSI4 full-table scan, kept behind SWEEP_SCAN_FALLBACK as a one-deploy
 * safety net: calls already in flight when GSI4 shipped carry no GSI4 keys and
 * are invisible to the Query. Safe to delete once a deploy has settled.
 */
async function scanCallingCalls(): Promise<Call[]> {
  const items: Item[] = [];
  let ExclusiveStartKey: Record<string, unknown> | undefined;
  do {
    const res = await doc.send(
      new ScanCommand({
        TableName: TABLE_NAME,
        FilterExpression: "#type = :call AND #status = :calling",
        ExpressionAttributeNames: { "#type": "type", "#status": "status" },
        ExpressionAttributeValues: { ":call": "call", ":calling": "calling" },
        ExclusiveStartKey,
      }),
    );
    items.push(...(res.Items ?? []));
    ExclusiveStartKey = res.LastEvaluatedKey;
  } while (ExclusiveStartKey);
  return items.map((i) => clean<Call>(i));
}

/**
 * Calls whose charge never settled (`chargePending`), for the sweep to retry.
 * A call only owes a charge once it is terminal, and terminal calls have left
 * the sparse in-flight index, so there is no GSI4 partition to query here — a
 * filtered Scan is the lookup.
 */
export async function listChargePendingCalls(): Promise<Call[]> {
  const items: Item[] = [];
  let ExclusiveStartKey: Record<string, unknown> | undefined;
  do {
    const res = await doc.send(
      new ScanCommand({
        TableName: TABLE_NAME,
        FilterExpression: "#type = :call AND chargePending = :true",
        ExpressionAttributeNames: { "#type": "type" },
        ExpressionAttributeValues: { ":call": "call", ":true": true },
        ExclusiveStartKey,
      }),
    );
    items.push(...(res.Items ?? []));
    ExclusiveStartKey = res.LastEvaluatedKey;
  } while (ExclusiveStartKey);
  return items.map((i) => clean<Call>(i));
}

/**
 * Primary key of a call item. Exported so `chargeCall` can put the call and the
 * account into one transaction without duplicating the key layout.
 */
export function callKey(taskId: string, callId: string) {
  return { PK: `TASK#${taskId}`, SK: `CALL#${callId}` };
}

/**
 * Clear the pending-charge marker on a call whose billing is settled — charged,
 * already charged, or never billable. `attribute_exists` keeps a stale key from
 * upserting a phantom call item.
 */
export async function clearChargePending(taskId: string, callId: string): Promise<void> {
  try {
    await doc.send(
      new UpdateCommand({
        TableName: TABLE_NAME,
        Key: callKey(taskId, callId),
        UpdateExpression: "REMOVE chargePending",
        ConditionExpression: "attribute_exists(SK)",
      }),
    );
  } catch (err) {
    if (err instanceof Error && err.name === "ConditionalCheckFailedException") return;
    throw err;
  }
}

/**
 * Give up on a charge that can never settle. Drops the retry marker so the call
 * leaves the sweep, but stamps `chargeWrittenOff` on the item so the forfeited
 * seconds stay auditable in the table rather than living only in a log line.
 */
export async function writeOffChargePending(taskId: string, callId: string): Promise<void> {
  try {
    await doc.send(
      new UpdateCommand({
        TableName: TABLE_NAME,
        Key: callKey(taskId, callId),
        UpdateExpression: "SET chargeWrittenOff = :now REMOVE chargePending",
        ConditionExpression: "attribute_exists(SK)",
        ExpressionAttributeValues: { ":now": new Date().toISOString() },
      }),
    );
  } catch (err) {
    if (err instanceof Error && err.name === "ConditionalCheckFailedException") return;
    throw err;
  }
}

export async function findCallByConversationId(conversationId: string): Promise<Call | null> {
  const res = await doc.send(
    new QueryCommand({
      TableName: TABLE_NAME,
      IndexName: "GSI2",
      KeyConditionExpression: "GSI2PK = :pk",
      ExpressionAttributeValues: { ":pk": `CONV#${conversationId}` },
      Limit: 1,
    }),
  );
  const item = res.Items?.[0];
  return item ? clean<Call>(item) : null;
}

// ── Call slots ───────────────────────────────────────────────────────────

/**
 * One item holds every in-flight call's slot: `holders` maps callId → the epoch
 * ms it took the slot. The cap is enforced by the condition on the write that
 * adds a holder, so concurrent launches cannot collectively exceed it. Keying
 * by callId (rather than keeping a bare counter) makes release idempotent — two
 * paths finishing the same call free one slot, not two — and lets the sweep see
 * exactly which slots are leaked.
 */
const SLOTS_KEY = { PK: "CALL_SLOTS", SK: "META" };
const DEFAULT_CALL_CONCURRENCY_CAP = 10;

/** Max calls in flight at once, across every task and user. See CLAUDE.md → "Call queue". */
export function callConcurrencyCap(): number {
  const cap = Number(process.env.CALL_CONCURRENCY_CAP);
  return Number.isInteger(cap) && cap > 0 ? cap : DEFAULT_CALL_CONCURRENCY_CAP;
}

/** Current slot holders (callId → epoch ms acquired), or null before the first call ever. */
export async function getCallSlotHolders(): Promise<Record<string, number> | null> {
  const res = await doc.send(
    new GetCommand({ TableName: TABLE_NAME, Key: SLOTS_KEY, ConsistentRead: true }),
  );
  return res.Item ? ((res.Item.holders as Record<string, number> | undefined) ?? {}) : null;
}

export type SlotClaim =
  /** This call now holds a slot. */
  | "acquired"
  /** This call already holds one — another dispatcher is dialling it. */
  | "held"
  /** The cap is reached. */
  | "full";

export async function acquireCallSlot(callId: string): Promise<SlotClaim> {
  const cap = callConcurrencyCap();
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      await doc.send(
        new UpdateCommand({
          TableName: TABLE_NAME,
          Key: SLOTS_KEY,
          UpdateExpression: "SET holders.#id = :now",
          ConditionExpression:
            "attribute_exists(holders) AND size(holders) < :cap AND attribute_not_exists(holders.#id)",
          ExpressionAttributeNames: { "#id": callId },
          ExpressionAttributeValues: { ":now": Date.now(), ":cap": cap },
        }),
      );
      return "acquired";
    } catch (err) {
      if (!(err instanceof Error) || err.name !== "ConditionalCheckFailedException") throw err;
    }
    const holders = await getCallSlotHolders();
    if (holders) {
      if (callId in holders) return "held";
      if (Object.keys(holders).length >= cap) return "full";
      continue; // a slot freed between the write and the read — try again
    }
    // First call ever: create the item, then take the slot.
    try {
      await doc.send(
        new PutCommand({
          TableName: TABLE_NAME,
          Item: { ...SLOTS_KEY, type: "callSlots", holders: {} },
          ConditionExpression: "attribute_not_exists(PK)",
        }),
      );
    } catch (err) {
      if (!(err instanceof Error) || err.name !== "ConditionalCheckFailedException") throw err;
    }
  }
  return "full";
}

/** Give a call's slot back. Returns false if it held none (already released). */
export async function releaseCallSlot(callId: string): Promise<boolean> {
  try {
    await doc.send(
      new UpdateCommand({
        TableName: TABLE_NAME,
        Key: SLOTS_KEY,
        UpdateExpression: "REMOVE holders.#id",
        ConditionExpression: "attribute_exists(holders.#id)",
        ExpressionAttributeNames: { "#id": callId },
      }),
    );
    return true;
  } catch (err) {
    if (err instanceof Error && err.name === "ConditionalCheckFailedException") return false;
    throw err;
  }
}

// ── Schedules ────────────────────────────────────────────────────────────

function scheduleItem(s: Schedule): Item {
  return {
    PK: `USER#${s.userId}`,
    SK: `SCHED#${s.scheduleId}`,
    type: "schedule",
    // Active schedules are indexed by next-run time so the tick can find due ones.
    ...(s.active ? { GSI3PK: "SCHED_DUE", GSI3SK: s.nextRunAt } : {}),
    ...s,
  };
}

export async function putSchedule(s: Schedule): Promise<void> {
  await doc.send(new PutCommand({ TableName: TABLE_NAME, Item: scheduleItem(s) }));
}

export async function getSchedule(userId: string, scheduleId: string): Promise<Schedule | null> {
  const res = await doc.send(
    new GetCommand({ TableName: TABLE_NAME, Key: { PK: `USER#${userId}`, SK: `SCHED#${scheduleId}` } }),
  );
  return res.Item ? clean<Schedule>(res.Item) : null;
}

export async function listSchedulesForUser(userId: string): Promise<Schedule[]> {
  const res = await doc.send(
    new QueryCommand({
      TableName: TABLE_NAME,
      KeyConditionExpression: "PK = :pk AND begins_with(SK, :sk)",
      ExpressionAttributeValues: { ":pk": `USER#${userId}`, ":sk": "SCHED#" },
    }),
  );
  return (res.Items ?? []).map((i) => clean<Schedule>(i));
}

/** Active schedules whose next run is due (GSI3 keyed by next-run time). */
export async function listDueSchedules(nowIso: string): Promise<Schedule[]> {
  const res = await doc.send(
    new QueryCommand({
      TableName: TABLE_NAME,
      IndexName: "GSI3",
      KeyConditionExpression: "GSI3PK = :pk AND GSI3SK <= :now",
      ExpressionAttributeValues: { ":pk": "SCHED_DUE", ":now": nowIso },
      Limit: 50,
    }),
  );
  return (res.Items ?? []).map((i) => clean<Schedule>(i));
}

export async function deleteSchedule(userId: string, scheduleId: string): Promise<void> {
  await doc.send(
    new DeleteCommand({ TableName: TABLE_NAME, Key: { PK: `USER#${userId}`, SK: `SCHED#${scheduleId}` } }),
  );
}

// ── Reports ──────────────────────────────────────────────────────────────

export async function putReport(report: Report): Promise<void> {
  await doc.send(
    new PutCommand({
      TableName: TABLE_NAME,
      Item: { PK: `TASK#${report.taskId}`, SK: "REPORT", type: "report", ...report },
    }),
  );
}

export async function getReport(taskId: string): Promise<Report | null> {
  const res = await doc.send(
    new GetCommand({ TableName: TABLE_NAME, Key: { PK: `TASK#${taskId}`, SK: "REPORT" } }),
  );
  return res.Item ? clean<Report>(res.Item) : null;
}

// ── Webhook idempotency ──────────────────────────────────────────────────

/**
 * How long a delivery may hold an event before another one may steal it. A
 * delivery that dies mid-flight (timeout, OOM, kill) can't clean up after
 * itself, so this is how long Stripe's retries wait before re-running it —
 * short enough that the event isn't stranded, comfortably above the webhook
 * Lambda's 29s timeout so a live delivery is never re-run underneath itself.
 */
const EVENT_LEASE_SECONDS = 2 * 60;

/** How long a *completed* marker sticks around before TTL reaps it. */
const EVENT_MARKER_TTL_DAYS = 30;

function eventKey(eventId: string) {
  return { PK: `STRIPE_EVENT#${eventId}`, SK: "META" };
}

export type StripeEventClaim =
  /** This delivery owns the event; pass `token` back to complete or release it. */
  | { outcome: "claimed"; token: string }
  /** A previous delivery already finished this event — ack and do nothing. */
  | { outcome: "completed" }
  /** Another delivery holds a live lease — ask Stripe to retry later. */
  | { outcome: "in_flight" };

/**
 * Take a lease on a Stripe event id. Stripe delivers at least once and retries
 * whenever we answer 5xx, so the same event can arrive more than once and the
 * handlers below it re-grant call minutes.
 *
 * The marker is written *before* processing (so concurrent deliveries don't
 * both run) but only becomes durable in `completeStripeEvent` once handling
 * succeeded. Until then it is a lease that expires, so a delivery killed
 * mid-flight can't wedge the event as a permanent "duplicate" and lose it.
 */
export async function claimStripeEvent(eventId: string): Promise<StripeEventClaim> {
  const token = randomUUID();
  const nowSecs = Math.floor(Date.now() / 1000);
  try {
    await doc.send(
      new PutCommand({
        TableName: TABLE_NAME,
        Item: {
          ...eventKey(eventId),
          type: "stripeEvent",
          token,
          claimedAt: new Date().toISOString(),
          leaseExpiresAt: nowSecs + EVENT_LEASE_SECONDS,
          ttl: nowSecs + EVENT_MARKER_TTL_DAYS * 24 * 60 * 60,
        },
        // Free if nobody holds it, or if an unfinished lease has expired.
        ConditionExpression:
          "attribute_not_exists(PK) OR (attribute_not_exists(completedAt) AND leaseExpiresAt < :now)",
        ExpressionAttributeValues: { ":now": nowSecs },
      }),
    );
    return { outcome: "claimed", token };
  } catch (err) {
    if (!(err instanceof Error) || err.name !== "ConditionalCheckFailedException") throw err;
  }
  // Someone else holds the marker — read it to see whether they finished. The
  // read must be strongly consistent: an eventually-consistent one can miss a
  // just-written completedAt and report a finished event as still in flight,
  // costing a pointless Stripe retry.
  const res = await doc.send(
    new GetCommand({ TableName: TABLE_NAME, Key: eventKey(eventId), ConsistentRead: true }),
  );
  return res.Item?.completedAt ? { outcome: "completed" } : { outcome: "in_flight" };
}

/**
 * Turn our lease into the durable record that this event was handled. Returns
 * false if the lease was stolen meanwhile (we ran past it), in which case the
 * work still landed — the handlers are idempotent — but another delivery may
 * redo it.
 */
export async function completeStripeEvent(eventId: string, token: string): Promise<boolean> {
  const nowSecs = Math.floor(Date.now() / 1000);
  try {
    await doc.send(
      new UpdateCommand({
        TableName: TABLE_NAME,
        Key: eventKey(eventId),
        UpdateExpression: "SET completedAt = :at, #ttl = :ttl REMOVE leaseExpiresAt",
        ConditionExpression: "#token = :token",
        ExpressionAttributeNames: { "#token": "token", "#ttl": "ttl" },
        ExpressionAttributeValues: {
          ":at": new Date().toISOString(),
          ":ttl": nowSecs + EVENT_MARKER_TTL_DAYS * 24 * 60 * 60,
          ":token": token,
        },
      }),
    );
    return true;
  } catch (err) {
    if (err instanceof Error && err.name === "ConditionalCheckFailedException") return false;
    throw err;
  }
}

/**
 * Drop our lease after a failed attempt so Stripe's retry runs immediately
 * instead of waiting it out. Conditioned on our own token so we never delete a
 * lease that a concurrent delivery has since taken, and on the event not being
 * completed so we never erase a durable marker.
 */
export async function releaseStripeEvent(eventId: string, token: string): Promise<void> {
  try {
    await doc.send(
      new DeleteCommand({
        TableName: TABLE_NAME,
        Key: eventKey(eventId),
        ConditionExpression: "#token = :token AND attribute_not_exists(completedAt)",
        ExpressionAttributeNames: { "#token": "token" },
        ExpressionAttributeValues: { ":token": token },
      }),
    );
  } catch (err) {
    // Not ours any more (stolen or completed) — leave it alone.
    if (err instanceof Error && err.name === "ConditionalCheckFailedException") return;
    throw err;
  }
}
