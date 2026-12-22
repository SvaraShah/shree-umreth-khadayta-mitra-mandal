import { describe, expect, it } from 'vitest';
import {
  buildLocalizedPath,
  getLanguageFromPath,
  getLocalizedField,
  MANDAL_PLACEHOLDER,
} from '../localization.js';

describe('localization utilities', () => {
  it('extracts language segment from paths cleanly', () => {
    expect(getLanguageFromPath('/en')).toBe('en');
    expect(getLanguageFromPath('/gu/about')).toBe('gu');
    expect(getLanguageFromPath('/unknown')).toBeNull();
  });

  it('preserves equivalent subpaths when switching languages', () => {
    expect(buildLocalizedPath('gu', '/en/about')).toBe('/gu/about');
    expect(buildLocalizedPath('en', '/gu/events/sample-slug')).toBe(
      '/en/events/sample-slug'
    );
    expect(buildLocalizedPath('gu', '/')).toBe('/gu');
  });

  it('falls back cleanly when a translation is missing and never returns blank text', () => {
    expect(getLocalizedField({ en: 'English Title', gu: '' }, 'gu')).toEqual({
      text: 'English Title',
      isFallback: true,
      resolvedLang: 'en',
    });

    expect(getLocalizedField({ en: '', gu: '' }, 'en')).toEqual({
      text: MANDAL_PLACEHOLDER,
      isFallback: true,
      resolvedLang: 'en',
    });
  });
});
