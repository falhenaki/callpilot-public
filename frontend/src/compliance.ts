// AI-disclosure region detection — frontend MIRROR of backend/src/lib/compliance.ts.
// This is for UX only (showing the user that EU calls will disclose). The backend
// re-derives and ENFORCES this server-side; it is the source of truth, so a
// tampered client can never disable disclosure for an EU/EEA number.
//
// Scope: EU-27 + EEA (Iceland, Liechtenstein, Norway), where the EU AI Act applies.
// UK (+44) and Switzerland (+41) are intentionally excluded.
const EU_EEA_CALLING_CODES = [
  "+43", "+32", "+359", "+385", "+357", "+420", "+45", "+372", "+358", "+33",
  "+49", "+30", "+36", "+354", "+353", "+39", "+371", "+423", "+370", "+352",
  "+356", "+31", "+47", "+48", "+351", "+40", "+421", "+386", "+34", "+46",
];

/** True if an E.164 number belongs to an EU/EEA country (AI Act jurisdiction). */
export function isEuRegulatedNumber(phone: string): boolean {
  const e164 = phone.replace(/[\s-]/g, "");
  return EU_EEA_CALLING_CODES.some((code) => e164.startsWith(code));
}
