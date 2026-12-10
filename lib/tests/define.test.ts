import { test } from 'node:test';
import assert from 'node:assert/strict';
import { defineSource, defineSite, fail } from '../define.ts';
import { asSourceError } from '../host.ts';
import type { Calls } from '../host.ts';

test('defineSource and defineSite hand back the function they are given', () => {
  const open = () => ({}) as Calls;
  assert.equal(defineSource(open), open);
  const site = () => ({});
  assert.equal(defineSite(site), site);
});

test('fail throws an Error carrying its code, which the library reads', () => {
  assert.throws(() => fail('not-found', 'no such item'), (e: unknown) => {
    assert.ok(e instanceof Error);
    assert.equal((e as Error & { code: string }).code, 'not-found');
    assert.equal((e as Error).message, 'no such item');
    assert.equal(asSourceError(e).code, 'not-found');
    return true;
  });
  assert.throws(() => fail('changed'), { message: 'changed', code: 'changed' });
});
