import { formatNumber, t, type Locale } from "@/i18n/t";

/**
 * Pure, unit-tested count formatting (SPEC §9). Intl.PluralRules picks the
 * CLDR category, so English (one/other) and Arabic's six categories
 * (zero/one/two/few/many/other) resolve through the same code path; the
 * catalog supplies the per-category strings.
 */
export function formatSavesCount(count: number, locale: Locale): string {
  const category = new Intl.PluralRules(locale).select(count);
  return t(locale, `savesCount.${category}`, {
    count: formatNumber(count, locale),
  });
}
