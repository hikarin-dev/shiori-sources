import test from 'node:test';
import assert from 'node:assert/strict';
import { caseFaults, stable } from '../cases.ts';
import { iconFault, lacks } from '../release.ts';
import { readPicture } from '../host.ts';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ROOT } from '../build.ts';
import { LIVE_REQUESTS, budget, exchangeName, familyCases, forget, madeUp, nameOf, pictureFile, pruneRecordings, readRecordings, recordedPicture, spend, spent, standIn, unusedRecordings, writeExchange, writeRecording } from '../store.ts';
import { picturesAway, type Asked, type Case, type Exchanged, type Ran, type Recording } from '../replay/shapes.ts';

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

test('S1.17 the icon is asked for as the app asks: a picture, at that address, with no cookies', async () => {
  const site = (status: number, body: string, headers = {}) => (async (_url: unknown, o?: RequestInit) => { assert.deepEqual([o?.credentials, o?.redirect], ['omit', 'manual']); return new Response(status === 302 ? null : body, { status, headers }); }) as typeof fetch;
  const at = 'https://example.org/icon.png';
  assert.equal(await iconFault(at, site(200, '<svg xmlns="http://www.w3.org/2000/svg"/>')), null);
  assert.match((await iconFault(at, site(200, '<!doctype html><title>Just a moment</title>')))!, /no picture/);
  assert.match((await iconFault(at, site(302, '', { location: '/other.png' })))!, /answers 302, a redirect/);
  assert.match((await iconFault(at, site(403, 'no')))!, /answers 403$/);
  assert.match((await iconFault(at, site(200, `<svg>${' '.repeat(200_000)}`)))!, /over 128 KB/);
  let tries = 0;
  const drops = (times: number) => (async (...args: Parameters<typeof fetch>) => { if (tries++ < times) throw new Error('fetch failed'); return site(200, '<svg xmlns="http://www.w3.org/2000/svg"/>')(...args); }) as typeof fetch;
  assert.equal(await iconFault(at, drops(1)), null, 'a connection that dropped is tried once more');
  tries = 0;
  assert.match((await iconFault(at, drops(2)))!, /didn't come: fetch failed/);
});

test('S10.2 a family\'s case runs signed in on a site that shows nothing signed out, but one that proves the site says so', () => {
  const dir = mkdtempSync(join(tmpdir(), 'sources-family-'));
  try {
    for (const [name, c] of Object.entries({ item: { call: 'item' }, link: { call: 'link' }, refused: { call: 'item', proves: ['S7.4'] } })) writeFileSync(join(dir, `${name}.json`), JSON.stringify({ ...c, args: ['{home}/a'], asks: [] }));
    const auth = { kind: 'cookies', page: 'https://example.org/', cookies: ['example.org'], asks: ['s'] };
    const of = (unlocks: string[]) => familyCases(dir, { home: 'https://example.org', auth: { ...auth, unlocks } } as never).filter((c) => c.signedIn).map((c) => c.name);
    assert.deepEqual(of(['all']), ['item']);
    assert.deepEqual(of(['original']), []);
  } finally { rmSync(dir, { recursive: true, force: true }); }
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
  // (A field only some entries have, within a field of their own, whichever entry comes last.)
  const eight = Array.from({ length: 8 }, (_, i) => ({ ref: String(i), title: 'x', ...(i ? {} : { related: [] }), ...(i < 7 ? { uploader: 'y' } : {}) }));
  assert.deepEqual(lacks({ items: eight }, { items: [{ ref: 'a', title: 'x' }] }), ['.items[].uploader'], 'what few cards have may be on none today, and what nearly all have may not');
  assert.deepEqual(lacks({ items: [{ stats: { score: 9, rank: 1 } }] }, { items: [{ stats: { score: 8, rank: 2 } }, { stats: { rank: 3 } }] }), []);
  assert.deepEqual(lacks({ items: [{ stats: { score: 9, rank: 1 } }] }, { items: [{ stats: { rank: 3 } }] }), ['.items[].stats.score']);
  // An early-access lock whose time has come is over; one still to come, and a paid one, are missed.
  const locked = (lock: object) => ({ items: [{ ref: 'a', lock }] }), free = { items: [{ ref: 'a' }] };
  assert.deepEqual([locked({ kind: 'early', freeAt: 1_000_000 }), locked({ kind: 'early', freeAt: 99_999_999_999 }), locked({ kind: 'paid' })].map((was) => lacks(was, free)), [[], ['.items[].lock'], ['.items[].lock']]);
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

test('a recorded picture is kept outside git, in the store, and named by its recording; a stand-in is made again where the store hasn\'t it', () => {
  const base = mkdtempSync(join(tmpdir(), 'sources-pictures-'));
  try {
    const [dir, pictures] = [join(base, 'recordings'), join(base, 'pictures')];
    const asked = (path: string) => ({ method: 'GET' as const, url: `https://img.example.org/${path}`, headers: {} });
    const answer = (bytes: Uint8Array, type = 'image/png') => ({ status: 200, url: 'https://img.example.org/', headers: { 'content-type': type }, bytes });
    const stand = madeUp('image/png', 1280, 1811)!;
    const real = new Uint8Array([...stand.slice(0, -12), 1, 2, 3, ...stand.slice(-12)]);
    const svg = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"/>');
    writeRecording(dir, pictures, asked('stand.png'), answer(stand), []);
    writeRecording(dir, pictures, asked('real.png'), answer(real), []);
    writeRecording(dir, pictures, asked('drawn.svg'), answer(svg, 'image/svg+xml'), []);
    writeRecording(dir, pictures, asked('text'), answer(new TextEncoder().encode('{}'), 'application/json'), []);
    assert.deepEqual(readdirSync(dir).filter((f) => !f.endsWith('.recording.json')), [`${nameOf(asked('text'))}.json`], 'only the text is beside its recording');
    assert.equal(readdirSync(pictures).length, 3);
    const kept = JSON.parse(readFileSync(join(dir, `${nameOf(asked('stand.png'))}.recording.json`), 'utf8')) as Recording;
    assert.deepEqual(kept.answer.picture, { type: 'image/png', size: stand.length, sha256: createHash('sha256').update(stand).digest('hex'), width: 1280, height: 1811 });
    assert.equal(kept.answer.body, undefined);
    assert.equal(pictureFile(kept.answer.picture!), `${kept.answer.picture!.sha256}.png`);

    const read = () => new Map(readRecordings(dir, pictures).map((r) => [r.name, r]));
    assert.deepEqual(Buffer.from(read().get(nameOf(asked('real.png')))!.bytes, 'base64'), Buffer.from(real), 'read back from the store');
    rmSync(pictures, { recursive: true });
    const elsewhere = read();
    assert.deepEqual(Buffer.from(elsewhere.get(nameOf(asked('stand.png')))!.bytes, 'base64'), Buffer.from(stand), 'a stand-in holds nothing of the picture, and is made again');
    assert.deepEqual([elsewhere.get(nameOf(asked('real.png')))!.missing, elsewhere.get(nameOf(asked('drawn.svg')))!.missing, elsewhere.get(nameOf(asked('text')))!.missing], [true, true, undefined]);
    const cases = [{ name: 'page', asks: [nameOf(asked('real.png'))] }, { name: 'cover', asks: [nameOf(asked('stand.png'))] }];
    assert.deepEqual(picturesAway(cases, [...elsewhere.values()]), ['page'], 'a case that asks for a picture not on this computer is left out');
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
});

test('no picture is tracked under recordings/: the owner\'s rule, whatever a file is named', (t) => {
  const listed = spawnSync('git', ['ls-files', '-z', '--', 'recordings'], { cwd: ROOT, encoding: 'utf8' });
  if (listed.status !== 0) { t.skip('not a git checkout'); return; }
  const tracked = listed.stdout.split('\0').filter(Boolean);
  const pictures = tracked.filter((file) => /\.(png|jpe?g|gif|webp|avif|jxl|bmp|tiff?|heic|heif|ico|svg)$/i.test(file) || recordedPicture(readFileSync(join(ROOT, file)), '') !== null);
  assert.deepEqual(pictures, []);
});

test('recordings and exchanges no case asks are listed with their files, and pruned; what a case asks, the budget and the pictures stay', () => {
  const base = mkdtempSync(join(tmpdir(), 'sources-unused-'));
  try {
    const [dir, pictures] = [join(base, 'recordings'), join(base, 'pictures')];
    const asked = (path: string) => ({ method: 'GET' as const, url: `https://api.example.org/${path}`, headers: {} });
    const answer = (bytes: Uint8Array, type = 'application/json') => ({ status: 200, url: 'https://api.example.org/', headers: { 'content-type': type }, bytes });
    const text = new TextEncoder().encode('{}');
    for (const path of ['used', 'old']) writeRecording(dir, pictures, asked(path), answer(text), []);
    writeRecording(dir, pictures, asked('old.png'), answer(madeUp('image/png', 10, 10)!, 'image/png'), []);
    const used = writeExchange(dir, { page: 'p', route: 'r', value: 1 }, { ok: true, value: 'x' });
    const stale = writeExchange(dir, { page: 'p', route: 'r', value: 2 }, { ok: true, value: 'y' });
    spend(dir);
    const cases = [{ asks: [nameOf(asked('used')), used.name] }, { asks: [] }];
    assert.deepEqual(unusedRecordings(dir, cases), [
      { name: nameOf(asked('old')), files: [`${nameOf(asked('old'))}.recording.json`, `${nameOf(asked('old'))}.json`] },
      { name: nameOf(asked('old.png')), files: [`${nameOf(asked('old.png'))}.recording.json`] },
      { name: stale.name, files: [`${stale.name}.exchange.json`] },
    ].sort((a, b) => (a.files[0]! < b.files[0]! ? -1 : 1)));
    assert.deepEqual(forget({ recordings: dir, cases: cases as Case[] }, nameOf(asked('used'))), [], 'one a case asks stays');
    assert.deepEqual(forget({ recordings: dir, cases: cases as Case[] }, stale.name), [stale.name], 'the one named alone');
    assert.deepEqual(pruneRecordings({ recordings: dir, cases: cases as Case[] }).sort(), [nameOf(asked('old')), nameOf(asked('old.png'))].sort());
    assert.deepEqual(readdirSync(dir).sort(), [`${nameOf(asked('used'))}.json`, `${nameOf(asked('used'))}.recording.json`, `${used.name}.exchange.json`, 'spent.json'].sort());
    assert.equal(readdirSync(pictures).length, 1, 'the local store, which other checkouts share, is left as it is');
    assert.deepEqual(unusedRecordings(dir, cases), []);
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
});
