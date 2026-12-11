import test from 'node:test';
import assert from 'node:assert/strict';
import { caseFaults, stable } from '../cases.ts';
import { lacks } from '../release.ts';
import { readPicture } from '../host.ts';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { LIVE_REQUESTS, budget, exchangeName, madeUp, nameOf, spend, spent, standIn } from '../store.ts';
import type { Asked, Case, Exchanged, Ran } from '../replay/shapes.ts';

test('a picture\'s stand-in is a made-up file the library reads as the same type and size, and whole', () => {
  for (const type of ['image/png', 'image/jpeg', 'image/gif', 'image/webp', 'image/avif'] as const) {
    const file = madeUp(type, 1280, 1811)!;
    const read = readPicture(file.slice().buffer as ArrayBuffer, { 'content-length': String(file.length) }, 0);
    assert.deepEqual([read.type, read.width, read.height], [type, 1280, 1811], type);
    assert.deepEqual(standIn(file), file, `${type}: a stand-in's stand-in is itself`);
    assert.ok(file.length < 100, 'and nothing of a picture is in it');
  }
  assert.equal(standIn(new TextEncoder().encode('<!doctype html><title>no picture</title>')), null);
});

test('a recording is named by what it asked: readable, and apart from another request to the same path', () => {
  const a = nameOf({ method: 'GET', url: 'https://api.example.org/title/a1?include=cover' });
  const b = nameOf({ method: 'GET', url: 'https://api.example.org/title/a1?include=author' });
  const c = nameOf({ method: 'POST', url: 'https://api.example.org/title/a1?include=cover', body: '{}' });
  assert.match(a, /^get-api-example-org-title-a1-[0-9a-f]{8}$/);
  assert.equal(new Set([a, b, c]).size, 3);
});

const asked = (recording: string | null, seq = 0): Asked => ({ method: 'GET', url: 'https://api.example.org/x', headers: {}, session: false, as: 'client', picture: false, at: 0, recording, seq });
const exchanged = (recording: string | null, seq: number): Exchanged => ({ page: 'reader', route: 'list', value: 'popular', at: 0, recording, seq });
const ran = (more: Partial<Ran>): Ran => ({ name: 'c', value: { ref: 'a1', title: 'T' }, asked: [asked('one')], exchanged: [], told: [], again: { value: { title: 'T', ref: 'a1' }, asked: [], exchanged: [], told: [] }, findings: [], refs: [], traffic: [], ...more });
const c = (more: Partial<Case> = {}): Case => ({ name: 'c', call: 'item', args: ['a1'], asks: ['one'], gives: 'c.answer.json', ...more });

test('a case passes on the accepted answer whole and exactly its recordings, in order', () => {
  assert.deepEqual(caseFaults(c(), ran({}), { title: 'T', ref: 'a1' }), []);
  assert.equal(stable({ b: 1, a: [{ d: 1, c: 2 }] }), '{"a":[{"c":2,"d":1}],"b":1}');
  assert.match(caseFaults(c(), ran({}), { ref: 'a1', title: 'Other' })[0]!, /isn't the one accepted/);
  assert.match(caseFaults(c(), ran({}), undefined)[0]!, /no accepted answer/);
  assert.match(caseFaults(c({ asks: [] }), ran({}), { ref: 'a1', title: 'T' })[0]!, /exactly 0 recording/);
  assert.match(caseFaults(c({ asks: ['one', 'two'] }), ran({}), { ref: 'a1', title: 'T' })[0]!, /exactly 2 recording/);
  assert.match(caseFaults(c(), ran({ asked: [asked('one'), asked(null, 1)] }), { ref: 'a1', title: 'T' })[0]!, /never recorded/);
  assert.match(caseFaults(c(), ran({ again: { value: { ref: 'a1', title: 'Second time' }, asked: [], exchanged: [], told: [] } }), { ref: 'a1', title: 'T' })[0]!, /S1\.4/);
});

test('a case\'s exchanges with site pages are recordings it lists, in their place among its requests', () => {
  const both = ran({ asked: [asked('one', 0), asked('two', 2)], exchanged: [exchanged('page', 1)] });
  assert.deepEqual(caseFaults(c({ asks: ['one', 'page', 'two'] }), both, { ref: 'a1', title: 'T' }), []);
  assert.match(caseFaults(c({ asks: ['one', 'two', 'page'] }), both, { ref: 'a1', title: 'T' })[0]!, /exactly 3 recording/);
  assert.match(caseFaults(c({ asks: ['one', 'two'] }), ran({ asked: [asked('one', 0), asked('two', 2)], exchanged: [exchanged(null, 1)] }), { ref: 'a1', title: 'T' })[0]!, /site page "reader" for an exchange that was never recorded/);
  const name = exchangeName({ page: 'reader', route: 'list', value: 'popular' });
  assert.match(name, /^page-reader-list-[0-9a-f]{8}$/);
  assert.notEqual(name, exchangeName({ page: 'reader', route: 'list', value: 'latest' }));
});

test('a case that must fail passes only on that code', () => {
  const failed = ran({ value: undefined, error: { code: 'not-found', message: 'gone' }, again: { error: { code: 'not-found', message: 'gone' }, asked: [], exchanged: [], told: [] } });
  assert.deepEqual(caseFaults(c({ throws: 'not-found', gives: undefined }), failed, undefined), []);
  assert.match(caseFaults(c({ throws: 'sign-in', gives: undefined }), failed, undefined)[0]!, /failed as "not-found"/);
  assert.match(caseFaults(c({ throws: 'not-found', gives: undefined }), ran({}), undefined)[0]!, /it answered/);
});

test('against the site, an answer is held to the fields its recording had, not to the languages a text happened to have', () => {
  const accepted = { items: [{ ref: 'a', title: { en: 'A', ja: 'エー' }, cover: 'https://example.org/a.png', tags: [{ kind: 'genre', name: 'x' }] }, { ref: 'b', title: 'B', description: { en: 'About b.' } }], next: 2 };
  assert.deepEqual(lacks(accepted, { items: [{ ref: 'c', title: { ko: '씨' }, cover: 'https://example.org/c.png', tags: [{ kind: 'genre', name: 'y' }], description: { fr: 'De c.' } }], next: null }), []);
  assert.deepEqual(lacks(accepted, { items: [{ ref: 'c', title: 'C', tags: [{ name: 'y' }] }], next: 3 }), ['.items[].cover', '.items[].tags[].kind', '.items[].description']);
});

test('a build\'s budget is the number, and what the owner granted that build above it', () => {
  const dir = mkdtempSync(join(tmpdir(), 'sources-budget-'));
  try {
    assert.equal(budget(dir), LIVE_REQUESTS, 'no grant: the number');
    for (let i = 0; i < 3; i++) spend(dir);
    assert.equal(spent(dir), 3);
    writeFileSync(join(dir, 'granted.json'), JSON.stringify({ granted: 120, on: '2026-12-11', for: 'a run in the real app' }));
    assert.equal(budget(dir), LIVE_REQUESTS + 120, 'the grant, added');
    assert.equal(spent(dir), 3, 'what is spent stays as counted');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('two ranged reads of one file are two recordings, and a read with no range keeps the name it always had', () => {
  const url = 'https://data.example.org/index.bin';
  const first = nameOf({ method: 'GET', url, headers: { range: 'bytes=0-15' } });
  const later = nameOf({ method: 'GET', url, headers: { Range: 'bytes=16-31' } });
  assert.notEqual(first, later);
  assert.equal(nameOf({ method: 'GET', url, headers: { accept: 'application/json' } }), nameOf({ method: 'GET', url }));
});
