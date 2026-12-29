import { AppText } from './types';
import { en } from './dictionaries/en';
import { kn } from './dictionaries/kn';
import { hi, ta, te } from './dictionaries/indic';
import { ar, he } from './dictionaries/rtl';
import { es, fr, de, pt, ja } from './dictionaries/global';

export type { AppText } from './types';
export {
  SUPPORTED_LANGUAGES,
  SORTED_LANGUAGES,
  getLanguageMeta,
  isRtlLanguage,
  isValidLanguageCode,
  searchLanguages,
  loadRecentLanguages,
  pushRecentLanguage,
  LANGUAGE_STORAGE_KEY,
  RECENT_LANGUAGES_KEY,
} from './languages';
export type { LanguageMeta, TextDirection, TranslationStatus } from './languages';

/**
 * Modular translation dictionary registry.
 * Adding a new language only requires adding its dictionary here and registering
 * its metadata in src/i18n/languages.ts — no component changes required.
 */
export const TRANSLATION_DICTIONARIES: Record<string, Partial<AppText>> = {
  en,
  kn,
  hi,
  ta,
  te,
  ar,
  he,
  es,
  fr,
  de,
  pt,
  ja,
};

/**
 * Safely returns complete AppText for any language code, filling any missing keys
 * with English so raw translation keys are never shown to users.
 */
export function getAppText(code?: string): AppText {
  const dict = code ? TRANSLATION_DICTIONARIES[code] : undefined;
  if (!dict || code === 'en') return en;
  return { ...en, ...dict };
}

/**
 * Backwards-compatible Proxy object supporting `appText[language]` lookups safely.
 */
export const appText: Record<string, AppText> = new Proxy(
  { en, kn, hi, ta, te, ar, he, es, fr, de, pt, ja } as Record<string, AppText>,
  {
    get(_target, prop: string) {
      return getAppText(prop);
    },
  }
);
