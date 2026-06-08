import parser from "cron-parser";

/** Compute the next fire time (ISO UTC) for a cron expression in a timezone. */
export function nextCronRun(cron: string, timezone?: string, from?: Date): string {
  const interval = parser.parseExpression(cron, {
    currentDate: from ?? new Date(),
    tz: timezone || "UTC",
  });
  return interval.next().toDate().toISOString();
}

export function isValidCron(cron: string): boolean {
  try {
    parser.parseExpression(cron);
    return true;
  } catch {
    return false;
  }
}
