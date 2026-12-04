/**
 * Word-list registry — one entry per language.
 *
 * Adding a language later = add its word file under
 * src/shared/words/ and one entry here. No other code changes.
 */
import { FA_SOLUTIONS, FA_EXTRA_GUESSES } from './fa.js';
import { AR_SOLUTIONS, AR_EXTRA_GUESSES } from './ar.js';
import { TR_SOLUTIONS, TR_EXTRA_GUESSES } from './tr.js';
import { ES_SOLUTIONS, ES_EXTRA_GUESSES } from './es.js';
import { EN_SOLUTIONS, EN_EXTRA_GUESSES } from './en.js';
import { normalizeWord } from '../normalize.js';
import type { LanguageCode } from '../languages.js';

export interface LanguageWordList {
  /** BCP-47-ish code, e.g. 'fa'. */
  code: LanguageCode;
  /** Words that can be the word of the day. */
  solutions: string[];
  /** Extra valid words players may guess with. */
  extraGuesses: string[];
}

export const WORD_LISTS: Record<LanguageCode, LanguageWordList> = {
  fa: {
    code: 'fa',
    solutions: FA_SOLUTIONS,
    extraGuesses: FA_EXTRA_GUESSES,
  },
  ar: {
    code: 'ar',
    solutions: AR_SOLUTIONS,
    extraGuesses: AR_EXTRA_GUESSES,
  },
  tr: {
    code: 'tr',
    solutions: TR_SOLUTIONS,
    extraGuesses: TR_EXTRA_GUESSES,
  },
  es: {
    code: 'es',
    solutions: ES_SOLUTIONS,
    extraGuesses: ES_EXTRA_GUESSES,
  },
  en: {
    code: 'en',
    solutions: EN_SOLUTIONS,
    extraGuesses: EN_EXTRA_GUESSES,
  },
};

export const DEFAULT_LANGUAGE: LanguageCode = 'fa';

/** Full guess dictionary for a language: solutions + extra guesses, deduped. */
export function guessDictionary(lang: string): Set<string> {
  const list = WORD_LISTS[lang as LanguageCode];
  if (!list) throw new Error(`unknown language: ${lang}`);
  return new Set(
    [...list.solutions, ...list.extraGuesses].map((w) =>
      normalizeWord(w, lang as LanguageCode),
    ),
  );
}

/** True when the normalized word is a legal guess in this language. */
export function isValidGuess(raw: string, lang: string): boolean {
  return guessDictionary(lang).has(normalizeWord(raw, lang as LanguageCode));
}
