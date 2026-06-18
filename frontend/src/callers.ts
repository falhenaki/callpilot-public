// The AI callers users can put on the phone. Each maps to a backend voice id in
// voices.ts (only the id is sent to the API — these personas are presentation only).
// Avatars are AI-generated brand assets in /brand/avatars/.
export type Caller = {
  voiceId: string;
  name: string;
  avatar: string;
  language: string;
  tagline: string;
  bio: string;
  strengths: string[];
  /** Short greeting clip in this caller's voice (static asset). */
  preview: string;
};

export const CALLERS: Caller[] = [
  {
    voiceId: "gPPH6SLdL8XSX6GNJ40G",
    name: "Brian",
    avatar: "/brand/avatars/brian.webp",
    language: "English",
    tagline: "Calm, friendly, hard to fluster",
    bio: "Brian handles your English-language calls — quotes, bookings, and the back-and-forth of talking a price down. Warm and unhurried, he keeps to your goal and never oversteps it.",
    strengths: ["Price negotiation", "Appointment booking", "Patient on hold"],
    preview: "/brand/voices/brian.mp3",
  },
  {
    voiceId: "AVxixRiQaPENWadYo6VD",
    name: "Sara",
    avatar: "/brand/avatars/sara.webp",
    language: "Saudi Arabic",
    tagline: "Fluent, polite, precise",
    bio: "Sara takes your Arabic-language calls in a natural Saudi dialect. She’s polished and respectful, gathers exactly what you asked for, and reports it back in plain language.",
    strengths: ["Native Saudi dialect", "Confirming details", "Polite persistence"],
    preview: "/brand/voices/sara.mp3",
  },
];

/** Look up a caller persona by the backend voice id (falls back to the default English caller). */
export function callerForVoice(voiceId: string | undefined): Caller {
  return CALLERS.find((c) => c.voiceId === voiceId) ?? CALLERS[0];
}
