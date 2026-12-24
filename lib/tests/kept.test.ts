// kept.test.ts — a page of the site read once for the calls that need it (lib/kept.ts).
import test from 'node:test';
import assert from 'node:assert/strict';
import type { Handles, Json } from '../host.ts';
import { keptPage } from '../kept.ts';

function cache() {
  const kept = new Map<string, Json>(), for_: number[] = [];
  return { for_, h: { cache: { get: async (key: string) => kept.get(key), set: async (key: string, value: Json, seconds: number) => { kept.set(key, value); for_.push(seconds); } } } as unknown as Handles };
}

test('a page is asked once by its ref for ten minutes; one that failed, or is too long to keep, again', async () => {
  const { h, for_ } = cache(), asked: string[] = [];
  const read = keptPage(h, 'gallery', async (ref) => {
    asked.push(ref);
    if (ref === 'bad' && asked.filter((r) => r === 'bad').length === 1) throw new Error('gone');
    return { ref, words: ref === 'long' ? 'x'.repeat(70_000) : '' };
  });
  assert.deepEqual([await read('a'), await read('a'), (await read('b')).ref], [{ ref: 'a', words: '' }, { ref: 'a', words: '' }, 'b']);
  await assert.rejects(read('bad'), /gone/);
  assert.equal((await read('bad')).ref, 'bad');
  await read('long');
  await read('long');
  assert.deepEqual(asked, ['a', 'b', 'bad', 'bad', 'long', 'long']);
  assert.deepEqual(for_, [600, 600, 600]);
});
