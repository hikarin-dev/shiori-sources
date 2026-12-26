import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tag, namespaced, status } from '../tags.ts';
import { STATUSES } from '../host.ts';

test('tag cleans the name into lower case', () => {
  assert.deepEqual(tag('genre', '  Slice of   Life '), { kind: 'genre', name: 'slice of life' });
  assert.equal(tag('genre', ''), undefined);
  assert.equal(tag('genre', 'N/A'), undefined);
  assert.equal(tag('genre', undefined), undefined);
});

test('namespaced reads the shared namespaces', () => {
  const cases: [string, { kind: string; name: string }][] = [
    ['female:glasses', { kind: 'tag:female', name: 'glasses' }],
    ['Male: Muscle', { kind: 'tag:male', name: 'muscle' }],
    ['f:glasses', { kind: 'tag:female', name: 'glasses' }],
    ['mixed:group', { kind: 'tag:mixed', name: 'group' }],
    ['other:full color', { kind: 'other', name: 'full color' }],
    ['parody:original', { kind: 'parody', name: 'original' }],
    ['series:some show', { kind: 'parody', name: 'some show' }],
    ['character:the hero', { kind: 'character', name: 'the hero' }],
    ['group:a circle', { kind: 'group', name: 'a circle' }],
    ['cosplayer:someone', { kind: 'cosplayer', name: 'someone' }],
    ['tag:full color', { kind: 'tag', name: 'full color' }],
    ['Full Color', { kind: 'tag', name: 'full color' }],
    ['re:zero', { kind: 'tag', name: 're:zero' }],
    ['constructor:x', { kind: 'tag', name: 'constructor:x' }],
  ];
  for (const [said, want] of cases) assert.deepEqual(namespaced(said), want, said);
});

test('namespaced: an artist or a language is no tag', () => {
  assert.equal(namespaced('artist:someone'), undefined);
  assert.equal(namespaced('language:english'), undefined);
  assert.equal(namespaced(''), undefined);
  assert.equal(namespaced(undefined), undefined);
  assert.equal(namespaced('female:'), undefined);
});

test("namespaced takes a source's own namespaces over the shared ones", () => {
  assert.deepEqual(namespaced('magazine:weekly', { magazine: 'publisher' }), { kind: 'publisher', name: 'weekly' });
  assert.deepEqual(namespaced('studio:x', { studio: 'group' }), { kind: 'group', name: 'x' });
});

test("status reads a site's words", () => {
  const cases: [string, string][] = [
    ['Ongoing', 'ongoing'], ['ONGOING', 'ongoing'], ['on-going', 'ongoing'], ['Publishing', 'ongoing'],
    ['Releasing', 'ongoing'], ['連載中', 'ongoing'], ['연재중', 'ongoing'],
    ['Completed', 'completed'], ['Finished', 'completed'], ['完結', 'completed'], ['완결', 'completed'],
    ['Hiatus', 'hiatus'], ['On Hiatus', 'hiatus'], ['On hold', 'hiatus'], ['On_Hold', 'hiatus'],
    ['Cancelled', 'cancelled'], ['Canceled', 'cancelled'], ['Discontinued', 'cancelled'], ['Dropped', 'cancelled'],
  ];
  for (const [said, want] of cases) assert.equal(status(said), want, said);
  for (const word of Object.values(STATUSES)) assert.equal(status(word), word);
});

test('status is undefined for a word it does not know', () => {
  for (const v of [undefined, '', 'unknown', 'N/A', 'Upcoming', 'constructor', 42]) assert.equal(status(v), undefined, String(v));
});
