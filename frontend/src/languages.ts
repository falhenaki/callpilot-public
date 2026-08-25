import type { StringKey } from "./i18n";

// Languages registered on the ElevenLabs agent (must match its language_presets).
// "en" is the default. `label` is a catalogue key — run it through `t()`.
export const LANGUAGES: { code: string; label: StringKey }[] = [
  { code: "en", label: "languages.en" },
  { code: "ar", label: "languages.ar" },
];
