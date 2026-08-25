import { describe, expect, it } from "vitest";
import { normalizeBusinesses, normalizePhone, validateTaskInput } from "./createTask";

describe("normalizePhone", () => {
  it("strips human formatting from a NANP number", () => {
    expect(normalizePhone("+1-202-555-0117")).toBe("+12025550117");
    expect(normalizePhone("(202) 555-0117")).toBe("+12025550117");
    expect(normalizePhone("202.555.0117")).toBe("+12025550117");
    expect(normalizePhone("  +1 (202) 555 0117  ")).toBe("+12025550117");
  });

  it("assumes US/Canada only for a bare 10-digit number", () => {
    expect(normalizePhone("2025550117")).toBe("+12025550117");
    expect(normalizePhone("12025550117")).toBe("+12025550117");
  });

  it("keeps a non-US country code instead of forcing +1", () => {
    // Regression guard: Saudi numbers must survive normalization intact —
    // rewriting them to +1 dials a wrong (and billable) US number.
    expect(normalizePhone("+966 50 123 4567")).toBe("+966501234567");
    expect(normalizePhone("+966-11-234-5678")).toBe("+966112345678");
    expect(normalizePhone("+44 20 7946 0958")).toBe("+442079460958");
    expect(normalizePhone("+49 30 901820")).toBe("+4930901820");
  });

  it("returns an empty string when there is nothing dialable", () => {
    expect(normalizePhone("")).toBe("");
    expect(normalizePhone("   ")).toBe("");
    expect(normalizePhone("call the front desk")).toBe("");
    expect(normalizePhone(undefined as unknown as string)).toBe("");
  });
});

describe("normalizeBusinesses", () => {
  it("trims names and normalizes phone numbers", () => {
    expect(
      normalizeBusinesses([{ name: "  Al Baik  ", phoneNumber: "(202) 555-0117" }]),
    ).toEqual([{ name: "Al Baik", phoneNumber: "+12025550117" }]);
  });

  it("drops entries that carry neither a name nor a number", () => {
    expect(
      normalizeBusinesses([
        { name: "", phoneNumber: "" },
        { name: "   ", phoneNumber: "not a number" },
        { name: "Kept", phoneNumber: "" },
        { name: "", phoneNumber: "+14155551234" },
      ]),
    ).toEqual([
      { name: "Kept", phoneNumber: "" },
      { name: "", phoneNumber: "+14155551234" },
    ]);
  });

  it("tolerates missing input and missing fields", () => {
    expect(normalizeBusinesses([])).toEqual([]);
    expect(normalizeBusinesses(undefined as unknown as never[])).toEqual([]);
    expect(normalizeBusinesses([{} as never])).toEqual([]);
  });
});

describe("validateTaskInput", () => {
  const ok = {
    description: "Ask about opening hours",
    businesses: [{ name: "Al Baik", phoneNumber: "+966501234567" }],
  };

  it("accepts a well-formed task", () => {
    expect(validateTaskInput(ok)).toBeNull();
  });

  it("accepts numbers that only become E.164 after normalization", () => {
    expect(
      validateTaskInput({ ...ok, businesses: [{ name: "Al Baik", phoneNumber: "(202) 555-0117" }] }),
    ).toBeNull();
  });

  it("requires a non-blank description", () => {
    expect(validateTaskInput({ ...ok, description: "   " })).toBe("description is required");
    expect(validateTaskInput({ businesses: ok.businesses })).toBe("description is required");
  });

  it("requires at least one business", () => {
    expect(validateTaskInput({ ...ok, businesses: [] })).toBe(
      "At least one business is required",
    );
    expect(validateTaskInput({ description: ok.description })).toBe(
      "At least one business is required",
    );
  });

  it("caps a task at 10 businesses", () => {
    const many = Array.from({ length: 11 }, (_, i) => ({
      name: `Shop ${i}`,
      phoneNumber: "+14155551234",
    }));
    expect(validateTaskInput({ ...ok, businesses: many })).toBe("At most 10 businesses per task");
    expect(validateTaskInput({ ...ok, businesses: many.slice(0, 10) })).toBeNull();
  });

  it("requires every business to have a name", () => {
    expect(
      validateTaskInput({ ...ok, businesses: [{ name: "", phoneNumber: "+14155551234" }] }),
    ).toBe("Every business needs a name");
  });

  it("rejects a number that is not valid E.164", () => {
    expect(
      validateTaskInput({ ...ok, businesses: [{ name: "Al Baik", phoneNumber: "12345" }] }),
    ).toMatch(/Invalid phone number for "Al Baik"/);
    // Leading zero after the + is not a valid country code.
    expect(
      validateTaskInput({ ...ok, businesses: [{ name: "Al Baik", phoneNumber: "+0123456789" }] }),
    ).toMatch(/Invalid phone number/);
    // Longer than E.164's 15-digit maximum.
    expect(
      validateTaskInput({ ...ok, businesses: [{ name: "Al Baik", phoneNumber: "+1234567890123456" }] }),
    ).toMatch(/Invalid phone number/);
  });
});
