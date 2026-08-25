import type { en } from "./en";

/** Locales the UI ships in. `en` is the source catalogue; `ar` must match it key-for-key. */
export type Locale = "en" | "ar";

export const LOCALES: readonly Locale[] = ["en", "ar"];

/** Writing direction per locale — drives `dir` on <html> and the logical Tailwind utilities. */
export const DIRECTION: Record<Locale, "ltr" | "rtl"> = { en: "ltr", ar: "rtl" };

type Source = typeof en;

/** Every key in the English catalogue. */
export type MessageKey = keyof Source;

/** Keys whose value is a single string — the only ones `t()` accepts. */
export type StringKey = {
  [K in MessageKey]: Source[K] extends readonly string[] ? never : K;
}[MessageKey];

/** Keys whose value is a list of strings — the only ones `tList()` accepts. */
export type ListKey = {
  [K in MessageKey]: Source[K] extends readonly string[] ? K : never;
}[MessageKey];

/**
 * The shape a translated catalogue must have: every English key, with the same
 * string-vs-list shape. The index signature lets a locale add the extra plural
 * categories it needs (Arabic has `_zero`/`_two`/`_few`/`_many`; English does not)
 * without loosening the completeness check on the keys that matter.
 */
export type Messages = {
  [K in MessageKey]: Source[K] extends readonly string[] ? readonly string[] : string;
} & { [key: string]: string | readonly string[] };
