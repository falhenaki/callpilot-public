import { actionFailed, describeAction, sanitize } from "./transcriptDisplay";
import { TERMINAL_CALL_STATUSES, type Call, type TranscriptAction, type TranscriptTurn } from "./types";

export { actionFailed, actionOutcome, describeAction, describeCall } from "./transcriptDisplay";

/**
 * Transcript plumbing: turning ElevenLabs' raw turns into `TranscriptTurn[]`,
 * and rendering those back out for the reporter prompt / MCP results.
 *
 * The reason this exists: ElevenLabs puts every tool call the agent made —
 * the keypad digits it pressed, why it hung up, and each tool's result — on
 * turns whose `message` is **null**. Filtering those out (which is what we
 * used to do) threw away every action the agent took, so the report could
 * neither state that the agent pressed 4 nor contradict a `call.summary`
 * claiming it did. Actions are kept as `TranscriptTurn.actions` and rendered
 * as explicit bracketed lines, e.g. `Agent [pressed keypad: 4] -> success`.
 */

/** Raw turn shape from GET /v1/convai/conversations/{id} and the post-call webhook. */
export interface RawTranscriptTurn {
  role?: string;
  message?: string | null;
  tool_calls?: (RawToolCall | null)[] | null;
  tool_results?: (RawToolResult | null)[] | null;
}

interface RawToolCall {
  request_id?: string | null;
  tool_name?: string | null;
  /** ElevenLabs sends params as a JSON *string*; some payloads use an object. */
  params_as_json?: string | null;
  params?: unknown;
}

interface RawToolResult {
  request_id?: string | null;
  tool_name?: string | null;
  result_value?: unknown;
  is_error?: boolean | null;
  /** False when the tool was requested but never actually executed. */
  tool_has_been_called?: boolean | null;
}

const MAX_PARAM_CHARS = 160;
const MAX_RESULT_CHARS = 200;

function truncate(s: string, max: number): string {
  return s.length > max ? `${s.slice(0, max - 1)}…` : s;
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

/** Flatten tool params to short scalar strings; nested values are JSON-stringified. */
function normalizeParams(call: RawToolCall): Record<string, string> | undefined {
  // Prefer params_as_json, but only when it parses to a plain object. Anything
  // else (scalar, array, unparseable) falls back to a usable `params` object,
  // and failing that to the raw JSON string — never to nothing.
  let raw: unknown = call.params;
  if (typeof call.params_as_json === "string" && call.params_as_json.trim()) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(call.params_as_json);
    } catch {
      parsed = undefined;
    }
    if (isPlainObject(parsed)) raw = parsed;
    else if (!isPlainObject(raw)) raw = { params: call.params_as_json };
  }
  if (!isPlainObject(raw)) return undefined;

  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(raw)) {
    // Deliberate: `false` and `0` are kept (they are real arguments); null,
    // undefined and "" carry nothing worth a line in the report.
    if (value === null || value === undefined || value === "") continue;
    const str = typeof value === "object" ? JSON.stringify(value) : String(value);
    const clean = sanitize(str);
    if (clean) out[key] = truncate(clean, MAX_PARAM_CHARS);
  }
  return Object.keys(out).length ? out : undefined;
}

/** Collapse a tool result payload into a short one-line string. */
function normalizeResult(value: unknown): string | undefined {
  if (value === null || value === undefined) return undefined;
  const str = typeof value === "object" ? JSON.stringify(value) : String(value);
  const clean = sanitize(str);
  return clean ? truncate(clean, MAX_RESULT_CHARS) : undefined;
}

function toAction(
  toolName: string,
  call: RawToolCall | undefined,
  result: RawToolResult | undefined,
): TranscriptAction {
  const params = call ? normalizeParams(call) : undefined;
  const resultText = result ? normalizeResult(result.result_value) : undefined;
  // Three distinct facts, kept distinct: no result arrived at all (pending),
  // a result arrived saying the tool never ran (not_executed), or it ran.
  const status: TranscriptAction["status"] = !result
    ? "pending"
    : result.tool_has_been_called === false
      ? "not_executed"
      : result.is_error
        ? "error"
        : "success";
  return {
    tool: sanitize(toolName),
    ...(params ? { params } : {}),
    status,
    ...(resultText ? { result: resultText } : {}),
  };
}

/**
 * Pair a tool call with one of its own turn's results when request_ids can't do
 * it — either side may be missing one, and a mismatch used to leave the call
 * looking like it never reported back AND emit its result again as an orphan.
 * A result is fair game unless another call claims its id.
 */
function matchResultIndex(
  results: RawToolResult[],
  claimed: Set<number>,
  calledIds: Set<string>,
  toolName: string,
  callIndex: number,
): number {
  const available = (i: number): RawToolResult | undefined => {
    const r = results[i];
    if (!r || claimed.has(i)) return undefined;
    return !r.request_id || !calledIds.has(r.request_id) ? r : undefined;
  };
  for (let i = 0; i < results.length; i++) {
    if (available(i)?.tool_name?.trim() === toolName) return i;
  }
  const byOrdinal = available(callIndex);
  if (byOrdinal && !byOrdinal.tool_name) return callIndex;
  return -1;
}

/**
 * Map ElevenLabs' raw transcript into stored turns. Turns are kept when they
 * carry spoken text **or** at least one tool call; only genuinely empty turns
 * are dropped.
 */
export function mapTranscript(raw: RawTranscriptTurn[] | undefined | null): TranscriptTurn[] {
  const turns = (raw ?? []).filter((t): t is RawTranscriptTurn => Boolean(t));

  // Results usually sit on the same turn as their call, but pair by request_id
  // across the whole transcript so a late-arriving result still lands on its
  // action. A repeated request_id is the same result reported twice; the last
  // one is the settled one.
  const resultsById = new Map<string, RawToolResult>();
  const calledIds = new Set<string>();
  for (const turn of turns) {
    for (const r of turn.tool_results ?? []) {
      if (r?.request_id) resultsById.set(r.request_id, r);
    }
    for (const c of turn.tool_calls ?? []) {
      if (c?.request_id) calledIds.add(c.request_id);
    }
  }

  /** request_ids already rendered — some payloads echo a call turn twice. */
  const emitted = new Set<string>();
  const out: TranscriptTurn[] = [];

  for (const turn of turns) {
    const message = typeof turn.message === "string" ? turn.message.trim() : "";
    const results = (turn.tool_results ?? []).filter((r): r is RawToolResult => Boolean(r));
    /** Result indices already paired to a call on this turn. */
    const claimed = new Set<number>();
    const actions: TranscriptAction[] = [];

    (turn.tool_calls ?? []).forEach((call, index) => {
      if (!call) return;
      const name = call.tool_name?.trim();
      if (!name) return;
      let result: RawToolResult | undefined;
      if (call.request_id) {
        if (emitted.has(call.request_id)) return;
        emitted.add(call.request_id);
        result = resultsById.get(call.request_id);
      }
      // No id, or an id nothing answered: fall back to this turn's own results.
      if (!result) {
        const idx = matchResultIndex(results, claimed, calledIds, name, index);
        if (idx >= 0) {
          claimed.add(idx);
          result = results[idx];
        }
      }
      actions.push(toAction(name, call, result));
    });

    // A result no call anywhere claims (e.g. a tool invoked before the
    // transcript window) still tells us the tool ran.
    results.forEach((result, index) => {
      if (claimed.has(index)) return;
      if (result.request_id && calledIds.has(result.request_id)) return;
      const name = result.tool_name?.trim();
      if (!name) return;
      actions.push(toAction(name, undefined, result));
    });

    if (!message && actions.length === 0) continue;
    out.push({
      // An action-only turn is the agent's, whatever ElevenLabs labels the role
      // — the report states bracketed lines are the agent's actions, so a
      // "tool"/"system"/missing role must not be attributed to the far end. A
      // turn that also has speech keeps its own role, so the far end's words
      // are never relabelled (renderTranscript still attributes the action
      // lines themselves to the agent).
      role: turn.role === "agent" || (!message && actions.length > 0) ? "agent" : "user",
      message,
      ...(actions.length ? { actions } : {}),
    });
  }
  return out;
}

export interface RenderTranscriptOptions {
  /** Label for `user` turns (the far end). Defaults to "Business". */
  otherLabel?: string;
  /** Prefix put in front of every line (used for indented MCP output). */
  indent?: string;
}

/**
 * Render turns as prose lines plus explicit bracketed action lines. One turn
 * always yields whole lines: speech and the speaker label are flattened to a
 * single line so neither the far end nor a business name can inject a newline
 * and forge an action line of its own.
 */
export function renderTranscript(
  turns: TranscriptTurn[],
  opts: RenderTranscriptOptions = {},
): string {
  // otherLabel is user-supplied (the business name) — sanitize it like any
  // other untrusted text, and drop `:` so it can't fake a second speaker.
  const otherLabel = sanitize(opts.otherLabel ?? "Business").replace(/:/g, "") || "Business";
  const indent = opts.indent ?? "";
  const lines: string[] = [];
  for (const turn of turns) {
    const who = turn.role === "agent" ? "Agent" : otherLabel;
    const message = turn.message.replace(/\s+/g, " ").trim();
    if (message) lines.push(`${indent}${who}: ${message}`);
    // Actions are always the agent's, whatever the turn's role says.
    for (const action of turn.actions ?? []) {
      lines.push(`${indent}Agent ${describeAction(action)}`);
    }
  }
  return lines.join("\n");
}

/** True once a turn carries actual speech (as opposed to tool actions only). */
export function hasSpeech(turns: TranscriptTurn[] | undefined): boolean {
  return (turns ?? []).some((t) => t.message.trim().length > 0);
}

/**
 * Whether a call's outcome looks off enough that its transcript should travel
 * with the summary rather than waiting to be asked for: a failed call, a failed
 * tool action, or a finished call that produced nothing to read. These are
 * exactly the calls whose report is least safe to take on trust.
 */
export function callLooksUnsuccessful(call: Call): boolean {
  if (call.status === "failed" || call.error) return true;
  const turns = call.transcript ?? [];
  if (TERMINAL_CALL_STATUSES.includes(call.status) && !hasSpeech(turns)) return true;
  return turns.some((t) => t.actions?.some(actionFailed));
}
