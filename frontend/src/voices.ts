// Curated voices (must match backend VOICES + the agent config). The empty id
// means "use the agent's default voice" (Mark for English). Arabic calls always
// use Sara via the agent's `ar` language preset, regardless of this choice.
export const VOICES: { id: string; label: string; note: string }[] = [
  { id: "", label: "Default", note: "Brian — English, natural male" },
  { id: "gPPH6SLdL8XSX6GNJ40G", label: "Brian", note: "English, natural male" },
  { id: "AVxixRiQaPENWadYo6VD", label: "Sara", note: "Saudi Arabic, female" },
];
