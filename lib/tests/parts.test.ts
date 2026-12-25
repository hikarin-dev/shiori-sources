import test from 'node:test';
import assert from 'node:assert/strict';
import { fromEnd } from '../parts.ts';

test('the oldest first: the last page, each page turned round, down to the first', async () => {
  const pages = [['f', 'e'], ['d', 'c'], ['b']], asked: number[] = [];
  const read = async (page: number) => { asked.push(page); return { items: [...pages[page - 1]!], pages: 3 }; };
  assert.deepEqual(await fromEnd(null, read), { items: ['b'], next: 2 });
  assert.deepEqual(await fromEnd(2, read), { items: ['c', 'd'], next: 1 });
  assert.deepEqual(await fromEnd(1, read), { items: ['e', 'f'], next: null });
  assert.deepEqual(asked, [1, 3, 2, 1]);
  assert.deepEqual(await fromEnd(null, async () => ({ items: ['x', 'y'] })), { items: ['y', 'x'], next: null }, 'one page alone, which names no other');
});
