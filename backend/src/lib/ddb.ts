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
import type { Call, Report, Schedule, Task, TaskStatus } from "./types";

const TABLE_NAME = process.env.TABLE_NAME ?? "";

const doc = DynamoDBDocumentClient.from(new DynamoDBClient({}), {
  marshallOptions: { removeUndefinedValues: true },
});

type Item = Record<string, unknown>;

/** Strip table key attributes before returning items to callers. */
function clean<T>(item: Item): T {
  const { PK, SK, GSI1PK, GSI1SK, GSI2PK, GSI3PK, GSI3SK, type, ...rest } = item;
  return rest as T;
}

function buildUpdate(attrs: Item) {
  const names: Record<string, string> = {};
  const values: Record<string, unknown> = {};
  const sets: string[] = [];
  for (const [key, value] of Object.entries(attrs)) {
    if (value === undefined) continue;
    names[`#${key}`] = key;
    values[`:${key}`] = value;
    sets.push(`#${key} = :${key}`);
  }
  return {
    UpdateExpression: `SET ${sets.join(", ")}`,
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

export async function putCall(call: Call): Promise<void> {
  await doc.send(
    new PutCommand({
      TableName: TABLE_NAME,
      Item: {
        PK: `TASK#${call.taskId}`,
        SK: `CALL#${call.callId}`,
        type: "call",
        ...call,
      },
    }),
  );
}

export async function updateCall(
  taskId: string,
  callId: string,
  attrs: Partial<Call> & { conversationId?: string },
): Promise<void> {
  const extra: Item = {};
  // Index calls by ElevenLabs conversation id so the webhook can find them.
  if (attrs.conversationId) extra.GSI2PK = `CONV#${attrs.conversationId}`;
  await doc.send(
    new UpdateCommand({
      TableName: TABLE_NAME,
      Key: { PK: `TASK#${taskId}`, SK: `CALL#${callId}` },
      ...buildUpdate({ ...attrs, ...extra, updatedAt: new Date().toISOString() }),
    }),
  );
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

/** Scan for all calls currently in the "calling" state (budget monitor). */
export async function listCallingCalls(): Promise<Call[]> {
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
 * Mark a call as charged exactly once. Returns true if this caller won the race
 * (so it should deduct the duration); false if it was already charged.
 */
export async function markCallCharged(taskId: string, callId: string): Promise<boolean> {
  try {
    await doc.send(
      new UpdateCommand({
        TableName: TABLE_NAME,
        Key: { PK: `TASK#${taskId}`, SK: `CALL#${callId}` },
        UpdateExpression: "SET charged = :true",
        ConditionExpression: "attribute_not_exists(charged) OR charged = :false",
        ExpressionAttributeValues: { ":true": true, ":false": false },
      }),
    );
    return true;
  } catch (err) {
    if (err instanceof Error && err.name === "ConditionalCheckFailedException") return false;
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

/** How long processed-event markers stick around before TTL reaps them. */
const EVENT_MARKER_TTL_DAYS = 30;

/**
 * Claim a Stripe event id exactly once. Returns true if this caller won the
 * claim (so it should process the event); false if a previous delivery already
 * claimed it. Stripe delivers at least once and retries on 5xx, so without this
 * a redelivery would re-run the handler and re-grant call minutes.
 *
 * Markers carry a TTL so the table doesn't grow unbounded.
 */
export async function claimStripeEvent(eventId: string): Promise<boolean> {
  try {
    await doc.send(
      new PutCommand({
        TableName: TABLE_NAME,
        Item: {
          PK: `STRIPE_EVENT#${eventId}`,
          SK: "META",
          type: "stripeEvent",
          claimedAt: new Date().toISOString(),
          ttl: Math.floor(Date.now() / 1000) + EVENT_MARKER_TTL_DAYS * 24 * 60 * 60,
        },
        ConditionExpression: "attribute_not_exists(PK)",
      }),
    );
    return true;
  } catch (err) {
    if (err instanceof Error && err.name === "ConditionalCheckFailedException") return false;
    throw err;
  }
}

/**
 * Drop a claim so Stripe's retry of the same event can be processed again.
 * Called when handling failed — the marker should only outlive a delivery that
 * actually succeeded.
 */
export async function releaseStripeEvent(eventId: string): Promise<void> {
  await doc.send(
    new DeleteCommand({
      TableName: TABLE_NAME,
      Key: { PK: `STRIPE_EVENT#${eventId}`, SK: "META" },
    }),
  );
}
