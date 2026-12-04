/**
 * Language registry for Kalameh.
 *
 * fa is the default language (the app launched Persian-only). ar, tr, es
 * and en were added in the i18n pass: every language has its own daily
 * word, word lists, keyboard layout, UI strings and text direction.
 *
 * Telegram sends the user's language as a BCP-47 code
 * (initDataUnsafe.user.language_code, e.g. 'en', 'es-ES', 'ar-SA').
 * `matchLanguageCode` maps that to a supported language; anything
 * unsupported falls back to fa.
 */
export type LanguageCode = 'fa' | 'ar' | 'tr' | 'es' | 'en';

export interface LanguageDef {
  code: LanguageCode;
  /** Display name in the language's own script (shown in the selector). */
  name: string;
  /** BCP-47 tag for Intl formatting. */
  bcp47: string;
  dir: 'rtl' | 'ltr';
}

export const LANGUAGES: LanguageDef[] = [
  { code: 'fa', name: 'فارسی', bcp47: 'fa-IR', dir: 'rtl' },
  { code: 'ar', name: 'العربية', bcp47: 'ar', dir: 'rtl' },
  { code: 'tr', name: 'Türkçe', bcp47: 'tr-TR', dir: 'ltr' },
  { code: 'es', name: 'Español', bcp47: 'es-ES', dir: 'ltr' },
  { code: 'en', name: 'English', bcp47: 'en-US', dir: 'ltr' },
];

export const DEFAULT_LANGUAGE: LanguageCode = 'fa';

export const LANGUAGE_CODES: LanguageCode[] = LANGUAGES.map((l) => l.code);

export function languageDef(code: LanguageCode): LanguageDef {
  return LANGUAGES.find((l) => l.code === code) ?? LANGUAGES[0];
}

export function isSupportedLanguage(code: string): code is LanguageCode {
  return (LANGUAGE_CODES as string[]).includes(code);
}

/**
 * Map a Telegram / BCP-47 language code to a supported language.
 * Accepts 'en', 'en-US', 'es_ES', 'AR' … — anything else returns null
 * so the caller can fall back to the default.
 */
export function matchLanguageCode(raw: string | null | undefined): LanguageCode | null {
  if (!raw) return null;
  const primary = raw.trim().toLowerCase().split(/[-_]/)[0];
  if (isSupportedLanguage(primary)) return primary;
  return null;
}
