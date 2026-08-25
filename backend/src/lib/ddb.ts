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
 */
const CALL_ACTIVE_PK = "CALL_ACTIVE";
const ACTIVE_CALL_KEYS = ["GSI4PK", "GSI4SK"];

function activeCallKeys(startedAt: string): Item {
  return { GSI4PK: CALL_ACTIVE_PK, GSI4SK: startedAt };
}

export async function putCall(call: Call): Promise<void> {
  await doc.send(
    new PutCommand({
      TableName: TABLE_NAME,
      Item: {
        PK: `TASK#${call.taskId}`,
        SK: `CALL#${call.callId}`,
        type: "call",
        ...(call.status === "calling" ? activeCallKeys(call.startedAt ?? call.createdAt) : {}),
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
  const now = new Date().toISOString();
  const extra: Item = {};
  const remove: string[] = [];
  // Index calls by ElevenLabs conversation id so the webhook can find them.
  if (attrs.conversationId) extra.GSI2PK = `CONV#${attrs.conversationId}`;
  // Join / leave the sparse in-flight index as the call's status changes, so it
  // only ever holds live calls. `undefined` status = a non-status update, leave
  // the current membership alone.
  if (attrs.status === "calling") Object.assign(extra, activeCallKeys(attrs.startedAt ?? now));
  else if (attrs.status) remove.push(...ACTIVE_CALL_KEYS);
  await doc.send(
    new UpdateCommand({
      TableName: TABLE_NAME,
      Key: { PK: `TASK#${taskId}`, SK: `CALL#${callId}` },
      ...buildUpdate({ ...attrs, ...extra, updatedAt: now }, remove),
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
