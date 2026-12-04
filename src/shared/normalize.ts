/**
 * Per-language text normalization for the game.
 *
 * Every language has its own canonical form, used for dictionary lookup
 * and scoring. The display form (what the player typed / what the word
 * list stores) is kept separately: e.g. Spanish "árbol" displays with
 * its accent but evaluates as "arbol"; Arabic "مدرسة" displays with ة
 * but evaluates as "مدرسه" (same canonical script as Persian).
 *
 * fa — Arabic ي/ك -> Persian ی/ک, strip tashkeel + tatweel + ZWNJ.
 * ar — same as fa, plus ة -> ه and ى -> ی.
 * tr — Turkish lowercase: İ -> i, I -> ı (done explicitly so the result
 *   does not depend on the runtime's ICU locale data); ş ğ ü ö ç ı are
 *   distinct letters and are kept.
 * es — lowercase, accents stripped for evaluation (á -> a, ü -> u);
 *   ñ is a distinct letter and is kept.
 * en — lowercase a-z only.
 */
import type { LanguageCode } from './languages.js';

export function normalizeFa(input: string): string {
  return input
    .replace(/[ي]/g, 'ی')
    .replace(/[ك]/g, 'ک')
    .replace(/[\u064B-\u0652\u0640]/g, '')
    .replace(/[\u200C\u200D]/g, '')
    .replace(/\s+/g, '')
    .trim();
}

export function normalizeAr(input: string): string {
  return input
    .replace(/[يى]/g, 'ی')
    .replace(/[ك]/g, 'ک')
    .replace(/[ة]/g, 'ه')
    .replace(/[\u064B-\u0652\u0640]/g, '')
    .replace(/[\u200C\u200D]/g, '')
    .replace(/\s+/g, '')
    .trim();
}

export function normalizeTr(input: string): string {
  return input
    .replace(/İ/g, 'i')
    .replace(/I/g, 'ı')
    .toLowerCase()
    .replace(/\s+/g, '')
    .trim();
}

export function normalizeEs(input: string): string {
  return input
    .toLowerCase()
    .replace(/[áàäâ]/g, 'a')
    .replace(/[éèëê]/g, 'e')
    .replace(/[íìïî]/g, 'i')
    .replace(/[óòöô]/g, 'o')
    .replace(/[úùüû]/g, 'u')
    .replace(/\s+/g, '')
    .trim();
}

export function normalizeEn(input: string): string {
  return input.toLowerCase().replace(/\s+/g, '').trim();
}

/** Canonical form of a word in a language (fa when omitted). */
export function normalizeWord(input: string, lang: LanguageCode = 'fa'): string {
  switch (lang) {
    case 'ar':
      return normalizeAr(input);
    case 'tr':
      return normalizeTr(input);
    case 'es':
      return normalizeEs(input);
    case 'en':
      return normalizeEn(input);
    case 'fa':
    default:
      return normalizeFa(input);
  }
}

/** Persian letters allowed in the game (32-letter alphabet + آ). */
export const FA_LETTERS = 'آابپتثجچحخدذرزژسشصضطظعغفقکگلمنوهی';

/**
 * Arabic letters allowed after normalization: the Arabic alphabet
 * (no Persian-only پ چ ژ گ; ة/ي/ك are normalized to ه/ی/ک, so they are
 * not in the canonical set). Alef variants (أ إ آ ؤ ئ ء ى) are excluded
 * from the lists and the keyboard, so words have one unambiguous spelling.
 */
export const AR_LETTERS = 'آابتثجحخدذرزسشصضطظعغفقکلمنوهی';

/** Turkish letters (29-letter alphabet + q w x, which appear in loanwords). */
export const TR_LETTERS = 'abcçdefgğhıijklmnoöpqrsştuüvwxyz';

/** Spanish letters: a-z plus ñ (accents normalize away, ñ does not). */
export const ES_LETTERS = 'abcdefghijklmnñopqrstuvwxyz';

/** English letters. */
export const EN_LETTERS = 'abcdefghijklmnopqrstuvwxyz';

/** Canonical letter set for a language. */
export function lettersFor(lang: LanguageCode): string {
  switch (lang) {
    case 'ar':
      return AR_LETTERS;
    case 'tr':
      return TR_LETTERS;
    case 'es':
      return ES_LETTERS;
    case 'en':
      return EN_LETTERS;
    case 'fa':
    default:
      return FA_LETTERS;
  }
}

/** Split a word into its letters, in the language's canonical form. */
export function lettersOf(input: string, lang: LanguageCode = 'fa'): string[] {
  return [...normalizeWord(input, lang)];
}

/** True when the value, after normalization, is exactly `length` letters of the language. */
export function isValidWord(input: string, lang: LanguageCode, length = 5): boolean {
  const n = normalizeWord(input, lang);
  if ([...n].length !== length) return false;
  const letters = lettersFor(lang);
  return [...n].every((ch) => letters.includes(ch));
}

/** True when the value, after normalization, is exactly `length` Persian letters. */
export function isValidPersianWord(input: string, length = 5): boolean {
  return isValidWord(input, 'fa', length);
}
