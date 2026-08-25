import { describe, expect, it } from "vitest";
import { defaultCountries, isE164, normalizePhone, type PhoneContext } from "./phone";

/** What createTask/createSchedule actually do: normalize, then E.164-validate. */
function accept(raw: string, ctx?: PhoneContext): string | null {
  const normalized = normalizePhone(raw, defaultCountries(ctx));
  return isE164(normalized) ? normalized : null;
}

const SAUDI: PhoneContext = { language: "ar", callbackNumber: "+966501112222" };
const US: PhoneContext = { language: "en", callbackNumber: "+12025550117" };

describe("normalizePhone", () => {
  it("keeps US formats working as before", () => {
    expect(accept("(202) 555-0117")).toEqual("+12025550117");
    expect(accept("2025550117")).toEqual("+12025550117");
    expect(accept("202.555.0117")).toEqual("+12025550117");
    expect(accept("+1-202-555-0117")).toEqual("+12025550117");
    expect(accept("1 (202) 555-0117")).toEqual("+12025550117");
  });

  it("still takes US numbers on an Arabic call from a US account", () => {
    expect(accept("(202) 555-0117", { ...US, language: "ar" })).toEqual("+12025550117");
    expect(accept("2025550117", { ...US, language: "ar" })).toEqual("+12025550117");
    // …and a Saudi local number on that same call, which NANP can't be.
    expect(accept("0551234567", { ...US, language: "ar" })).toEqual("+966551234567");
  });

  it("passes E.164 input through whatever the language is", () => {
    expect(accept("+966551234567")).toEqual("+966551234567");
    expect(accept("+966 55 123 4567", { language: "en" })).toEqual("+966551234567");
    expect(accept("+44 20 7946 0018")).toEqual("+442079460018");
    expect(accept("+39 06 1234 5678")).toEqual("+390612345678");
  });

  it("rejects an international number over a country code that isn't real", () => {
    expect(accept("+1234567")).toEqual(null); // not a NANP national number
    expect(accept("+99912345678")).toEqual(null); // 999 is not an assigned country code
    expect(accept("001234567")).toEqual(null); // the same digits, the other spelling
    expect(accept("0099912345678")).toEqual(null);
  });

  it("reads a Saudi local number against the Arabic call language", () => {
    expect(accept("0551234567", { language: "ar" })).toEqual("+966551234567");
    expect(accept("055 123 4567", { language: "ar" })).toEqual("+966551234567");
  });

  it("keeps a local number in the account's own country, not the language's", () => {
    // The exact wrong-number risk this PR exists to prevent, one country over:
    // a UAE or Palestinian account on an Arabic call must not dial Saudi.
    expect(accept("0551234567", { language: "ar", callbackNumber: "+971501234567" })).toEqual("+971551234567");
    expect(accept("0599123456", { language: "ar", callbackNumber: "+970591112222" })).toEqual("+970599123456");
    expect(accept("0551234567", SAUDI)).toEqual("+966551234567");
    expect(accept("07911123456", { callbackNumber: "+442079460018" })).toEqual("+447911123456");
  });

  it("falls through to the next candidate when the digits can't fit the first", () => {
    // Qatar has no trunk prefix, so "05…" is not a Qatari number — the Arabic
    // language candidate takes it instead of the account's country.
    expect(accept("0551234567", { language: "ar", callbackNumber: "+97455123456" })).toEqual("+966551234567");
    // Saudi national numbers are 9 digits, so a bare NANP-shaped 10 isn't one.
    expect(accept("2025550117", SAUDI)).toEqual("+12025550117");
  });

  it("never turns a Saudi local number into a US number", () => {
    expect(normalizePhone("0551234567")).toEqual("0551234567");
    expect(accept("0551234567")).toEqual(null);
    expect(accept("0551234567", { language: "en" })).toEqual(null);
    expect(accept("0551234567", { language: "ar" })).not.toEqual("+10551234567");
  });

  it("only strips a leading 0 where it is a trunk prefix", () => {
    // Italy keeps the 0 (+39 06 …) — stripping it would dial a mobile.
    expect(accept("0612345678", { callbackNumber: "+393331234567" })).toEqual("+390612345678");
    // Qatar has no trunk prefix at all, and nothing else can take the number.
    expect(accept("055123456", { callbackNumber: "+97455123456" })).toEqual(null);
  });

  it("requires a plausible national-number length before adding a country code", () => {
    expect(accept("0123456", { language: "ar" })).toEqual(null); // too short for +966
    expect(accept("05512345678901", { language: "ar" })).toEqual(null); // too long
    expect(accept("0551234567", { language: "ar" })).toEqual("+966551234567"); // just right
    expect(accept("0096655")).toEqual(null); // and the same over the 00 prefix
  });

  it("rejects numbers that carry no usable country code", () => {
    expect(accept("520-0017")).toEqual(null); // local, no area code
    expect(accept("1234567890")).toEqual(null); // not a NANP national number
    expect(accept("")).toEqual(null);
    expect(accept("no digits here")).toEqual(null);
  });
});

describe("defaultCountries", () => {
  it("falls back to NANP", () => {
    expect(defaultCountries()).toEqual(["1"]);
    expect(defaultCountries({})).toEqual(["1"]);
    expect(defaultCountries({ language: "en" })).toEqual(["1"]);
    expect(defaultCountries({ language: "de" })).toEqual(["1"]);
  });

  it("offers the country the Arabic call language suggests", () => {
    expect(defaultCountries({ language: "ar" })).toEqual(["966", "1"]);
    expect(defaultCountries({ language: "ar-SA" })).toEqual(["966", "1"]);
  });

  it("puts the account's own country first", () => {
    expect(defaultCountries({ language: "en", callbackNumber: "+966551234567" })).toEqual([
      "966",
      "1",
    ]);
    expect(defaultCountries({ language: "ar", callbackNumber: "+971501234567" })).toEqual([
      "971",
      "966",
      "1",
    ]);
    expect(defaultCountries({ language: "ar", callbackNumber: "+12025550117" })).toEqual([
      "1",
      "966",
    ]);
  });

  it("ignores a callback number it can't read a country from", () => {
    expect(defaultCountries({ callbackNumber: "+99912345678" })).toEqual(["1"]); // no such country
    expect(defaultCountries({ callbackNumber: "2025550117" })).toEqual(["1"]); // not E.164
    expect(defaultCountries({ language: "ar", callbackNumber: "not a number" })).toEqual([
      "966",
      "1",
    ]);
  });
});
