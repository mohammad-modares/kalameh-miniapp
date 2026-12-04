/**
 * Word-list registry — one entry per language.
 *
 * Adding a language later (tr, ar) = add its word file under
 * src/shared/words/ and one line here. No other code changes.
 */
import { FA_SOLUTIONS, FA_EXTRA_GUESSES } from './fa.js';
import { normalizeFa } from '../normalize.js';

export interface LanguageWordList {
  /** BCP-47-ish code, e.g. 'fa'. */
  code: string;
  /** Words that can be the word of the day. */
  solutions: string[];
  /** Extra valid words players may guess with. */
  extraGuesses: string[];
}

export const WORD_LISTS: Record<string, LanguageWordList> = {
  fa: {
    code: 'fa',
    solutions: FA_SOLUTIONS,
    extraGuesses: FA_EXTRA_GUESSES,
  },
};

export const DEFAULT_LANGUAGE = 'fa';

/** Full guess dictionary for a language: solutions + extra guesses, deduped. */
export function guessDictionary(lang: string): Set<string> {
  const list = WORD_LISTS[lang];
  if (!list) throw new Error(`unknown language: ${lang}`);
  return new Set([...list.solutions, ...list.extraGuesses].map(normalizeFa));
}

/** True when the normalized word is a legal guess in this language. */
export function isValidGuess(raw: string, lang: string): boolean {
  return guessDictionary(lang).has(normalizeFa(raw));
}
