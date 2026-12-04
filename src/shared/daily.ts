/** UTC date helpers + deterministic daily-word selection. */

/** "YYYY-MM-DD" for a Date in UTC. */
export function utcDateString(date: Date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

/** Yesterday's UTC date string. */
export function utcYesterdayString(date: Date = new Date()): string {
  const d = new Date(date);
  d.setUTCDate(d.getUTCDate() - 1);
  return utcDateString(d);
}

/** FNV-1a hash — deterministic across runs and platforms. */
export function fnv1a(str: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/**
 * Pick the word of the day from a solution list, seeded by the UTC date.
 * Same date + same list = same word, for every player.
 */
export function dailyWordIndex(dateStr: string, listLength: number): number {
  return fnv1a(`kalameh:${dateStr}`) % listLength;
}

export function dailyWord(dateStr: string, solutions: string[]): string {
  return solutions[dailyWordIndex(dateStr, solutions.length)];
}

/** Milliseconds until the next UTC midnight (countdown to the next word). */
export function msUntilNextWord(now: Date = new Date()): number {
  const next = new Date(now);
  next.setUTCHours(24, 0, 0, 0);
  return next.getTime() - now.getTime();
}
