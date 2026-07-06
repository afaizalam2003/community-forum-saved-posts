import { t, type Locale } from "@/i18n/t";

const MINUTE = 60_000;
const HOUR = 3_600_000;
const DAY = 86_400_000;

/** Pure relative-time formatting via Intl.RelativeTimeFormat (SPEC §9). */
export function formatRelativeTime(
  timestamp: number,
  locale: Locale,
  now: number = Date.now(),
): string {
  const diff = timestamp - now; // negative = past
  const abs = Math.abs(diff);
  if (abs < MINUTE) return t(locale, "time.justNow");

  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  if (abs < HOUR) return rtf.format(Math.round(diff / MINUTE), "minute");
  if (abs < DAY) return rtf.format(Math.round(diff / HOUR), "hour");
  return rtf.format(Math.round(diff / DAY), "day");
}
