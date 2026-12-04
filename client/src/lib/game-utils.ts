/**
 * Shared pure helpers, re-exported for the client.
 *
 * Previously this file held verbatim local copies because
 * src/shared/normalize.ts declared `lettersOf` twice (a hard TS error).
 * That duplicate has been removed upstream, so these are now plain
 * re-exports from the single shared source of truth — no copies.
 */
export {
  FA_LETTERS,
  isValidPersianWord,
  isValidWord,
  lettersFor,
  lettersOf,
  normalizeFa,
  normalizeWord,
} from '../../../src/shared/normalize.js';
export { buildShareGrid, mergeLetterStates } from '../../../src/shared/evaluate.js';
