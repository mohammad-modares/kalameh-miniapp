/** Persian (Eastern Arabic) digits and date formatting helpers. */

const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';

/** Convert Latin digits in a string/number to Persian digits. */
export function toFaDigits(input: string | number): string {
  return String(input).replace(/[0-9]/g, (d) => FA_DIGITS[Number(d)]);
}

/**
 * Format a "YYYY-MM-DD" (UTC) date in Persian, Gregorian calendar with
 * Persian month names and digits, e.g. «جمعه ۱۳ آذر ۱۴۰۴».
 */
export function formatFaDate(dateStr: string): string {
  const d = new Date(`${dateStr}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return new Intl.DateTimeFormat('fa-IR-u-ca-gregory', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(d);
}

/** Format a millisecond duration as HH:MM:SS with Persian digits. */
export function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n: number): string => String(n).padStart(2, '0');
  return toFaDigits(`${pad(h)}:${pad(m)}:${pad(s)}`);
}
