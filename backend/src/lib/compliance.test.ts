import { describe, expect, it } from "vitest";
import { isEuRegulatedNumber } from "./compliance";

describe("isEuRegulatedNumber", () => {
  it("matches EU-27 numbers", () => {
    expect(isEuRegulatedNumber("+4930901820")).toBe(true); // Germany
    expect(isEuRegulatedNumber("+33123456789")).toBe(true); // France
    expect(isEuRegulatedNumber("+390612345678")).toBe(true); // Italy
    expect(isEuRegulatedNumber("+35312345678")).toBe(true); // Ireland
    expect(isEuRegulatedNumber("+35712345678")).toBe(true); // Cyprus
  });

  it("matches EEA members that are not in the EU", () => {
    expect(isEuRegulatedNumber("+3541234567")).toBe(true); // Iceland
    expect(isEuRegulatedNumber("+42312345")).toBe(true); // Liechtenstein
    expect(isEuRegulatedNumber("+4712345678")).toBe(true); // Norway
  });

  it("ignores spaces and dashes in a formatted number", () => {
    expect(isEuRegulatedNumber("+33 1 23 45 67 89")).toBe(true);
    expect(isEuRegulatedNumber("+49-30-901820")).toBe(true);
  });

  it("excludes the UK and Switzerland, which sit under different regimes", () => {
    expect(isEuRegulatedNumber("+442079460958")).toBe(false); // UK
    expect(isEuRegulatedNumber("+41442345678")).toBe(false); // Switzerland
  });

  it("excludes non-EU numbers", () => {
    expect(isEuRegulatedNumber("+12025550117")).toBe(false); // US
    expect(isEuRegulatedNumber("+966501234567")).toBe(false); // Saudi Arabia
    expect(isEuRegulatedNumber("+81312345678")).toBe(false); // Japan
  });

  it("does not match a country code that merely appears mid-number", () => {
    // +1 (430) … contains "430" but is a US number, not Liechtenstein.
    expect(isEuRegulatedNumber("+14305551234")).toBe(false);
    expect(isEuRegulatedNumber("")).toBe(false);
    // A number without the leading + is not E.164 and must not match.
    expect(isEuRegulatedNumber("4930901820")).toBe(false);
  });
});
