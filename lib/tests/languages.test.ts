import { test } from 'node:test';
import assert from 'node:assert/strict';
import { languageCode } from '../languages.ts';

test('a code already, canonically cased', () => {
  const cases: [string, string][] = [
    ['en', 'en'], ['EN', 'en'], ['ja', 'ja'], ['pt-br', 'pt-BR'], ['pt_BR', 'pt-BR'], ['zh-hans', 'zh-Hans'],
    ['zh-HANT', 'zh-Hant'], ['zh-hk', 'zh-HK'], ['es-419', 'es-419'], ['id', 'id'], ['vi', 'vi'], ['fil', 'fil'],
  ];
  for (const [said, code] of cases) assert.equal(languageCode(said), code, said);
});

test("a country's code, or a site's own subtag, as the language's", () => {
  const cases: [string, string][] = [
    ['jp', 'ja'], ['JP', 'ja'], ['kr', 'ko'], ['cn', 'zh'], ['vn', 'vi'], ['ua', 'uk'],
    ['es-la', 'es-419'], ['ja-ro', 'ja-Latn'], ['ko-ro', 'ko-Latn'], ['jp-ro', 'ja-Latn'],
  ];
  for (const [said, code] of cases) assert.equal(languageCode(said), code, said);
});

test('the names a site with every language has, and no code of three letters that is a word', () => {
  for (const [said, code] of [['Afrikaans', 'af'], ['Aramaic', 'arc'], ['Swahili', 'sw'], ['Telugu', 'te'], ['Welsh', 'cy'], ['Zulu', 'zu']] as const) assert.equal(languageCode(said), code, said);
  assert.equal(languageCode('lad'), undefined);
});

test('English names', () => {
  const cases: [string, string][] = [
    ['English', 'en'], ['japanese', 'ja'], ['KOREAN', 'ko'], ['Chinese', 'zh'],
    ['Chinese (Simplified)', 'zh-Hans'], ['Simplified Chinese', 'zh-Hans'], ['Chinese (Traditional)', 'zh-Hant'],
    ['Brazilian Portuguese', 'pt-BR'], ['Portuguese (Br)', 'pt-BR'], ['Portuguese (Brazil)', 'pt-BR'],
    ['Portuguese', 'pt'], ['Spanish', 'es'], ['Spanish (LATAM)', 'es-419'], ['Spanish (Latin America)', 'es-419'],
    ['French', 'fr'], ['German', 'de'], ['Italian', 'it'], ['Russian', 'ru'], ['Polish', 'pl'], ['Turkish', 'tr'],
    ['Arabic', 'ar'], ['Thai', 'th'], ['Vietnamese', 'vi'], ['Indonesian', 'id'], ['Filipino', 'fil'],
    ['Tagalog', 'fil'], ['Malay', 'ms'], ['Ukrainian', 'uk'], ['Hungarian', 'hu'], ['Czech', 'cs'],
    ['Dutch', 'nl'], ['Swedish', 'sv'], ['Greek', 'el'], ['Hebrew', 'he'], ['Hindi', 'hi'], ['Persian', 'fa'],
    ['Romanian', 'ro'], ['Bulgarian', 'bg'], ['Mongolian', 'mn'], ['Burmese', 'my'], ['Japanese (Romaji)', 'ja-Latn'],
    ['  english  ', 'en'],
  ];
  for (const [said, code] of cases) assert.equal(languageCode(said), code, said);
});

test("the language's own name", () => {
  const cases: [string, string][] = [
    ['日本語', 'ja'], ['한국어', 'ko'], ['中文', 'zh'], ['简体中文', 'zh-Hans'], ['繁體中文', 'zh-Hant'],
    ['Español', 'es'], ['Espanol', 'es'], ['Español (LATAM)', 'es-419'], ['Português (Brasil)', 'pt-BR'],
    ['Français', 'fr'], ['Deutsch', 'de'], ['Italiano', 'it'], ['Bahasa Indonesia', 'id'], ['Русский', 'ru'],
    ['Українська', 'uk'], ['Tiếng Việt', 'vi'], ['ไทย', 'th'], ['العربية', 'ar'], ['Polski', 'pl'], ['Türkçe', 'tr'],
    ['Bahasa Melayu', 'ms'], ['Ελληνικά', 'el'], ['עברית', 'he'], ['Magyar', 'hu'], ['Čeština', 'cs'],
  ];
  for (const [said, code] of cases) assert.equal(languageCode(said), code, said);
});

test('a word that names no language is undefined', () => {
  for (const v of [undefined, null, '', ' ', 'Raw', 'raw', 'Translated', 'Rewrite', 'Speechless', 'Text Cleaned',
    'xx', 'zz', 'unknown', 'N/A', 'English!', 'constructor', 'toString', 42, {}]) {
    assert.equal(languageCode(v), undefined, String(v));
  }
});
