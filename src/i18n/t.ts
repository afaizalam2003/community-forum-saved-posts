import en from "./en.json";
import ar from "./ar.json";

export type Locale = "en" | "ar";
export const locales: readonly Locale[] = ["en", "ar"] as const;

type Catalog = Record<string, string>;
const catalogs: Record<Locale, Catalog> = { en, ar };

/**
 * Tiny pure translation helper (SPEC §9): catalog lookup + {var}
 * interpolation. Deliberately not a full i18n framework — see NOTES.md.
 * Falls back to English, then to the key itself, so a missing key is
 * visible but never crashes.
 */
export function t(
  locale: Locale,
  key: string,
  vars?: Record<string, string | number>,
): string {
  const template = catalogs[locale][key] ?? catalogs.en[key] ?? key;
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) => {
    const value = vars[name];
    return value === undefined ? match : String(value);
  });
}

// The -u-nu-arab extension pins Arabic-Indic digits regardless of the host
// ICU's default numbering system for "ar", which varies between builds.
const numberLocales: Record<Locale, string> = { en: "en", ar: "ar-u-nu-arab" };

/** Locale-formatted number: Arabic-Indic digits under `ar`. */
export function formatNumber(count: number, locale: Locale): string {
  return new Intl.NumberFormat(numberLocales[locale]).format(count);
}
