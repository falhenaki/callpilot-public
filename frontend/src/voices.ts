// Curated voices (must match backend VOICES + the agent config). Brian is the
// default English caller; Arabic calls always use Sara via the agent's `ar`
// language preset, regardless of this choice.
export const VOICES: { id: string; label: string; note: string; preview: string }[] = [
  {
    id: "gPPH6SLdL8XSX6GNJ40G",
    label: "Brian",
    note: "English, natural male — default",
    preview: "/brand/voices/brian.mp3",
  },
  {
    id: "AVxixRiQaPENWadYo6VD",
    label: "Sara",
    note: "Saudi Arabic, female",
    preview: "/brand/voices/sara.mp3",
  },
];

/** The voice selected by default (Brian, the English caller). */
export const DEFAULT_VOICE_ID = "gPPH6SLdL8XSX6GNJ40G";
