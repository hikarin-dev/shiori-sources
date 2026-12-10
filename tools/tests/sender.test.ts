import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Manifest } from '../host.ts';
import { LIVE_REQUESTS, plainSender, spent } from '../sender.ts';
import { madeUp, recordingsDir } from '../store.ts';

// The world's `fetch` is stood in for here: no site is asked anything.
const ID = 'zz-sender-test';
const manifest = { id: ID, hosts: [{ host: 'api.example.org', sees: ['x-pages'] }, 'img.example.org'], signs: [], buckets: [] } as unknown as Manifest;
const real = globalThis.fetch;
let asked: { url: string; init: RequestInit }[] = [];
globalThis.fetch = (async (url: string, init: RequestInit) => {
  asked.push({ url, init });
  if (url.includes('img.')) return new Response(new Uint8Array([...madeUp('image/png', 800, 1200)!, 1, 2, 3]).slice(0, 67), { headers: { 'content-type': 'image/png', 'set-cookie': 'id=secret' } });
  return new Response('{"ok":true}', { status: 200, headers: { 'content-type': 'application/json', 'set-cookie': 'id=secret', 'x-pages': '3', server: 'made-up' } });
}) as typeof fetch;
after(() => { globalThis.fetch = real; rmSync(recordingsDir(ID), { recursive: true, force: true }); });
const request = (url: string) => ({ method: 'GET' as const, url, headers: { accept: 'application/json' }, referer: 'https://example.org/', session: false, as: 'client' as const, cache: false });

test('what was never recorded is asked once, counted and recorded; after that it\'s free', async () => {
  const sender = plainSender(ID, manifest);
  const first = await sender.send(request('https://api.example.org/a'));
  assert.ok(!('failed' in first));
  assert.deepEqual([first.status, first.headers, Buffer.from(first.bytes, 'base64').toString()], [200, { 'content-type': 'application/json', 'content-length': '11', 'x-pages': '3' }, '{"ok":true}'],
    'only the headers the library or the source reads are kept: never a cookie');
  assert.deepEqual([asked.length, (asked[0]!.init.headers as Record<string, string>)['user-agent'], (asked[0]!.init.headers as Record<string, string>).referer, asked[0]!.init.redirect], [1, 'sources-tester/1.0', 'https://example.org/', 'manual']);
  await sender.send(request('https://api.example.org/a'));
  await plainSender(ID, manifest).send(request('https://api.example.org/a'));
  assert.deepEqual([asked.length, sender.live(), spent(ID)], [1, 1, 1], 'the same request again, in this run or the next, asks no one');
  assert.deepEqual(readdirSync(recordingsDir(ID)).filter((f) => f !== 'spent.json').length, 2, 'a recording is two files');
});

test('a picture is never kept: its stand-in is, and the run is handed the stand-in', async () => {
  const got = await plainSender(ID, manifest).send({ ...request('https://img.example.org/1.png'), cache: true });
  assert.ok(!('failed' in got));
  assert.deepEqual(Buffer.from(got.bytes, 'base64'), Buffer.from(madeUp('image/png', 800, 1200)!));
  assert.equal(got.headers['content-length'], String(madeUp('image/png', 800, 1200)!.length));
});

test('a run against the site asks afresh and writes nothing; and the budget stops everything once spent', async () => {
  const before = readdirSync(recordingsDir(ID)).length;
  asked = [];
  const fresh = plainSender(ID, manifest, { fresh: true, keep: false });
  await fresh.send(request('https://api.example.org/a'));
  await fresh.send(request('https://api.example.org/a'));
  assert.deepEqual([asked.length, readdirSync(recordingsDir(ID)).length], [1, before], 'asked once in the run, and nothing written');
  writeFileSync(join(recordingsDir(ID), 'spent.json'), JSON.stringify({ spent: LIVE_REQUESTS }));
  const stopped = await plainSender(ID, manifest).send(request('https://api.example.org/never-asked'));
  assert.deepEqual(stopped, { failed: `the budget of ${LIVE_REQUESTS} live requests is spent` });
  assert.equal(asked.length, 1);
  assert.ok(existsSync(recordingsDir(ID)));
});
