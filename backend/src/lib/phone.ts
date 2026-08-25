/**
 * Phone-number normalization shared by task and schedule creation (HTTP
 * handlers and the MCP tools).
 *
 * The rule this module exists to enforce: never invent a country code, and
 * never attach one to digits that can't be a national number in that country.
 * A number written in a national format ("0551234567", "(202) 555-0117") only
 * says which country it belongs to when we already have a hint — the account's
 * own callback number, or the call language. Guessing wrong doesn't fail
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

/** Last resort when neither the account nor the language says otherwise. */
export const DEFAULT_COUNTRY = NANP;

/** A NANP national number: area code and exchange both start 2–9. */
const NANP_NATIONAL_RE = /^[2-9]\d{2}[2-9]\d{6}$/;

/** E.164 total length, country code included. */
const MAX_E164_DIGITS = 15;

/**
 * Shortest national number we'll accept for a country we have no rules for.
 * Deliberately permissive — some numbering plans really are this short (Faroe
 * Islands, Kiribati), and for unlisted countries the assigned-calling-code
 * check below is what separates a real number from a typo.
 */
const MIN_UNKNOWN_NSN = 4;

/**
 * Assigned E.164 country calling codes. Used to tell a real country code from
 * a mistyped one, so neither "+" nor "00" can turn junk into a dialable-looking
 * number. The set is prefix-free, so the 1/2/3-digit lookups are unambiguous.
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
  /**
   * Min/max national-number length, country code excluded. Ranges are drawn
   * wide on purpose: this exists to catch a truncated or mistyped number, not
   * to be an authority on a numbering plan, and a range that is too tight
   * rejects somebody's perfectly good landline.
   */
  nsn: [number, number];
  /**
   * How a leading 0 in a national-format number is handled. "strip" — it is a
   * trunk prefix the country code replaces (Saudi 05X…, UK 07X…). "keep" — it
   * is part of the number and the country code goes in front of it (Italy).
   * Unset — national numbers there never start with 0 (NANP, most of the
   * Gulf), so a leading 0 is a typo and the input is rejected.
   */
  leadingZero?: "strip" | "keep";
}

/**
 * National-number rules per country code. Deliberately partial: it covers the
 * markets this product serves (the Gulf and wider MENA, NANP) plus the common
 * origins of our users, and anything else falls back to the generic length
 * check. Adding a country here is how you make its local format work.
 */
const COUNTRIES: Record<string, CountryRules> = {
  "1": { nsn: [10, 10] }, // NANP — no trunk prefix
  "966": { nsn: [9, 9], leadingZero: "strip" }, // Saudi Arabia — 05XXXXXXXX
  "971": { nsn: [8, 9], leadingZero: "strip" }, // UAE
  "973": { nsn: [8, 8] }, // Bahrain — no trunk prefix
  "974": { nsn: [8, 8] }, // Qatar — no trunk prefix
  "965": { nsn: [8, 8] }, // Kuwait — no trunk prefix
  "968": { nsn: [8, 8] }, // Oman — no trunk prefix
  "962": { nsn: [8, 9], leadingZero: "strip" }, // Jordan
  "961": { nsn: [7, 8], leadingZero: "strip" }, // Lebanon
  "963": { nsn: [8, 9], leadingZero: "strip" }, // Syria
  "964": { nsn: [8, 10], leadingZero: "strip" }, // Iraq
  "967": { nsn: [7, 9], leadingZero: "strip" }, // Yemen
  "970": { nsn: [8, 9], leadingZero: "strip" }, // Palestine
  "972": { nsn: [8, 9], leadingZero: "strip" }, // Israel
  "20": { nsn: [8, 10], leadingZero: "strip" }, // Egypt
  "212": { nsn: [9, 9], leadingZero: "strip" }, // Morocco
  "213": { nsn: [8, 9], leadingZero: "strip" }, // Algeria
  "218": { nsn: [8, 9], leadingZero: "strip" }, // Libya
  "249": { nsn: [9, 9], leadingZero: "strip" }, // Sudan
  "44": { nsn: [9, 10], leadingZero: "strip" }, // United Kingdom
  "33": { nsn: [9, 9], leadingZero: "strip" }, // France
  "49": { nsn: [5, 12], leadingZero: "strip" }, // Germany
  "31": { nsn: [9, 9], leadingZero: "strip" }, // Netherlands
  "39": { nsn: [6, 11], leadingZero: "keep" }, // Italy — the 0 is part of the number
  "90": { nsn: [10, 10], leadingZero: "strip" }, // Türkiye
  "91": { nsn: [8, 10], leadingZero: "strip" }, // India
  "92": { nsn: [9, 10], leadingZero: "strip" }, // Pakistan
  "880": { nsn: [8, 10], leadingZero: "strip" }, // Bangladesh
  "94": { nsn: [9, 9], leadingZero: "strip" }, // Sri Lanka
  "63": { nsn: [9, 10], leadingZero: "strip" }, // Philippines
  "62": { nsn: [8, 12], leadingZero: "strip" }, // Indonesia
  "61": { nsn: [8, 9], leadingZero: "strip" }, // Australia
  "27": { nsn: [9, 9], leadingZero: "strip" }, // South Africa
  "234": { nsn: [7, 10], leadingZero: "strip" }, // Nigeria
  "254": { nsn: [9, 9], leadingZero: "strip" }, // Kenya
};

/** The assigned calling code a string of E.164 digits starts with, or null. */
function callingCodeOf(digits: string): string | null {
  for (const len of [1, 2, 3]) {
    const code = digits.slice(0, len);
    if (code.length === len && CALLING_CODES.has(code)) return code;
  }
  return null;
}

/** Could `nsn` be a national number in `country`? */
function isPlausibleNsn(country: string, nsn: string): boolean {
  if (country.length + nsn.length > MAX_E164_DIGITS) return false;
  if (country === NANP) return NANP_NATIONAL_RE.test(nsn);
  const rules = COUNTRIES[country];
  if (rules) return nsn.length >= rules.nsn[0] && nsn.length <= rules.nsn[1];
  return nsn.length >= MIN_UNKNOWN_NSN;
}

/** `+digits` if that is a real country's number, else null. */
function asInternational(digits: string): string | null {
  const code = callingCodeOf(digits);
  if (!code || !isPlausibleNsn(code, digits.slice(code.length))) return null;
  return `+${digits}`;
}

/**
 * The country code of an E.164 number, or null if it doesn't start with an
 * assigned one. Used to read a country off the account's own callback number,
 * so it only asks whether the code is real — a callback with an odd national
 * number still tells us where the account is.
 */
export function dialingCode(e164: string | undefined): string | null {
  if (!e164 || !isE164(e164)) return null;
  return callingCodeOf(e164.slice(1));
}

/**
 * Call languages that point at a country. English is the default and says
 * nothing about where the callee is, so it isn't listed — Arabic calls use the
 * Saudi dialect and the Saudi/Gulf voices, so "ar" suggests +966.
 */
const LANGUAGE_COUNTRY: Record<string, string> = { ar: "966" };

export interface PhoneContext {
  /** Task/schedule call language ("en", "ar"). */
  language?: string;
  /** Account callback number in E.164 — the account's own country. */
  callbackNumber?: string;
}

/**
 * Countries a number written without a country code might belong to, best
 * guess first: the account's own country, then the one its call language
 * suggests, then NANP. Nothing here commits to a country — `normalizePhone`
 * takes the first candidate the digits could actually be a number in, so a
 * UAE account placing an Arabic call keeps its own local numbers instead of
 * having them read as Saudi ones.
 */
export function defaultCountries(ctx?: PhoneContext): string[] {
  const candidates: string[] = [];
  const fromAccount = dialingCode(ctx?.callbackNumber);
  if (fromAccount) candidates.push(fromAccount);
  const lang = (ctx?.language ?? "").trim().toLowerCase().split(/[-_]/)[0] ?? "";
  const fromLanguage = LANGUAGE_COUNTRY[lang];
  if (fromLanguage) candidates.push(fromLanguage);
  candidates.push(DEFAULT_COUNTRY);
  return [...new Set(candidates)];
}

/**
 * Coerce a human-entered phone number into E.164. People (and the intake LLM)
 * write "+1-202-555-0117", "(202) 555-0117", "202.555.0117", "0551234567" —
 * strip the formatting rather than reject it, but only attach a country code
 * from `countries` when what's left is a plausible national number there, and
 * only accept an international number over a real country code. Anything else
 * comes back as bare digits, which fails `isE164` so the caller can ask for the
 * country code instead of dialing a guess.
 */
export function normalizePhone(
  raw: string,
  countries: string | string[] = DEFAULT_COUNTRY,
): string {
  const trimmed = (raw ?? "").trim();
  if (!trimmed) return "";
  const digits = trimmed.replace(/\D/g, "");
  if (!digits) return "";

  // Written as international, either spelling: a leading "+", or the "00"
  // access prefix. Both have to name a real country — "+1234567" is a typo,
  // not a call to +1 234567.
  if (trimmed.startsWith("+")) return asInternational(digits) ?? digits;
  if (digits.startsWith("00")) return asInternational(digits.slice(2)) ?? digits;

  // NANP written with its country code: 1 + 10 national digits.
  if (digits.length === 11 && digits.startsWith(NANP) && NANP_NATIONAL_RE.test(digits.slice(1))) {
    return `+${digits}`;
  }

  // National format. Try each candidate country in order and take the first
  // the digits could be a number in, rather than committing to one country and
  // dialing its version of the number.
  for (const country of typeof countries === "string" ? [countries] : countries) {
    const leadingZero = COUNTRIES[country]?.leadingZero;
    if (digits.startsWith("0")) {
      // A trunk prefix the country code replaces (Saudi 05XXXXXXXX), or a 0
      // that is part of the number (Italy). Countries with neither don't write
      // national numbers this way at all, so there is nothing to try.
      const nsn = leadingZero === "strip" ? digits.slice(1) : digits;
      if (leadingZero && isPlausibleNsn(country, nsn)) return `+${country}${nsn}`;
      continue;
    }
    // Bare national number — only for NANP, since a bare 10-digit string is a
    // Saudi mobile just as plausibly as a US line, and only NANP's shape rules
    // are strict enough to tell one from the other.
    if (country === NANP && NANP_NATIONAL_RE.test(digits)) return `+${NANP}${digits}`;
  }

  // No country code, and nothing that tells us which one to add.
  return digits;
}
