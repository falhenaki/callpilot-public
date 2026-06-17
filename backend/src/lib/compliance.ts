/**
 * Region detection for AI-disclosure compliance.
 *
 * The EU AI Act (Article 50, transparency obligations applying from 2 Aug 2026)
 * requires that a person interacting with an AI system — explicitly including
 * automated phone systems — be informed they are dealing with an AI. So when a
 * task dials an EU/EEA number we auto-enable the `disclose` style toggle, which
 * makes the agent reveal it's an AI and overrides any persona "you may deny" rule.
 *
 * Scope is EU-27 + EEA (Iceland, Liechtenstein, Norway), where the Act applies.
 * The UK (+44) and Switzerland (+41) are intentionally excluded — different
 * regimes. Add their codes here to extend the policy.
 */
const EU_EEA_CALLING_CODES = [
  "+43", // Austria
  "+32", // Belgium
  "+359", // Bulgaria
  "+385", // Croatia
  "+357", // Cyprus
  "+420", // Czechia
  "+45", // Denmark
  "+372", // Estonia
  "+358", // Finland
  "+33", // France
  "+49", // Germany
  "+30", // Greece
  "+36", // Hungary
  "+354", // Iceland (EEA)
  "+353", // Ireland
  "+39", // Italy
  "+371", // Latvia
  "+423", // Liechtenstein (EEA)
  "+370", // Lithuania
  "+352", // Luxembourg
  "+356", // Malta
  "+31", // Netherlands
  "+47", // Norway (EEA)
  "+48", // Poland
  "+351", // Portugal
  "+40", // Romania
  "+421", // Slovakia
  "+386", // Slovenia
  "+34", // Spain
  "+46", // Sweden
];

/** True if an E.164 number belongs to an EU/EEA country (AI Act jurisdiction). */
export function isEuRegulatedNumber(phone: string): boolean {
  const e164 = phone.replace(/[\s-]/g, "");
  return EU_EEA_CALLING_CODES.some((code) => e164.startsWith(code));
}
