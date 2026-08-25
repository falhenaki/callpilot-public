import type { ListKey, StringKey } from "./i18n";

// The AI callers users can put on the phone. Each maps to a backend voice id in
// voices.ts (only the id is sent to the API — these personas are presentation only).
// Avatars are AI-generated brand assets in /brand/avatars/.
//
// Every human-readable field is a message-catalogue key, so a caller reads the
// same persona in whichever language the UI is in.
export type Caller = {
  voiceId: string;
  name: StringKey;
  avatar: string;
  language: StringKey;
  tagline: StringKey;
  bio: StringKey;
  strengths: ListKey;
  /** Short greeting clip in this caller's voice (static asset). */
  preview: string;
};

export const CALLERS: Caller[] = [
  {
    voiceId: "gPPH6SLdL8XSX6GNJ40G",
    name: "voices.brian.label",
    avatar: "/brand/avatars/brian.webp",
    language: "callers.brian.language",
    tagline: "callers.brian.tagline",
    bio: "callers.brian.bio",
    strengths: "callers.brian.strengths",
    preview: "/brand/voices/brian.mp3",
  },
  {
    voiceId: "AVxixRiQaPENWadYo6VD",
    name: "voices.sara.label",
    avatar: "/brand/avatars/sara.webp",
    language: "callers.sara.language",
    tagline: "callers.sara.tagline",
    bio: "callers.sara.bio",
    strengths: "callers.sara.strengths",
    preview: "/brand/voices/sara.mp3",
  },
];

/** Look up a caller persona by the backend voice id (falls back to the default English caller). */
export function callerForVoice(voiceId: string | undefined): Caller {
  return CALLERS.find((c) => c.voiceId === voiceId) ?? CALLERS[0];
}
