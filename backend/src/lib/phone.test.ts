import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { defaultCountry, isE164, normalizePhone } from "./phone.ts";

/** What createTask/createSchedule actually do: normalize, then E.164-validate. */
function accept(raw: string, ctx?: Parameters<typeof defaultCountry>[0]): string | null {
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
    // The account wins over the language — an Arabic call from a UK account.
    assert.equal(
      accept("07911123456", { language: "ar", callbackNumber: "+442079460018" }),
      "+447911123456",
    );
  });

  it("never turns a Saudi local number into a US number", () => {
    // No country hint: rejected rather than dialed as +1055…
    assert.equal(normalizePhone("0551234567"), "0551234567");
    assert.equal(accept("0551234567"), null);
    assert.equal(accept("0551234567", { language: "en" }), null);
    assert.notEqual(accept("0551234567", { language: "ar" }), "+10551234567");
  });

  it("accepts the 00 international access prefix", () => {
    assert.equal(accept("00966551234567"), "+966551234567");
    assert.equal(accept("00 966 55 123 4567", { language: "ar" }), "+966551234567");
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

  it("prefers the account callback number's country", () => {
    assert.equal(defaultCountry({ language: "ar", callbackNumber: "+12025550117" }), "1");
    assert.equal(defaultCountry({ language: "en", callbackNumber: "+966551234567" }), "966");
    assert.equal(defaultCountry({ language: "en", callbackNumber: "+442079460018" }), "44");
    assert.equal(defaultCountry({ language: "ar", callbackNumber: "not a number" }), "966");
  });
});
