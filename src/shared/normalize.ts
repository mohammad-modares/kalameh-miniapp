/**
 * Persian text normalization for the game.
 * - Arabic ي / ك -> Persian ی / ک
 * - Strip Arabic diacritics (tashkeel) and tatweel (kashida)
 * - Strip ZWNJ / ZWJ (words in the lists never contain them; user input
 *   from the on-screen keyboard never produces them either)
 * - Trim whitespace
 *
 * The result is the canonical form used for dictionary lookup and scoring.
 */
export function normalizeFa(input: string): string {
  return input
    .replace(/[ي]/g, 'ی')
    .replace(/[ك]/g, 'ک')
    .replace(/[\u064B-\u0652\u0640]/g, '')
    .replace(/[\u200C\u200D]/g, '')
    .replace(/\s+/g, '')
    .trim();
}

/** Persian letters allowed in the game (32-letter alphabet + آ). */
export const FA_LETTERS = 'آابپتثجچحخدذرزژسشصضطظعغفقکگلمنوهی';

/** Split a normalized Persian word into its letters. */
export function lettersOf(input: string): string[] {
  return [...normalizeFa(input)];
}

/** True when the value, after normalization, is exactly `length` Persian letters. */
export function isValidPersianWord(input: string, length = 5): boolean {
  const n = normalizeFa(input);
  if ([...n].length !== length) return false;
  return [...n].every((ch) => FA_LETTERS.includes(ch));
}
