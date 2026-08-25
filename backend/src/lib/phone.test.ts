import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { defaultCountry, isE164, normalizePhone, type PhoneContext } from "./phone.ts";

/** What createTask/createSchedule actually do: normalize, then E.164-validate. */
function accept(raw: string, ctx?: PhoneContext): string | null {
  const normalized = normalizePhone(raw, defaultCountry(ctx));
  return isE164(normalized) ? normalized : null;
}

describe("normalizePhone", () => {
  it("keeps US formats working as before", () => {
    assert.equal(accept("(202) 555-0117"), "+12025550117");
    assert.equal(accept("2025550117"), "+12025550117");
    assert.equal(accept("202.555.0117"), "+12025550117");
    assert.equal(accept("+1-202-555-0117"), "+12025550117");
    assert.equal(accept("1 (202) 555-0117"), "+12025550117");
  });

  it("passes E.164 input through whatever the language is", () => {
    assert.equal(accept("+966551234567"), "+966551234567");
    assert.equal(accept("+966 55 123 4567", { language: "en" }), "+966551234567");
    assert.equal(accept("+44 20 7946 0018"), "+442079460018");
  });

  it("reads a Saudi local number against the Arabic call language", () => {
    assert.equal(accept("0551234567", { language: "ar" }), "+966551234567");
    assert.equal(accept("055 123 4567", { language: "ar" }), "+966551234567");
  });

  it("reads a local number against the account's own callback number", () => {
    assert.equal(accept("0551234567", { callbackNumber: "+966501112222" }), "+966551234567");
    assert.equal(accept("07911123456", { callbackNumber: "+442079460018" }), "+447911123456");
  });

  it("never turns a Saudi local number into a US number", () => {
    // No country hint: rejected rather than dialed as +1055…
    assert.equal(normalizePhone("0551234567"), "0551234567");
    assert.equal(accept("0551234567"), null);
    assert.equal(accept("0551234567", { language: "en" }), null);
    assert.equal(accept("0551234567", { callbackNumber: "+12025550117" }), null);
    assert.notEqual(accept("0551234567", { language: "ar" }), "+10551234567");
  });

  it("only strips a leading 0 where it is a trunk prefix", () => {
    // Italy keeps the 0 (+39 06 …), so stripping it would dial a mobile.
    assert.equal(accept("0612345678", { callbackNumber: "+393331234567" }), null);
    // Qatar has no trunk prefix at all.
    assert.equal(accept("055123456", { callbackNumber: "+97455123456" }), null);
  });

  it("requires a plausible national-number length before adding a country code", () => {
    assert.equal(accept("0123456", { language: "ar" }), null); // too short for +966
    assert.equal(accept("05512345678901", { language: "ar" }), null); // too long
    assert.equal(accept("0551234567", { language: "ar" }), "+966551234567"); // just right
  });

  it("accepts the 00 international access prefix, but only over a real number", () => {
    assert.equal(accept("00966551234567"), "+966551234567");
    assert.equal(accept("00 966 55 123 4567", { language: "ar" }), "+966551234567");
    assert.equal(accept("001234567"), null); // not a NANP national number
    assert.equal(accept("0099912345678"), null); // 999 is not an assigned country code
    assert.equal(accept("0096655"), null); // too short for Saudi Arabia
  });

  it("rejects numbers that carry no usable country code", () => {
    assert.equal(accept("520-0017"), null); // local, no area code
    assert.equal(accept("2025550117", { language: "ar" }), null); // ambiguous 10 digits
    assert.equal(accept("1234567890"), null); // not a NANP national number
    assert.equal(accept(""), null);
    assert.equal(accept("no digits here"), null);
  });
});

describe("defaultCountry", () => {
  it("defaults to NANP", () => {
    assert.equal(defaultCountry(), "1");
    assert.equal(defaultCountry({}), "1");
    assert.equal(defaultCountry({ language: "en" }), "1");
    assert.equal(defaultCountry({ language: "de" }), "1");
  });

  it("maps the Arabic call language to Saudi Arabia", () => {
    assert.equal(defaultCountry({ language: "ar" }), "966");
    assert.equal(defaultCountry({ language: "ar-SA" }), "966");
  });

  it("uses the account callback number when the language says nothing", () => {
    assert.equal(defaultCountry({ language: "en", callbackNumber: "+966551234567" }), "966");
    assert.equal(defaultCountry({ language: "en", callbackNumber: "+442079460018" }), "44");
    assert.equal(defaultCountry({ callbackNumber: "+12025550117" }), "1");
  });

  it("lets an explicitly chosen language outrank the account's country", () => {
    // The callback is where the user is; the language is who they're calling.
    assert.equal(defaultCountry({ language: "ar", callbackNumber: "+12025550117" }), "966");
    assert.equal(defaultCountry({ language: "ar", callbackNumber: "not a number" }), "966");
  });

  it("ignores a callback number that isn't a placeable E.164 number", () => {
    assert.equal(defaultCountry({ callbackNumber: "+99912345678" }), "1"); // no such country
    assert.equal(defaultCountry({ callbackNumber: "+9665512" }), "1"); // too short for +966
    assert.equal(defaultCountry({ callbackNumber: "2025550117" }), "1"); // not E.164
  });
});
