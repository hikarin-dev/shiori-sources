import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DECLARABLE, category } from '../words.ts';
import { CATEGORIES, RATINGS } from '../host.ts';

test("DECLARABLE is the model's table, word for word", () => {
  assert.deepEqual(DECLARABLE, {
    category: [{ id: 'asian porn', name: 'Asian Porn' }],
    rating: [{ id: 'erotica', name: 'Erotica' }, { id: 'pornographic', name: 'Pornographic' }],
  });
});

test("no declarable word is one the app ships", () => {
  for (const w of DECLARABLE.category) assert.ok(!(CATEGORIES as readonly string[]).includes(w.id), w.id);
  for (const w of DECLARABLE.rating) assert.ok(!(RATINGS as readonly string[]).includes(w.id), w.id);
});

test('category compares letters only, against the known words', () => {
  const known = [...CATEGORIES];
  const cases: [string, string][] = [
    ['Manga', 'manga'], ['Doujinshi', 'doujinshi'], ['Artist CG', 'artist cg'], ['artistcg', 'artist cg'],
    ['artist-cg', 'artist cg'], ['Game CG', 'game cg'], ['GAMECG', 'game cg'], ['Image Set', 'image set'],
    ['image_set', 'image set'], ['Western', 'western'], ['Cosplay', 'cosplay'],
  ];
  for (const [said, want] of cases) assert.equal(category(said, known), want, said);
});

test("a declared category is known only where the source declares it", () => {
  assert.equal(category('Asian Porn', CATEGORIES), undefined);
  assert.equal(category('asianporn', [...CATEGORIES, 'asian porn']), 'asian porn');
});

test('a word that is no category is undefined', () => {
  for (const v of ['Non-H', 'non-h', '', '  ', '---', 'webtoon', undefined, 42]) {
    assert.equal(category(v, CATEGORIES), undefined, String(v));
  }
});
