/**
 * Digit and date formatting helpers, per language.
 *
 * fa/ar use Eastern Arabic digits (۰۱۲۳۴۵۶۷۸۹); tr/es/en use Latin
 * digits. Dates use Intl with the language's BCP-47 tag (Gregorian
 * calendar everywhere, so a shared "YYYY-MM-DD" game date renders
 * naturally in each language).
 */
import { languageDef, type LanguageCode } from '../../../src/shared/languages.js';

const EASTERN_ARABIC_DIGITS = '۰۱۲۳۴۵۶۷۸۹';

/** Convert Latin digits in a string/number to the language's digits. */
export function toDigits(
  input: string | number,
  lang: LanguageCode = 'fa',
): string {
  if (lang === 'fa' || lang === 'ar') {
    return String(input).replace(
      /[0-9]/g,
      (d) => EASTERN_ARABIC_DIGITS[Number(d)],
    );
  }
  return String(input);
}

/** Convert Latin digits in a string/number to Persian digits. */
export function toFaDigits(input: string | number): string {
  return toDigits(input, 'fa');
}

/** Format a "YYYY-MM-DD" (UTC) date in the language's locale. */
export function formatDate(
  dateStr: string,
  lang: LanguageCode = 'fa',
): string {
  const d = new Date(`${dateStr}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return dateStr;
  const locale =
    lang === 'fa' ? 'fa-IR-u-ca-gregory' : `${languageDef(lang).bcp47}-u-ca-gregory`;
  return new Intl.DateTimeFormat(locale, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(d);
}

/**
 * Format a "YYYY-MM-DD" (UTC) date in Persian, Gregorian calendar with
 * Persian month names and digits, e.g. «جمعه ۱۳ آذر ۱۴۰۴».
 */
export function formatFaDate(dateStr: string): string {
  return formatDate(dateStr, 'fa');
}

/** Format a millisecond duration as HH:MM:SS with the language's digits. */
export function formatCountdown(
  ms: number,
  lang: LanguageCode = 'fa',
): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n: number): string => String(n).padStart(2, '0');
  return toDigits(`${pad(h)}:${pad(m)}:${pad(s)}`, lang);
}
