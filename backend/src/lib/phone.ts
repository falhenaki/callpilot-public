/**
 * Phone-number normalization shared by task and schedule creation (HTTP
 * handlers and the MCP tools).
 *
 * The rule this module exists to enforce: never invent a country code, and
 * never attach one to digits that can't be a national number in that country.
 * A number written in a national format ("0551234567", "(202) 555-0117") only
 * says which country it belongs to when we already have a hint — the call
 * language, or the account's own callback number. Guessing wrong doesn't fail
 * loudly; it dials a real stranger in another country on the user's behalf, so
 * anything we can't place comes back as bare digits and gets rejected with a
 * message asking for the country code.
 */

/** E.164: "+" then 7–15 digits, the first of them non-zero. */
export const PHONE_RE = /^\+[1-9]\d{6,14}$/;

export function isE164(value: string): boolean {
  return PHONE_RE.test(value);
}

/** The North American Numbering Plan. */
const NANP = "1";

/** Fallback when neither the language nor the account says otherwise. */
export const DEFAULT_COUNTRY = NANP;

/** A NANP national number: area code and exchange both start 2–9. */
const NANP_NATIONAL_RE = /^[2-9]\d{2}[2-9]\d{6}$/;

/** E.164 total length, country code included. */
const MAX_E164_DIGITS = 15;

/** Shortest national number we'll accept for a country we have no rules for. */
const MIN_UNKNOWN_NSN = 7;

/**
 * Assigned E.164 country calling codes. Used to tell a real country code from
 * a mistyped one, so "00" + junk can't become a dialable-looking number. The
 * set is prefix-free, so the 1/2/3-digit lookups below are unambiguous.
 */
const CALLING_CODES = new Set([
  "1", "7",
  "20", "27", "30", "31", "32", "33", "34", "36", "39", "40", "41", "43", "44", "45", "46",
  "47", "48", "49", "51", "52", "53", "54", "55", "56", "57", "58", "60", "61", "62", "63",
  "64", "65", "66", "81", "82", "84", "86", "90", "91", "92", "93", "94", "95", "98",
  "211", "212", "213", "216", "218", "220", "221", "222", "223", "224", "225", "226", "227",
  "228", "229", "230", "231", "232", "233", "234", "235", "236", "237", "238", "239", "240",
  "241", "242", "243", "244", "245", "246", "247", "248", "249", "250", "251", "252", "253",
  "254", "255", "256", "257", "258", "260", "261", "262", "263", "264", "265", "266", "267",
  "268", "269", "290", "291", "297", "298", "299",
  "350", "351", "352", "353", "354", "355", "356", "357", "358", "359", "370", "371", "372",
  "373", "374", "375", "376", "377", "378", "379", "380", "381", "382", "383", "385", "386",
  "387", "389", "420", "421", "423",
  "500", "501", "502", "503", "504", "505", "506", "507", "508", "509", "590", "591", "592",
  "593", "594", "595", "596", "597", "598", "599",
  "670", "672", "673", "674", "675", "676", "677", "678", "679", "680", "681", "682", "683",
  "685", "686", "687", "688", "689", "690", "691", "692",
  "850", "852", "853", "855", "856", "880", "886",
  "960", "961", "962", "963", "964", "965", "966", "967", "968", "970", "971", "972", "973",
  "974", "975", "976", "977", "992", "993", "994", "995", "996", "998",
]);

interface CountryRules {
  /** Min/max national-number length, country code excluded. */
  nsn: [number, number];
  /**
   * True where a national number is written with a leading 0 that the country
   * code replaces (Saudi 05X…, UK 07X…). Left unset for countries with no
   * trunk prefix (NANP, most of the Gulf) and for countries whose leading 0 is
   * part of the number and must be kept (Italy) — there, a leading 0 is not
   * something we can strip, so the input is rejected instead.
   */
  trunkPrefix?: boolean;
}

/**
 * National-number rules per country code. Deliberately partial: it covers the
 * markets this product serves (the Gulf and wider MENA, NANP) plus the common
 * origins of our users, and everything else falls back to the generic length
 * checks. Adding a country here is how you make its local format work.
 */
const COUNTRIES: Record<string, CountryRules> = {
  "1": { nsn: [10, 10] }, // NANP — no trunk prefix
  "966": { nsn: [9, 9], trunkPrefix: true }, // Saudi Arabia — 05XXXXXXXX
  "971": { nsn: [8, 9], trunkPrefix: true }, // UAE
  "973": { nsn: [8, 8] }, // Bahrain — no trunk prefix
  "974": { nsn: [8, 8] }, // Qatar — no trunk prefix
  "965": { nsn: [8, 8] }, // Kuwait — no trunk prefix
  "968": { nsn: [8, 8] }, // Oman — no trunk prefix
  "962": { nsn: [8, 9], trunkPrefix: true }, // Jordan
  "961": { nsn: [7, 8], trunkPrefix: true }, // Lebanon
  "963": { nsn: [9, 9], trunkPrefix: true }, // Syria
  "964": { nsn: [9, 10], trunkPrefix: true }, // Iraq
  "967": { nsn: [8, 9], trunkPrefix: true }, // Yemen
  "970": { nsn: [9, 9], trunkPrefix: true }, // Palestine
  "972": { nsn: [8, 9], trunkPrefix: true }, // Israel
  "20": { nsn: [9, 10], trunkPrefix: true }, // Egypt
  "212": { nsn: [9, 9], trunkPrefix: true }, // Morocco
  "213": { nsn: [9, 9], trunkPrefix: true }, // Algeria
  "218": { nsn: [9, 9], trunkPrefix: true }, // Libya
  "249": { nsn: [9, 9], trunkPrefix: true }, // Sudan
  "44": { nsn: [9, 10], trunkPrefix: true }, // United Kingdom
  "33": { nsn: [9, 9], trunkPrefix: true }, // France
  "49": { nsn: [6, 11], trunkPrefix: true }, // Germany
  "31": { nsn: [9, 9], trunkPrefix: true }, // Netherlands
  "39": { nsn: [6, 11] }, // Italy — the leading 0 is part of the number
  "90": { nsn: [10, 10], trunkPrefix: true }, // Türkiye
  "91": { nsn: [10, 10], trunkPrefix: true }, // India
  "92": { nsn: [10, 10], trunkPrefix: true }, // Pakistan
  "880": { nsn: [10, 10], trunkPrefix: true }, // Bangladesh
  "94": { nsn: [9, 9], trunkPrefix: true }, // Sri Lanka
  "63": { nsn: [10, 10], trunkPrefix: true }, // Philippines
  "62": { nsn: [9, 11], trunkPrefix: true }, // Indonesia
  "61": { nsn: [9, 9], trunkPrefix: true }, // Australia
  "27": { nsn: [9, 9], trunkPrefix: true }, // South Africa
  "234": { nsn: [10, 10], trunkPrefix: true }, // Nigeria
  "254": { nsn: [9, 9], trunkPrefix: true }, // Kenya
};

/** The assigned calling code an E.164 number starts with, or null. */
function callingCodeOf(digits: string): string | null {
  for (const len of [1, 2, 3]) {
    const code = digits.slice(0, len);
    if (code.length === len && CALLING_CODES.has(code)) return code;
  }
  return null;
}

/** Could `nsn` be a national number in `country`? */
function isPlausibleNsn(country: string, nsn: string): boolean {
  if (country === NANP) return NANP_NATIONAL_RE.test(nsn);
  const rules = COUNTRIES[country];
  if (rules) return nsn.length >= rules.nsn[0] && nsn.length <= rules.nsn[1];
  return nsn.length >= MIN_UNKNOWN_NSN && country.length + nsn.length <= MAX_E164_DIGITS;
}

/** The country code of an E.164 number, or null if it isn't a placeable one. */
export function dialingCode(e164: string | undefined): string | null {
  if (!e164 || !isE164(e164)) return null;
  const digits = e164.slice(1);
  const code = callingCodeOf(digits);
  if (!code || !isPlausibleNsn(code, digits.slice(code.length))) return null;
  return code;
}

/**
 * Call languages that point at a country. English is the default and says
 * nothing about where the callee is, so it isn't listed — Arabic calls use the
 * Saudi dialect and the Saudi/Gulf voices, so "ar" means +966.
 */
const LANGUAGE_COUNTRY: Record<string, string> = { ar: "966" };

export interface PhoneContext {
  /** Task/schedule call language ("en", "ar"). */
  language?: string;
  /** Account callback number in E.164 — the account's own country. */
  callbackNumber?: string;
}

/**
 * Country code to assume for numbers written without one. A non-default call
 * language is a per-call choice about who is being called, so it outranks the
 * account's callback number, which is a static profile default; English (or no
 * language) carries no signal, so the callback decides, and NANP is the floor.
 */
export function defaultCountry(ctx?: PhoneContext): string {
  const lang = (ctx?.language ?? "").trim().toLowerCase().split(/[-_]/)[0] ?? "";
  return LANGUAGE_COUNTRY[lang] ?? dialingCode(ctx?.callbackNumber) ?? DEFAULT_COUNTRY;
}

/**
 * Coerce a human-entered phone number into E.164. People (and the intake LLM)
 * write "+1-202-555-0117", "(202) 555-0117", "202.555.0117", "0551234567" —
 * strip the formatting rather than reject it, but only attach a country code
 * when the input or `country` says which one, and only when what's left is a
 * plausible national number there. Anything else comes back as bare digits,
 * which fails `isE164` so the caller can ask for the country code instead of
 * dialing a guess.
 */
export function normalizePhone(raw: string, country: string = DEFAULT_COUNTRY): string {
  const trimmed = (raw ?? "").trim();
  if (!trimmed) return "";
  const digits = trimmed.replace(/\D/g, "");
  if (!digits) return "";

  // Already international, and stated as such — take it as given.
  if (trimmed.startsWith("+")) return `+${digits}`;

  // The "00" international access prefix, but only over a real country code
  // and a plausible number — "001234567" is a typo, not a call to +1 234567.
  if (digits.startsWith("00")) {
    const rest = digits.slice(2);
    const code = callingCodeOf(rest);
    if (code && isPlausibleNsn(code, rest.slice(code.length))) return `+${rest}`;
    return digits;
  }

  // NANP written with its country code: 1 + 10 national digits.
  if (digits.length === 11 && digits.startsWith(NANP) && NANP_NATIONAL_RE.test(digits.slice(1))) {
    return `+${digits}`;
  }

  // National format with a trunk prefix the country code replaces (Saudi
  // 05XXXXXXXX, UK 07XXXXXXXXX) — only for countries that actually use one,
  // and only when the rest is the right length for a number there.
  if (digits.startsWith("0") && COUNTRIES[country]?.trunkPrefix) {
    const nsn = digits.slice(1);
    if (isPlausibleNsn(country, nsn)) return `+${country}${nsn}`;
    return digits;
  }

  // Bare national number — only where the hint says NANP, since a bare
  // 10-digit string is a Saudi mobile just as plausibly as a US line.
  if (country === NANP && NANP_NATIONAL_RE.test(digits)) return `+${NANP}${digits}`;

  // No country code, and nothing that tells us which one to add.
  return digits;
}
