import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { defaultCountries, isE164, normalizePhone, type PhoneContext } from "./phone.ts";

/** What createTask/createSchedule actually do: normalize, then E.164-validate. */
function accept(raw: string, ctx?: PhoneContext): string | null {
  const normalized = normalizePhone(raw, defaultCountries(ctx));
  return isE164(normalized) ? normalized : null;
}

const SAUDI: PhoneContext = { language: "ar", callbackNumber: "+966501112222" };
const US: PhoneContext = { language: "en", callbackNumber: "+12025550117" };

describe("normalizePhone", () => {
  it("keeps US formats working as before", () => {
    assert.equal(accept("(202) 555-0117"), "+12025550117");
    assert.equal(accept("2025550117"), "+12025550117");
    assert.equal(accept("202.555.0117"), "+12025550117");
    assert.equal(accept("+1-202-555-0117"), "+12025550117");
    assert.equal(accept("1 (202) 555-0117"), "+12025550117");
  });

  it("still takes US numbers on an Arabic call from a US account", () => {
    assert.equal(accept("(202) 555-0117", { ...US, language: "ar" }), "+12025550117");
    assert.equal(accept("2025550117", { ...US, language: "ar" }), "+12025550117");
    // …and a Saudi local number on that same call, which NANP can't be.
    assert.equal(accept("0551234567", { ...US, language: "ar" }), "+966551234567");
  });

  it("passes E.164 input through whatever the language is", () => {
    assert.equal(accept("+966551234567"), "+966551234567");
    assert.equal(accept("+966 55 123 4567", { language: "en" }), "+966551234567");
    assert.equal(accept("+44 20 7946 0018"), "+442079460018");
    assert.equal(accept("+39 06 1234 5678"), "+390612345678");
  });

  it("rejects an international number over a country code that isn't real", () => {
    assert.equal(accept("+1234567"), null); // not a NANP national number
    assert.equal(accept("+99912345678"), null); // 999 is not an assigned country code
    assert.equal(accept("001234567"), null); // the same digits, the other spelling
    assert.equal(accept("0099912345678"), null);
  });

  it("reads a Saudi local number against the Arabic call language", () => {
    assert.equal(accept("0551234567", { language: "ar" }), "+966551234567");
    assert.equal(accept("055 123 4567", { language: "ar" }), "+966551234567");
  });

  it("keeps a local number in the account's own country, not the language's", () => {
    // The exact wrong-number risk this PR exists to prevent, one country over:
    // a UAE or Palestinian account on an Arabic call must not dial Saudi.
    assert.equal(
      accept("0551234567", { language: "ar", callbackNumber: "+971501234567" }),
      "+971551234567",
    );
    assert.equal(
      accept("0599123456", { language: "ar", callbackNumber: "+970591112222" }),
      "+970599123456",
    );
    assert.equal(accept("0551234567", SAUDI), "+966551234567");
    assert.equal(accept("07911123456", { callbackNumber: "+442079460018" }), "+447911123456");
  });

  it("falls through to the next candidate when the digits can't fit the first", () => {
    // Qatar has no trunk prefix, so "05…" is not a Qatari number — the Arabic
    // language candidate takes it instead of the account's country.
    assert.equal(
      accept("0551234567", { language: "ar", callbackNumber: "+97455123456" }),
      "+966551234567",
    );
    // Saudi national numbers are 9 digits, so a bare NANP-shaped 10 isn't one.
    assert.equal(accept("2025550117", SAUDI), "+12025550117");
  });

  it("never turns a Saudi local number into a US number", () => {
    assert.equal(normalizePhone("0551234567"), "0551234567");
    assert.equal(accept("0551234567"), null);
    assert.equal(accept("0551234567", { language: "en" }), null);
    assert.notEqual(accept("0551234567", { language: "ar" }), "+10551234567");
  });

  it("only strips a leading 0 where it is a trunk prefix", () => {
    // Italy keeps the 0 (+39 06 …) — stripping it would dial a mobile.
    assert.equal(accept("0612345678", { callbackNumber: "+393331234567" }), "+390612345678");
    // Qatar has no trunk prefix at all, and nothing else can take the number.
    assert.equal(accept("055123456", { callbackNumber: "+97455123456" }), null);
  });

  it("requires a plausible national-number length before adding a country code", () => {
    assert.equal(accept("0123456", { language: "ar" }), null); // too short for +966
    assert.equal(accept("05512345678901", { language: "ar" }), null); // too long
    assert.equal(accept("0551234567", { language: "ar" }), "+966551234567"); // just right
    assert.equal(accept("0096655"), null); // and the same over the 00 prefix
  });

  it("rejects numbers that carry no usable country code", () => {
    assert.equal(accept("520-0017"), null); // local, no area code
    assert.equal(accept("1234567890"), null); // not a NANP national number
    assert.equal(accept(""), null);
    assert.equal(accept("no digits here"), null);
  });
});

describe("defaultCountries", () => {
  it("falls back to NANP", () => {
    assert.deepEqual(defaultCountries(), ["1"]);
    assert.deepEqual(defaultCountries({}), ["1"]);
    assert.deepEqual(defaultCountries({ language: "en" }), ["1"]);
    assert.deepEqual(defaultCountries({ language: "de" }), ["1"]);
  });

  it("offers the country the Arabic call language suggests", () => {
    assert.deepEqual(defaultCountries({ language: "ar" }), ["966", "1"]);
    assert.deepEqual(defaultCountries({ language: "ar-SA" }), ["966", "1"]);
  });

  it("puts the account's own country first", () => {
    assert.deepEqual(defaultCountries({ language: "en", callbackNumber: "+966551234567" }), [
      "966",
      "1",
    ]);
    assert.deepEqual(defaultCountries({ language: "ar", callbackNumber: "+971501234567" }), [
      "971",
      "966",
      "1",
    ]);
    assert.deepEqual(defaultCountries({ language: "ar", callbackNumber: "+12025550117" }), [
      "1",
      "966",
    ]);
  });

  it("ignores a callback number it can't read a country from", () => {
    assert.deepEqual(defaultCountries({ callbackNumber: "+99912345678" }), ["1"]); // no such country
    assert.deepEqual(defaultCountries({ callbackNumber: "2025550117" }), ["1"]); // not E.164
    assert.deepEqual(defaultCountries({ language: "ar", callbackNumber: "not a number" }), [
      "966",
      "1",
    ]);
  });
});
