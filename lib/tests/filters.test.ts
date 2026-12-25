import test from 'node:test';
import assert from 'node:assert/strict';
import { daysIn, listIn, rangeIn, tagsIn } from '../filters.ts';

test('what is chosen of each kind of filter, and nothing where nothing is', () => {
  const how = { filters: { category: ['manga'], pages: { from: 20 }, posted: { from: '2025-01-10', to: '2025-01-15' }, tags: { in: ['drama'], match: 'any' } } } as never;
  assert.deepEqual([listIn(how, 'category'), rangeIn(how, 'pages'), daysIn(how, 'posted'), tagsIn(how)],
    [['manga'], { from: 20 }, { from: '2025-01-10', to: '2025-01-15' }, { in: ['drama'], out: [], match: 'any' }]);
  assert.deepEqual([listIn(undefined, 'category'), rangeIn({}, 'pages'), daysIn(how, 'pages'), tagsIn({})], [[], {}, {}, { in: [], out: [] }]);
});
