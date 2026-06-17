/**
 * A task draft captured from a logged-out visitor on the landing page. We let
 * people start describing the call they want handled *before* asking them to
 * sign up — building commitment — then carry the draft through signup and seed
 * the task flow with it. (Behavioral: commitment & consistency + sunk-cost.)
 */
export const DRAFT_KEY = "callpilot:draft";

export function saveDraft(description: string): void {
  const d = description.trim();
  if (d) {
    try {
      localStorage.setItem(DRAFT_KEY, d);
    } catch {
      /* ignore storage failures */
    }
  }
}

export function takeDraft(): string | null {
  try {
    const d = localStorage.getItem(DRAFT_KEY);
    if (d) localStorage.removeItem(DRAFT_KEY);
    return d;
  } catch {
    return null;
  }
}

export function hasDraft(): boolean {
  try {
    return !!localStorage.getItem(DRAFT_KEY);
  } catch {
    return false;
  }
}

/**
 * A fully-built task held across the Stripe Checkout redirect. When a visitor
 * places a call but needs a card first, we stash the task here, send them to
 * Checkout, and create it on return (so they don't lose their work).
 */
const PENDING_KEY = "callpilot:pendingTask";

export interface PendingTask {
  description: string;
  businesses: { name: string; phoneNumber: string }[];
  voiceId?: string;
  language?: string;
  context?: string;
  budgetMinutes?: number;
  style?: string[];
}

export function savePendingTask(task: PendingTask): void {
  try {
    localStorage.setItem(PENDING_KEY, JSON.stringify(task));
  } catch {
    /* ignore */
  }
}

export function takePendingTask(): PendingTask | null {
  try {
    const raw = localStorage.getItem(PENDING_KEY);
    if (raw) localStorage.removeItem(PENDING_KEY);
    return raw ? (JSON.parse(raw) as PendingTask) : null;
  } catch {
    return null;
  }
}

/**
 * The plan a visitor chose on the pricing page before signing up. Carried
 * through signup so we send them straight to Stripe Checkout for that plan.
 */
const PLAN_KEY = "callpilot:plan";

export function savePlanIntent(tier: string): void {
  try {
    localStorage.setItem(PLAN_KEY, tier);
  } catch {
    /* ignore */
  }
}

export function takePlanIntent(): string | null {
  try {
    const t = localStorage.getItem(PLAN_KEY);
    if (t) localStorage.removeItem(PLAN_KEY);
    return t;
  } catch {
    return null;
  }
}
