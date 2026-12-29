import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  getAppText,
  getLanguageMeta,
  isRtlLanguage,
  searchLanguages,
  SORTED_LANGUAGES,
  SUPPORTED_LANGUAGES,
  TRANSLATION_DICTIONARIES,
} from './appText';
import { formatShortDate } from '../utils/format';

describe('VELYO.LEDGER global i18n system', () => {
  it('registers a comprehensive global language catalog with unique codes', () => {
    assert.ok(SUPPORTED_LANGUAGES.length >= 60, `Expected >= 60 languages, got ${SUPPORTED_LANGUAGES.length}`);
    const codes = new Set(SUPPORTED_LANGUAGES.map((l) => l.code));
    assert.equal(codes.size, SUPPORTED_LANGUAGES.length, 'Language codes must be unique');
    assert.equal(SORTED_LANGUAGES.length, SUPPORTED_LANGUAGES.length);
  });

  it('has complete, non-empty translations matching English for every registered full dictionary', () => {
    const english = TRANSLATION_DICTIONARIES.en;
    const expectedKeys = Object.keys(english) as Array<keyof typeof english>;
    assert.ok(expectedKeys.length >= 80);

    const completeMeta = SUPPORTED_LANGUAGES.filter((l) => l.translationStatus === 'complete');
    assert.equal(completeMeta.length, Object.keys(TRANSLATION_DICTIONARIES).length);

    for (const meta of completeMeta) {
      const dict = TRANSLATION_DICTIONARIES[meta.code];
      assert.ok(dict, `Missing dictionary for complete language "${meta.code}"`);
      for (const key of expectedKeys) {
        const val = dict[key];
        assert.equal(typeof val, 'string', `Missing key "${String(key)}" in "${meta.code}"`);
        assert.ok((val as string).trim().length > 0, `Empty value for "${String(key)}" in "${meta.code}"`);
      }
    }
  });

  it('safely falls back to English for unknown and fallback-status language codes without raw keys', () => {
    const en = getAppText('en');
    assert.equal(en.tagline, 'Your world. Your wealth. Your way.');
    assert.equal(
      en.heroSupport,
      'One intelligent platform. Two independent financial worlds. Designed for every individual and every business.'
    );

    const sw = getAppText('sw');
    assert.equal(sw.tagline, en.tagline);
    assert.equal(sw.heroSupport, en.heroSupport);

    const unknown = getAppText('xx-unknown');
    assert.equal(unknown.tagline, en.tagline);
    assert.equal(getLanguageMeta('sw').translationStatus, 'fallback');
  });

  it('correctly identifies RTL languages', () => {
    for (const code of ['ar', 'he', 'ur', 'fa']) {
      assert.equal(isRtlLanguage(code), true, `Expected ${code} to be RTL`);
    }
    for (const code of ['en', 'kn', 'hi', 'ta', 'te', 'es', 'fr', 'de', 'pt', 'ja']) {
      assert.equal(isRtlLanguage(code), false, `Expected ${code} to be LTR`);
    }
  });

  it('supports searching by both native scripts and English names', () => {
    assert.ok(searchLanguages('arabic').some((l) => l.code === 'ar'));
    assert.ok(searchLanguages('العربية').some((l) => l.code === 'ar'));
    assert.ok(searchLanguages('ಕನ್ನಡ').some((l) => l.code === 'kn'));
    assert.ok(searchLanguages('日本語').some((l) => l.code === 'ja'));
    assert.ok(searchLanguages('hindi').some((l) => l.code === 'hi'));
  });

  it('formats short dates cleanly across diverse locales without throwing', () => {
    for (const code of ['en', 'kn', 'ar', 'de', 'ja']) {
      const formatted = formatShortDate('2026-12-29', code);
      assert.ok(typeof formatted === 'string' && formatted.length >= 4, `Bad formatted date for ${code}: ${formatted}`);
    }
  });
});
