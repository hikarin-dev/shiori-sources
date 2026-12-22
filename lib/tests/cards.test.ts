// cards.test.ts — a list's cards filled in from their items' pages (lib/cards.ts).
import test from 'node:test';
import assert from 'node:assert/strict';
import { filled } from '../cards.ts';

const cards = ['a', 'b', 'c'].map((ref) => ({ ref, title: ref.toUpperCase() }));

test('each card with what its page says, in order; one whose page can\'t be had as it was', async () => {
  const got = await filled(cards, async ({ ref }) => { if (ref === 'b') throw new Error('gone'); return { counts: { pages: ref === 'a' ? 1 : 3 } }; });
  assert.deepEqual(got, [{ ref: 'a', title: 'A', counts: { pages: 1 } }, { ref: 'b', title: 'B' }, { ref: 'c', title: 'C', counts: { pages: 3 } }]);
  assert.deepEqual(await filled([], async () => ({})), []);
});

test('where no page can be had, the call fails as the first did', async () => {
  await assert.rejects(filled(cards, async ({ ref }) => { throw new Error(`no ${ref}`); }), /no a/);
});
