import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { en } from "./en";
import { ar } from "./ar";
import { DIRECTION, LOCALES } from "./types";
import type { ListKey, Locale, Messages, StringKey } from "./types";

const CATALOGUES: Record<Locale, Messages> = { en, ar };

/** Where the chosen locale is remembered between visits. */
export const LOCALE_STORAGE_KEY = "callpilot:locale";

/**
 * BCP-47 tags used for `Intl` formatting. Plain `ar` (no region) keeps the
 * Gregorian calendar while using Arabic-Indic digits — `ar-SA` would switch
 * dates to the Hijri calendar, which is not what a Gregorian booking time means.
 */
const INTL_LOCALE: Record<Locale, string> = { en: "en-US", ar: "ar" };

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && (LOCALES as readonly string[]).includes(value);
}

/** Stored choice first, then the browser's preference, then English. */
export function detectLocale(): Locale {
  try {
    const stored = localStorage.getItem(LOCALE_STORAGE_KEY);
    if (isLocale(stored)) return stored;
  } catch {
    // private mode / storage disabled — fall through to the browser preference
  }
  const preferred = typeof navigator === "undefined" ? [] : (navigator.languages ?? [navigator.language]);
  for (const tag of preferred) {
    const base = tag?.split("-")[0];
    if (isLocale(base)) return base;
  }
  return "en";
}

export type Vars = Record<string, string | number>;

/**
 * Wraps a run of Latin text (an email, a URL, a phone number) in Unicode bidi
 * isolates so that when it is interpolated into an Arabic sentence the
 * surrounding punctuation stays put instead of jumping to the far end.
 */
export function isolate(text: string): string {
  return `\u2068${text}\u2069`;
}

type I18nValue = {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  dir: "ltr" | "rtl";
  /** Look up a single string, interpolating `{{vars}}` and picking a plural form from `count`. */
  t: (key: StringKey, vars?: Vars) => string;
  /** Look up a list of strings (bullet lists, feature lists). */
  tList: (key: ListKey) => readonly string[];
  fmt: {
    /** Grouped number — "1,250" / "١٬٢٥٠". */
    number: (value: number) => string;
    /** Ungrouped digits, for years and other bare numerals. */
    digits: (value: number) => string;
    dateTime: (value: string | number | Date) => string;
    date: (value: string | number | Date) => string;
  };
};

/** The `t` function on its own, for helpers that translate outside a component. */
export type Translate = I18nValue["t"];

const I18nContext = createContext<I18nValue | null>(null);

/**
 * The active locale mirrored outside React, so plain modules — the API client,
 * which throws messages the user reads — can translate too. The provider keeps
 * it in sync; before it mounts, the stored/browser preference is already right.
 */
let activeLocale: Locale = detectLocale();

/** Translate from outside a component. Inside one, use `useI18n().t`. */
export const tStatic: Translate = (key, vars) => {
  const count = typeof vars?.count === "number" ? vars.count : undefined;
  const template = resolve(CATALOGUES[activeLocale], key, count, activeLocale);
  if (!vars) return template;
  const numberFormat = new Intl.NumberFormat(INTL_LOCALE[activeLocale]);
  return template.replace(/\{\{(\w+)\}\}/g, (whole, name: string) => {
    const replacement = vars[name];
    if (replacement === undefined) return whole;
    return typeof replacement === "number" ? numberFormat.format(replacement) : replacement;
  });
};

/**
 * Resolves `key` in `messages`, preferring the plural variant that matches
 * `count` (`key_one`, `key_few`, …). The bare key is the `other` form, so
 * English catalogues only need the extra `_one` entry.
 */
function resolve(messages: Messages, key: string, count: number | undefined, locale: Locale): string {
  if (count !== undefined) {
    const category = new Intl.PluralRules(INTL_LOCALE[locale]).select(count);
    const variant = messages[`${key}_${category}`];
    if (typeof variant === "string") return variant;
  }
  const value = messages[key];
  return typeof value === "string" ? value : key;
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(detectLocale);
  const dir = DIRECTION[locale];
  activeLocale = locale;

  // The pre-paint script in index.html sets these before first paint; this keeps
  // them in sync when the visitor switches locale.
  useEffect(() => {
    const root = document.documentElement;
    root.lang = locale;
    root.dir = dir;
    const title = CATALOGUES[locale]["app.title"];
    if (typeof title === "string") document.title = title;
  }, [locale, dir]);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    try {
      localStorage.setItem(LOCALE_STORAGE_KEY, next);
    } catch {
      // storage disabled — the choice still applies for this session
    }
  }, []);

  const value = useMemo<I18nValue>(() => {
    const messages = CATALOGUES[locale];
    const tag = INTL_LOCALE[locale];
    const numberFormat = new Intl.NumberFormat(tag);
    const digitsFormat = new Intl.NumberFormat(tag, { useGrouping: false });
    const dateTimeFormat = new Intl.DateTimeFormat(tag, { dateStyle: "medium", timeStyle: "short" });
    const dateFormat = new Intl.DateTimeFormat(tag, { dateStyle: "medium" });

    const t = (key: StringKey, vars?: Vars) => {
      const count = typeof vars?.count === "number" ? vars.count : undefined;
      const template = resolve(messages, key, count, locale);
      if (!vars) return template;
      return template.replace(/\{\{(\w+)\}\}/g, (whole, name: string) => {
        const replacement = vars[name];
        if (replacement === undefined) return whole;
        return typeof replacement === "number" ? numberFormat.format(replacement) : replacement;
      });
    };

    const tList = (key: ListKey) => {
      const list = messages[key];
      return Array.isArray(list) ? (list as readonly string[]) : [];
    };

    return {
      locale,
      setLocale,
      dir,
      t,
      tList,
      fmt: {
        number: (n: number) => numberFormat.format(n),
        digits: (n: number) => digitsFormat.format(n),
        dateTime: (v: string | number | Date) => dateTimeFormat.format(new Date(v)),
        date: (v: string | number | Date) => dateFormat.format(new Date(v)),
      },
    };
  }, [locale, dir, setLocale]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n must be used inside <I18nProvider>");
  return ctx;
}
