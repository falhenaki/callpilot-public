import { describe, expect, it } from "vitest";
import { isValidCron, nextCronRun } from "./cron";

describe("nextCronRun", () => {
  // Fixed reference point so the assertions never depend on the wall clock.
  const from = new Date("2026-08-20T12:00:00.000Z");

  it("returns the next UTC occurrence", () => {
    expect(nextCronRun("0 9 * * *", "UTC", from)).toBe("2026-08-21T09:00:00.000Z");
    expect(nextCronRun("0 15 * * *", "UTC", from)).toBe("2026-08-20T15:00:00.000Z");
    expect(nextCronRun("*/15 * * * *", "UTC", from)).toBe("2026-08-20T12:15:00.000Z");
  });

  it("interprets the expression in the given timezone", () => {
    // 09:00 in Riyadh (UTC+3) is 06:00 UTC — the next one is the following day.
    expect(nextCronRun("0 9 * * *", "Asia/Riyadh", from)).toBe("2026-08-21T06:00:00.000Z");
    // 09:00 in New York (UTC-4 in August) is 13:00 UTC — still ahead of `from`.
    expect(nextCronRun("0 9 * * *", "America/New_York", from)).toBe("2026-08-20T13:00:00.000Z");
  });

  it("defaults to UTC when the timezone is absent or blank", () => {
    const utc = nextCronRun("0 9 * * *", "UTC", from);
    expect(nextCronRun("0 9 * * *", undefined, from)).toBe(utc);
    expect(nextCronRun("0 9 * * *", "", from)).toBe(utc);
  });

  it("honours day-of-week schedules", () => {
    // 2026-08-20 is a Thursday; the next Monday is the 24th.
    expect(nextCronRun("0 9 * * 1", "UTC", from)).toBe("2026-08-24T09:00:00.000Z");
  });

  it("throws on an expression it cannot parse", () => {
    expect(() => nextCronRun("not a cron", "UTC", from)).toThrow();
  });
});

describe("isValidCron", () => {
  it("accepts well-formed expressions", () => {
    expect(isValidCron("0 9 * * *")).toBe(true);
    expect(isValidCron("*/15 * * * *")).toBe(true);
    expect(isValidCron("0 9 * * 1-5")).toBe(true);
    expect(isValidCron("0 9 * * MON")).toBe(true);
  });

  it("rejects malformed expressions instead of throwing", () => {
    expect(isValidCron("not a cron")).toBe(false);
    expect(isValidCron("99 99 * * *")).toBe(false);
    expect(isValidCron("0 25 * * *")).toBe(false); // hour out of range
    expect(isValidCron("0 9 32 * *")).toBe(false); // day out of range
    expect(isValidCron("0 9 * * 8")).toBe(false); // weekday out of range
  });

  it("accepts short expressions and an empty one — callers must reject those first", () => {
    // cron-parser pads missing fields with "*", so "" reads as "* * * * *"
    // (every minute). Both call sites (createSchedule, mcpTools's
    // create_schedule) short-circuit on a falsy cron before asking, so the
    // empty case is unreachable — but that guard is load-bearing, so pin the
    // behaviour here: if this ever flips, the `!body.cron` checks can go.
    expect(isValidCron("")).toBe(true);
    expect(isValidCron("* * *")).toBe(true);
  });
});
