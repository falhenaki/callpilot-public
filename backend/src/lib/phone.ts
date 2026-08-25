/**
 * Phone-number normalization shared by task and schedule creation (HTTP
 * handlers and the MCP tools).
 *
 * The rule this module exists to enforce: never invent a country code. A
 * number written in a national format ("0551234567", "(202) 555-0117") only
 * tells us which country it belongs to when we already have a hint — the call
 * language, or the account's own callback number. Guessing wrong doesn't fail
 * loudly; it dials a real stranger in another country on the user's behalf.
 */

/** E.164: "+" then 7–15 digits, the first of them non-zero. */
export const PHONE_RE = /^\+[1-9]\d{6,14}$/;

export function isE164(value: string): boolean {
  return PHONE_RE.test(value);
}

/** The North American Numbering Plan — the one country code with no trunk prefix. */
const NANP = "1";

/** Fallback when neither the language nor the account says otherwise. */
export const DEFAULT_COUNTRY = NANP;

/** A NANP national number: area code and exchange both start 2–9. */
const NANP_NATIONAL_RE = /^[2-9]\d{2}[2-9]\d{6}$/;

/** E.164 country codes that are a single digit. */
const ONE_DIGIT_CODES = new Set(["1", "7"]);

/** E.164 country codes that are two digits — everything else is three. */
const TWO_DIGIT_CODES = new Set([
  "20", "27", "30", "31", "32", "33", "34", "36", "39", "40", "41", "43", "44", "45", "46",
  "47", "48", "49", "51", "52", "53", "54", "55", "56", "57", "58", "60", "61", "62", "63",
  "64", "65", "66", "81", "82", "84", "86", "90", "91", "92", "93", "94", "95", "98",
]);

/** The country code of an E.164 number, or null if it isn't one. */
export function dialingCode(e164: string | undefined): string | null {
  if (!e164 || !isE164(e164)) return null;
  const digits = e164.slice(1);
  const one = digits.slice(0, 1);
  if (ONE_DIGIT_CODES.has(one)) return one;
  const two = digits.slice(0, 2);
  if (TWO_DIGIT_CODES.has(two)) return two;
  return digits.slice(0, 3);
}

/**
 * Where a caller speaking this language most likely dials from. Arabic calls
 * use the Saudi dialect and the Saudi/Gulf voices, so "ar" means +966.
 */
const LANGUAGE_COUNTRY: Record<string, string> = { en: NANP, ar: "966" };

export interface PhoneContext {
  /** Task/schedule call language ("en", "ar"). */
  language?: string;
  /** Account callback number in E.164 — the account's own country. */
  callbackNumber?: string;
}

/**
 * Country code to assume for numbers written without one. The account's own
 * callback number is the strongest signal (it is where the user actually is);
 * the call language is the fallback, and English/unset means NANP as before.
 */
export function defaultCountry(ctx?: PhoneContext): string {
  const fromAccount = dialingCode(ctx?.callbackNumber);
  if (fromAccount) return fromAccount;
  const lang = (ctx?.language ?? "").trim().toLowerCase().split(/[-_]/)[0] ?? "";
  return LANGUAGE_COUNTRY[lang] ?? DEFAULT_COUNTRY;
}

/**
 * Coerce a human-entered phone number into E.164. People (and the intake LLM)
 * write "+1-202-555-0117", "(202) 555-0117", "202.555.0117", "0551234567" —
 * strip the formatting rather than reject it, but only attach a country code
 * when the input or `country` actually says which one. Anything left ambiguous
 * comes back as bare digits, which fails `isE164` so the caller can ask for the
 * country code instead of dialing a guess.
 */
export function normalizePhone(raw: string, country: string = DEFAULT_COUNTRY): string {
  const trimmed = (raw ?? "").trim();
  if (!trimmed) return "";
  const digits = trimmed.replace(/\D/g, "");
  if (!digits) return "";

  // Already international: "+966…", or the "00" international access prefix.
  if (trimmed.startsWith("+")) return `+${digits}`;
  if (digits.startsWith("00")) return `+${digits.slice(2)}`;

  // NANP written with its country code: 1 + 10 national digits.
  if (digits.length === 11 && digits.startsWith(NANP) && NANP_NATIONAL_RE.test(digits.slice(1))) {
    return `+${digits}`;
  }

  // National format with a trunk prefix, which the country code replaces:
  // Saudi mobiles are written 05XXXXXXXX, UK numbers 07XXX XXXXXX. NANP has no
  // trunk prefix, so a leading 0 there is not a national number — leave it.
  if (digits.startsWith("0") && country !== NANP) {
    return `+${country}${digits.slice(1)}`;
  }

  // Bare national number — only where the hint says NANP, since a bare
  // 10-digit string is a Saudi mobile just as plausibly as a US line.
  if (country === NANP && NANP_NATIONAL_RE.test(digits)) return `+${NANP}${digits}`;

  // No country code, and nothing that tells us which one to add.
  return digits;
}
