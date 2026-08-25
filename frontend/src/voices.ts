import type { StringKey } from "./i18n";

// Curated voices (must match backend VOICES + the agent config). Brian is the
// default English caller; Arabic calls always use Sara via the agent's `ar`
// language preset, regardless of this choice.
//
// `label`/`note` are catalogue keys, not copy — run them through `t()`.
export const VOICES: { id: string; label: StringKey; note: StringKey; preview: string }[] = [
  {
    id: "gPPH6SLdL8XSX6GNJ40G",
    label: "voices.brian.label",
    note: "voices.brian.note",
    preview: "/brand/voices/brian.mp3",
  },
  {
    id: "AVxixRiQaPENWadYo6VD",
    label: "voices.sara.label",
    note: "voices.sara.note",
    preview: "/brand/voices/sara.mp3",
  },
];

/** The voice selected by default (Brian, the English caller). */
export const DEFAULT_VOICE_ID = "gPPH6SLdL8XSX6GNJ40G";
