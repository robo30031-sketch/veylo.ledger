export type TextDirection = 'ltr' | 'rtl';
export type TranslationStatus = 'complete' | 'fallback';

export interface LanguageMeta {
  code: string;
  nativeName: string;
  englishName: string;
  locale: string;
  dir: TextDirection;
  translationStatus: TranslationStatus;
  shortLabel?: string;
}

/**
 * Scalable global language registry (66 languages).
 * Languages marked 'complete' have full verified UI dictionaries in src/i18n/dictionaries/.
 * Languages marked 'fallback' apply locale date/number formatting, script font fallbacks,
 * and RTL/LTR layout while honestly falling back to English UI text until a dictionary is added.
 */
export const SUPPORTED_LANGUAGES: readonly LanguageMeta[] = [
  { code: 'af', nativeName: 'Afrikaans', englishName: 'Afrikaans', locale: 'af-ZA', dir: 'ltr', translationStatus: 'fallback' },
  { code: 'am', nativeName: 'አማርኛ', englishName: 'Amharic', locale: 'am-ET', dir: 'ltr', translationStatus: 'fallback' },
  { code: 'ar', nativeName: 'العربية', englishName: 'Arabic', locale: 'ar-AE', dir: 'rtl', translationStatus: 'complete', shortLabel: 'AR' },
  { code: 'as', nativeName: 'অসমীয়া', englishName: 'Assamese', locale: 'as-IN', dir: 'ltr', translationStatus: 'fallback' },
  { code: 'bn', nativeName: 'বাংলা', englishName: 'Bengali', locale: 'bn-IN', dir: 'ltr', translationStatus: 'fallback' },
  { code: 'bg', nativeName: 'Български', englishName: 'Bulgarian', locale: 'bg-BG', dir: 'ltr', translationStatus: 'fallback' },
  { code: 'my', nativeName: 'မြန်မာ', englishName: 'Burmese', locale: 'my-MM', dir: 'ltr', translationStatus: 'fallback' },
  { code: 'zh-CN', nativeName: '简体中文', englishName: 'Chinese Simplified', locale: 'zh-CN', dir: 'ltr', translationStatus: 'fallback' },
  { code: 'zh-TW', nativeName: '繁體中文', englishName: 'Chinese Traditional', locale: 'zh-TW', dir: 'ltr', translationStatus: 'fallback' },
  { code: 'hr', nativeName: 'Hrvatski', englishName: 'Croatian', locale: 'hr-HR', dir: 'ltr', translationStatus: 'fallback' },
  { code: 'cs', nativeName: 'Čeština', englishName: 'Czech', locale: 'cs-CZ', dir: 'ltr', translationStatus: 'fallback' },
  { code: 'da', nativeName: 'Dansk', englishName: 'Danish', locale: 'da-DK', dir: 'ltr', translationStatus: 'fallback' },
  { code: 'nl', nativeName: 'Nederlands', englishName: 'Dutch', locale: 'nl-NL', dir: 'ltr', translationStatus: 'fallback' },
  { code: 'en', nativeName: 'English', englishName: 'English', locale: 'en-IN', dir: 'ltr', translationStatus: 'complete', shortLabel: 'EN' },
  { code: 'et', nativeName: 'Eesti', englishName: 'Estonian', locale: 'et-EE', dir: 'ltr', translationStatus: 'fallback' },
  { code: 'fil', nativeName: 'Filipino', englishName: 'Filipino', locale: 'fil-PH', dir: 'ltr', translationStatus: 'fallback' },
  { code: 'fi', nativeName: 'Suomi', englishName: 'Finnish', locale: 'fi-FI', dir: 'ltr', translationStatus: 'fallback' },
  { code: 'fr', nativeName: 'Français', englishName: 'French', locale: 'fr-FR', dir: 'ltr', translationStatus: 'complete', shortLabel: 'FR' },
  { code: 'de', nativeName: 'Deutsch', englishName: 'German', locale: 'de-DE', dir: 'ltr', translationStatus: 'complete', shortLabel: 'DE' },
  { code: 'el', nativeName: 'Ελληνικά', englishName: 'Greek', locale: 'el-GR', dir: 'ltr', translationStatus: 'fallback' },
  { code: 'gu', nativeName: 'ગુજરાતી', englishName: 'Gujarati', locale: 'gu-IN', dir: 'ltr', translationStatus: 'fallback' },
  { code: 'ha', nativeName: 'Hausa', englishName: 'Hausa', locale: 'ha-NG', dir: 'ltr', translationStatus: 'fallback' },
  { code: 'he', nativeName: 'עברית', englishName: 'Hebrew', locale: 'he-IL', dir: 'rtl', translationStatus: 'complete', shortLabel: 'HE' },
  { code: 'hi', nativeName: 'हिन्दी', englishName: 'Hindi', locale: 'hi-IN', dir: 'ltr', translationStatus: 'complete', shortLabel: 'हि' },
  { code: 'hu', nativeName: 'Magyar', englishName: 'Hungarian', locale: 'hu-HU', dir: 'ltr', translationStatus: 'fallback' },
  { code: 'is', nativeName: 'Íslenska', englishName: 'Icelandic', locale: 'is-IS', dir: 'ltr', translationStatus: 'fallback' },
  { code: 'id', nativeName: 'Bahasa Indonesia', englishName: 'Indonesian', locale: 'id-ID', dir: 'ltr', translationStatus: 'fallback' },
  { code: 'ga', nativeName: 'Gaeilge', englishName: 'Irish', locale: 'ga-IE', dir: 'ltr', translationStatus: 'fallback' },
  { code: 'it', nativeName: 'Italiano', englishName: 'Italian', locale: 'it-IT', dir: 'ltr', translationStatus: 'fallback' },
  { code: 'ja', nativeName: '日本語', englishName: 'Japanese', locale: 'ja-JP', dir: 'ltr', translationStatus: 'complete', shortLabel: 'JA' },
  { code: 'kn', nativeName: 'ಕನ್ನಡ', englishName: 'Kannada', locale: 'kn-IN', dir: 'ltr', translationStatus: 'complete', shortLabel: 'ಕ' },
  { code: 'km', nativeName: 'ខ្មែរ', englishName: 'Khmer', locale: 'km-KH', dir: 'ltr', translationStatus: 'fallback' },
  { code: 'ko', nativeName: '한국어', englishName: 'Korean', locale: 'ko-KR', dir: 'ltr', translationStatus: 'fallback' },
  { code: 'lo', nativeName: 'ລາວ', englishName: 'Lao', locale: 'lo-LA', dir: 'ltr', translationStatus: 'fallback' },
  { code: 'lv', nativeName: 'Latviešu', englishName: 'Latvian', locale: 'lv-LV', dir: 'ltr', translationStatus: 'fallback' },
  { code: 'lt', nativeName: 'Lietuvių', englishName: 'Lithuanian', locale: 'lt-LT', dir: 'ltr', translationStatus: 'fallback' },
  { code: 'ms', nativeName: 'Bahasa Melayu', englishName: 'Malay', locale: 'ms-MY', dir: 'ltr', translationStatus: 'fallback' },
  { code: 'ml', nativeName: 'മലയാളം', englishName: 'Malayalam', locale: 'ml-IN', dir: 'ltr', translationStatus: 'fallback' },
  { code: 'mr', nativeName: 'मराठी', englishName: 'Marathi', locale: 'mr-IN', dir: 'ltr', translationStatus: 'fallback' },
  { code: 'mn', nativeName: 'Монгол', englishName: 'Mongolian', locale: 'mn-MN', dir: 'ltr', translationStatus: 'fallback' },
  { code: 'ne', nativeName: 'नेपाली', englishName: 'Nepali', locale: 'ne-NP', dir: 'ltr', translationStatus: 'fallback' },
  { code: 'no', nativeName: 'Norsk', englishName: 'Norwegian', locale: 'nb-NO', dir: 'ltr', translationStatus: 'fallback' },
  { code: 'or', nativeName: 'ଓଡ଼ିଆ', englishName: 'Odia', locale: 'or-IN', dir: 'ltr', translationStatus: 'fallback' },
  { code: 'fa', nativeName: 'فارسی', englishName: 'Persian', locale: 'fa-IR', dir: 'rtl', translationStatus: 'fallback' },
  { code: 'pl', nativeName: 'Polski', englishName: 'Polish', locale: 'pl-PL', dir: 'ltr', translationStatus: 'fallback' },
  { code: 'pt', nativeName: 'Português', englishName: 'Portuguese', locale: 'pt-BR', dir: 'ltr', translationStatus: 'complete', shortLabel: 'PT' },
  { code: 'pa', nativeName: 'ਪੰਜਾਬੀ', englishName: 'Punjabi', locale: 'pa-IN', dir: 'ltr', translationStatus: 'fallback' },
  { code: 'ro', nativeName: 'Română', englishName: 'Romanian', locale: 'ro-RO', dir: 'ltr', translationStatus: 'fallback' },
  { code: 'ru', nativeName: 'Русский', englishName: 'Russian', locale: 'ru-RU', dir: 'ltr', translationStatus: 'fallback' },
  { code: 'sa', nativeName: 'संस्कृतम्', englishName: 'Sanskrit', locale: 'sa-IN', dir: 'ltr', translationStatus: 'fallback' },
  { code: 'sr', nativeName: 'Српски', englishName: 'Serbian', locale: 'sr-RS', dir: 'ltr', translationStatus: 'fallback' },
  { code: 'si', nativeName: 'සිංහල', englishName: 'Sinhala', locale: 'si-LK', dir: 'ltr', translationStatus: 'fallback' },
  { code: 'sk', nativeName: 'Slovenčina', englishName: 'Slovak', locale: 'sk-SK', dir: 'ltr', translationStatus: 'fallback' },
  { code: 'es', nativeName: 'Español', englishName: 'Spanish', locale: 'es-ES', dir: 'ltr', translationStatus: 'complete', shortLabel: 'ES' },
  { code: 'sw', nativeName: 'Kiswahili', englishName: 'Swahili', locale: 'sw-KE', dir: 'ltr', translationStatus: 'fallback' },
  { code: 'sv', nativeName: 'Svenska', englishName: 'Swedish', locale: 'sv-SE', dir: 'ltr', translationStatus: 'fallback' },
  { code: 'ta', nativeName: 'தமிழ்', englishName: 'Tamil', locale: 'ta-IN', dir: 'ltr', translationStatus: 'complete', shortLabel: 'த' },
  { code: 'te', nativeName: 'తెలుగు', englishName: 'Telugu', locale: 'te-IN', dir: 'ltr', translationStatus: 'complete', shortLabel: 'తె' },
  { code: 'th', nativeName: 'ไทย', englishName: 'Thai', locale: 'th-TH', dir: 'ltr', translationStatus: 'fallback' },
  { code: 'tr', nativeName: 'Türkçe', englishName: 'Turkish', locale: 'tr-TR', dir: 'ltr', translationStatus: 'fallback' },
  { code: 'uk', nativeName: 'Українська', englishName: 'Ukrainian', locale: 'uk-UA', dir: 'ltr', translationStatus: 'fallback' },
  { code: 'ur', nativeName: 'اردو', englishName: 'Urdu', locale: 'ur-PK', dir: 'rtl', translationStatus: 'fallback' },
  { code: 'vi', nativeName: 'Tiếng Việt', englishName: 'Vietnamese', locale: 'vi-VN', dir: 'ltr', translationStatus: 'fallback' },
  { code: 'cy', nativeName: 'Cymraeg', englishName: 'Welsh', locale: 'cy-GB', dir: 'ltr', translationStatus: 'fallback' },
  { code: 'yo', nativeName: 'Yorùbá', englishName: 'Yoruba', locale: 'yo-NG', dir: 'ltr', translationStatus: 'fallback' },
  { code: 'zu', nativeName: 'isiZulu', englishName: 'Zulu', locale: 'zu-ZA', dir: 'ltr', translationStatus: 'fallback' },
] as const;

export const SORTED_LANGUAGES: LanguageMeta[] = [...SUPPORTED_LANGUAGES].sort((a, b) =>
  a.englishName.localeCompare(b.englishName, 'en')
);

const LANG_MAP = new Map<string, LanguageMeta>(
  SUPPORTED_LANGUAGES.map((l) => [l.code, l])
);

export const DEFAULT_LANGUAGE_CODE = 'en';

export function getLanguageMeta(code?: string): LanguageMeta {
  if (!code) return LANG_MAP.get(DEFAULT_LANGUAGE_CODE)!;
  return LANG_MAP.get(code) || LANG_MAP.get(DEFAULT_LANGUAGE_CODE)!;
}

export function isRtlLanguage(code?: string): boolean {
  return getLanguageMeta(code).dir === 'rtl';
}

export function isValidLanguageCode(code?: string): boolean {
  if (!code) return false;
  return LANG_MAP.has(code);
}

export function searchLanguages(query: string): LanguageMeta[] {
  const q = query.trim().toLowerCase();
  if (!q) return SORTED_LANGUAGES;
  return SORTED_LANGUAGES.filter(
    (l) =>
      l.englishName.toLowerCase().includes(q) ||
      l.nativeName.toLowerCase().includes(q) ||
      l.code.toLowerCase().includes(q)
  );
}

export const RECENT_LANGUAGES_KEY = 'velyo_recent_languages';
export const LANGUAGE_STORAGE_KEY = 'velyo_language';

export function loadRecentLanguages(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_LANGUAGES_KEY);
    if (!raw) return ['en', 'kn'];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return ['en', 'kn'];
    return parsed.filter((c): c is string => typeof c === 'string' && isValidLanguageCode(c)).slice(0, 5);
  } catch {
    return ['en', 'kn'];
  }
}

export function pushRecentLanguage(code: string): string[] {
  const next = [code, ...loadRecentLanguages().filter((c) => c !== code)].slice(0, 5);
  try {
    localStorage.setItem(RECENT_LANGUAGES_KEY, JSON.stringify(next));
  } catch {
    // ignore quota errors
  }
  return next;
}
