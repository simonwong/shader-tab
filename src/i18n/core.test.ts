import { beforeAll, expect, it, vi } from 'vitest';
import {
  asError,
  createTranslator,
  isLanguage,
  legalPath,
  loadLocale,
  LOCALES,
  matchLocale,
  MessageError,
  messages,
  resolveLocale,
} from './core';
import { en, type MessageKey } from './en';
beforeAll(async () => {
  await Promise.all(LOCALES.map(loadLocale));
});
it.each([
  ['en-GB', 'en'],
  ['ja-JP', 'ja'],
  ['ko-KR', 'ko'],
  ['fr-CA', 'fr'],
  ['de-AT', 'de'],
  ['es-419', 'es'],
  ['zh', 'zh-CN'],
  ['zh-SG', 'zh-CN'],
  ['zh_CN', 'zh-CN'],
  ['zh-HK', 'zh-TW'],
  ['zh-MO', 'zh-TW'],
  ['zh-TW', 'zh-TW'],
  ['zh-Hans-HK', 'zh-CN'],
  ['zh-Hant-CN', 'zh-TW'],
  ['pt-BR', 'pt-BR'],
  ['pt-PT', 'pt-BR'],
  ['ru-RU', 'ru'],
  ['pl', 'pl'],
  ['tr-TR', 'tr'],
  ['it', undefined],
  ['constructor', undefined],
  ['', undefined],
])('matches browser tag %s to %s', (tag, locale) => {
  expect(matchLocale(tag)).toBe(locale);
});
it('honors a manual language and browser preference order, with English fallback', () => {
  expect(resolveLocale('de', ['zh-CN', 'en'])).toBe('de');
  expect(resolveLocale('auto', ['it', 'fr-CA', 'de'])).toBe('fr');
  expect(resolveLocale('auto', ['it'])).toBe('en');
  expect(resolveLocale('auto', [])).toBe('en');
  for (const value of [null, 1, 'constructor', 'zh-HK', 'EN'])
    expect(isLanguage(value)).toBe(false);
  expect(isLanguage('auto')).toBe(true);
});
const placeholders = (text: string) =>
  [...text.matchAll(/\{(\w+)\}/g)].map(match => match[1]).toSorted();
it('has complete nonempty catalogs with matching interpolation fields for every language', () => {
  for (const locale of LOCALES) {
    const dictionary = messages[locale]!;
    expect(Object.keys(dictionary).toSorted()).toEqual(Object.keys(en).toSorted());
    for (const key of Object.keys(en) as MessageKey[]) {
      expect(dictionary[key].trim()).not.toBe('');
      expect(placeholders(dictionary[key])).toEqual(placeholders(en[key]));
      expect(
        createTranslator(locale)(key, { count: 10, position: 2, title: 'Site', total: 6 }),
      ).not.toMatch(/\{\w+\}/);
    }
  }
});
it('inserts user titles literally and translates stable error codes after a language change', () => {
  expect(createTranslator('en')('removeLabel', { title: '{count} 中文' })).toBe(
    'Remove {count} 中文',
  );
  const error = new MessageError('bookmarkDeleted');
  expect(createTranslator('zh-CN')(error.key)).toBe('这条书签已被删除，请选择其他书签。');
  expect(createTranslator('en')(error.key)).toBe(
    'This bookmark was deleted. Choose another bookmark.',
  );
});
it('shows a translated message for errors Chrome words itself, and logs the original', () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  const known = new MessageError('favoritesLimit');
  expect(asError(known, 'saveFailed')).toBe(known);
  expect(warn).not.toHaveBeenCalled();
  const original = new Error('QUOTA_BYTES quota exceeded');
  expect(asError(original, 'saveFailed').key).toBe('saveFailed');
  expect(warn).toHaveBeenCalledWith(original);
  warn.mockRestore();
});
it('opens legal pages in the chosen language while preserving existing Chinese URLs', () => {
  expect(legalPath('privacy', 'zh-CN')).toBe('/privacy.html');
  expect(legalPath('licenses', 'ja')).toBe('/locales/ja/licenses.html');
});
