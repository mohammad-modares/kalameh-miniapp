/**
 * On-screen keyboard layouts, one per language.
 *
 * fa — the existing Persian rows (FA_LETTERS order, 11/11/10).
 * ar — Arabic keyboard order; ي ك ة are shown in their Arabic form and
 *   normalize to ی ک ه on submit. No alef variants / hamza keys, so every
 *   word has one unambiguous spelling.
 * tr — Turkish Q layout, including ş ğ ü ö ç ı.
 * es — Spanish QWERTY including ñ; accented vowels are typed as their
 *   base vowel (evaluation strips accents).
 * en — QWERTY.
 *
 * The submit (Enter) and backspace keys are rendered by the Keyboard
 * component around the last row, as before.
 */
import type { LanguageCode } from './languages.js';
import { FA_LETTERS } from './normalize.js';

export const KEYBOARD_ROWS: Record<LanguageCode, string[][]> = {
  fa: [
    [...FA_LETTERS.slice(0, 11)],
    [...FA_LETTERS.slice(11, 22)],
    [...FA_LETTERS.slice(22)],
  ],
  ar: [
    ['ض', 'ص', 'ث', 'ق', 'ف', 'غ', 'ع', 'ه', 'خ', 'ح', 'ج'],
    ['ش', 'س', 'ي', 'ب', 'ل', 'ا', 'ت', 'ن', 'م', 'ك'],
    ['ط', 'ظ', 'ز', 'و', 'ة', 'د', 'ذ', 'ر'],
  ],
  tr: [
    ['q', 'w', 'e', 'r', 't', 'y', 'u', 'ı', 'o', 'p', 'ğ', 'ü'],
    ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', 'ş', 'i'],
    ['z', 'x', 'c', 'v', 'b', 'n', 'm', 'ö', 'ç'],
  ],
  es: [
    ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'],
    ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', 'ñ'],
    ['z', 'x', 'c', 'v', 'b', 'n', 'm'],
  ],
  en: [
    ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'],
    ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l'],
    ['z', 'x', 'c', 'v', 'b', 'n', 'm'],
  ],
};
