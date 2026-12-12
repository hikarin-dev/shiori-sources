import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { bootScript, sourceScript } from '../build.ts';
import type { Manifest } from '../host.ts';
import { recordingsOf } from '../cases.ts';
import { exchangeName, nameOf, standIn } from '../store.ts';
import { withBrowser, type Run } from '../replay/run.ts';
import type { Case, Input, Loaded, LoadedExchange } from '../replay/shapes.ts';
import { PAGED_DIR, pagedManifest } from './fixtures/paged.ts';

const manifest: Manifest = {
  spec: '1.0', id: 'example', name: 'Example', home: 'https://example.org', kind: 'series', adult: false, languages: ['en'],
  hosts: ['example.org', { host: 'api.example.org', as: 'client' }, '*.cdn.example.net'],
  pace: { interval: 1000, images: 3, basis: { from: 'published', url: 'https://example.org/limits' } },
  lists: ['popular'], refs: { item: { link: '{home}/title/{ref}', reads: ['{home}/title/{ref}'] } }, gives: ['description'],
  settings: [{ id: 'order', name: 'Order', kind: 'one', options: ['new', 'old'], default: 'new' }],
};
const png = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='), (c) => c.charCodeAt(0));
const recorded = (url: string, body: unknown, status = 200): Loaded => {
  const request = { method: 'GET' as const, url, headers: {} };
  const bytes = body instanceof Uint8Array ? body : new TextEncoder().encode(JSON.stringify(body));
  return { request, answer: { status, url, headers: { 'content-type': body instanceof Uint8Array ? 'image/png' : 'application/json' }, body: 'in memory' }, at: '2026-03-04T05:06:07.000Z', name: nameOf(request), bytes: Buffer.from(bytes).toString('base64') };
};
const recordings = [
  recorded('https://api.example.org/list/popular?page=1', { titles: [{ id: 'a1', name: 'First' }, { id: 'b2', name: 'Second' }], more: true }),
  recorded('https://api.example.org/list/popular?page=2', { titles: [{ id: 'c3', name: 'Third' }], more: false }),
  recorded('https://api.example.org/title/a1', { id: 'a1', name: 'First', summary: 'About the first.' }),
  recorded('https://api.example.org/pages/a1', ['https://a.cdn.example.net/a1/1.png']),
  recorded('https://a.cdn.example.net/a1/1.png', standIn(png)!),
];
const named = (url: string) => nameOf({ method: 'GET', url });
const one = (call: string, args: Case['args'], asks: string[] = []): Case => ({ name: `${call}-${String(args[0])}`, call, args, asks });

let input: (cases: Case[]) => Input;
let close: () => void;
let run: Run;
before(async () => {
  const [boot, source] = await Promise.all([bootScript(), sourceScript(join(import.meta.dirname, 'fixtures/example'))]);
  input = (cases) => ({ mode: 'replay', boot, source, manifest, recordings, exchanges: [], cases });
  await new Promise<void>((ready) => { void withBrowser((given) => new Promise<void>((done) => { run = given; close = done; ready(); })); });
});
after(() => close());

test('a case\'s call runs in the source\'s walled frame, against the library itself, answered from the recordings', async () => {
  const out = await run(input([one('list', ['popular']), one('item', ['a1']), one('pages', ['a1']), one('page', ['https://a.cdn.example.net/a1/1.png'])]));
  assert.equal(out.failed, undefined);
  assert.deepEqual(out.calls.sort(), ['derive', 'item', 'list', 'page', 'pages']);
  const [list, item, pages, page] = out.ran;
  assert.deepEqual(list!.value, { items: [{ ref: 'a1', title: 'First' }, { ref: 'b2', title: 'Second' }], next: 2 });
  assert.deepEqual(list!.asked.map((a) => [a.recording, a.as, a.session]), [[named('https://api.example.org/list/popular?page=1'), 'client', false]]);
  assert.deepEqual(item!.value, { ref: 'a1', title: 'First', description: 'About the first.', extra: { id: 'a1', name: 'First', summary: 'About the first.' } });
  assert.deepEqual(pages!.value, [{ picture: 'https://a.cdn.example.net/a1/1.png' }]);
  assert.deepEqual([(page!.value as { type: string }).type, (page!.value as { width: number }).width, page!.asked[0]!.picture], ['image/png', 1, true]);
});

test('S1.4 the call is run again in the used frame; S2.11 an item\'s `extra` derives the item with no request; S1.15 each ref\'s link reads back', async () => {
  const out = await run(input([one('item', ['a1']), one('item', ['counts']), one('list', ['popular'])]));
  const [item, counts, list] = out.ran;
  assert.deepEqual(item!.again.value, item!.value);
  assert.deepEqual([item!.derived!.value, item!.derived!.asked.length], [item!.value, 0]);
  assert.deepEqual([counts!.value, counts!.again.value], [{ ref: 'counts', title: 'call 1' }, { ref: 'counts', title: 'call 2' }], 'what a source keeps between calls shows');
  assert.deepEqual(list!.refs, [{ ref: 'a1', of: 'item', link: 'https://example.org/title/a1', reads: { ref: 'a1' }, short: 'a1' }, { ref: 'b2', of: 'item', link: 'https://example.org/title/b2', reads: { ref: 'b2' }, short: 'b2' }]);
});

test('a link or short id case names a chapter\'s ref by "chapter", and is read by the chapter\'s rule; else by the item\'s', async () => {
  const chaptered: Manifest = { ...manifest, refs: {
    item: { link: '{home}/series/{ref}', reads: ['{home}/series/{ref}'] },
    chapter: { shape: '{title}~{chapter}', of: '{title}', link: '{home}/series/{title}/{chapter}', reads: ['{home}/series/{title}/{chapter}'], short: '{chapter}' },
  } };
  const out = await run({ ...input([
    { ...one('link', ['s1~c2', null, 'chapter']), name: 'link-chapter' }, { ...one('link', ['s1']), name: 'link-item' },
    { ...one('shortId', ['s1~c2', 'chapter']), name: 'short-chapter' },
  ]), manifest: chaptered });
  assert.deepEqual(out.ran.map((r) => [r.name, r.value ?? r.error]), [
    ['link-chapter', 'https://example.org/series/s1/c2'], ['link-item', 'https://example.org/series/s1'], ['short-chapter', 'c2']]);
});

test('S4.1 the frame offers what the spec lists and nothing else; a source that reaches for more fails', async () => {
  const out = await run(input([one('item', ['offers']), one('item', ['reaches']), one('item', ['gone']), one('item', ['clock']), one('item', ['never-recorded'])]));
  const [offers, reaches, gone, clock, never] = out.ran;
  assert.equal((offers!.value as { title: string }).title, 'DOMParser URL TextDecoder crypto structuredClone');
  assert.equal(reaches!.error?.code, 'changed');
  assert.deepEqual(gone!.error, { code: 'not-found', message: 'the site says it was removed' });
  assert.equal((clock!.value as { title: string }).title.slice(0, 4), '2026', 'the frame\'s clock is the run\'s');
  assert.deepEqual([never!.error?.code, never!.asked.every((a) => a.recording === null)], ['unavailable', true], 'a request never recorded isn\'t answered');
});

test('a report is noted and never sent, and counts as no request; a case answers the setting it names', async () => {
  const address = 'https://a.cdn.example.net/a1/1.png';
  const out = await run(input([one('page', [address], [named(address)]), one('item', ['chosen']), { ...one('item', ['chosen']), settings: { order: 'old' } }]));
  const [page, byDefault, chosen] = out.ran;
  assert.deepEqual(page!.asked.map((a) => a.url), [address], 'the picture alone was asked for');
  assert.deepEqual(page!.told, [{ url: 'https://api.example.org/report', body: '{"bytes":58}' }]);
  assert.equal(page!.error, undefined);
  assert.deepEqual([(byDefault!.value as { title: string }).title, (chosen!.value as { title: string }).title], ['new', 'old']);
});

test('a signed-in case of a source signed in by its session finds the request recorded signed in, and a signed-out case the one recorded signed out', async () => {
  const signedIn: Manifest = { ...manifest, hosts: ['example.org', { host: 'api.example.org', session: true }, '*.cdn.example.net'], auth: { kind: 'cookies', unlocks: ['adult'], cookies: ['api.example.org'], asks: ['member'] } };
  const request = { method: 'GET' as const, url: 'https://api.example.org/title/a1', headers: { cookie: '<session>' } };
  const as = (summary: string, signed: boolean): Loaded => ({
    request, answer: { status: 200, url: request.url, headers: { 'content-type': 'application/json' }, body: 'in memory' }, at: '2026-03-04T05:06:07.000Z',
    ...(signed ? { signedIn: true as const } : {}), name: nameOf(request, signed), bytes: Buffer.from(JSON.stringify({ id: 'a1', name: 'First', summary })).toString('base64'),
  });
  const [out, signed] = [as('Signed out.', false), as('Signed in.', true)];
  const out1 = await run({ ...input([one('item', ['a1']), { ...one('item', ['a1']), name: 'item-signed', signedIn: true }]), manifest: signedIn, recordings: [out, signed] });
  assert.deepEqual(out1.ran.map((r) => [(r.value as { description: string }).description, r.asked[0]!.recording]), [['Signed out.', out.name], ['Signed in.', signed.name]]);
  assert.notEqual(out.name, signed.name);
  // Recorded signed out alone, a signed-in case finds nothing.
  const lone = await run({ ...input([{ ...one('item', ['a1']), signedIn: true }]), manifest: signedIn, recordings: [out] });
  assert.deepEqual([lone.ran[0]!.error?.code, lone.ran[0]!.asked[0]!.recording], ['unavailable', null]);
});

test('S8.2 requests keep to the pace on the run\'s own clock, with no waiting', async () => {
  const started = Date.now();
  const cases = [{ name: 'two-parts', call: 'list', args: ['popular'], asks: [] }];
  const first = (await run(input(cases))).ran[0]!;
  const second = (await run({ ...input([{ ...cases[0]!, args: ['popular', 2] }]) })).ran[0]!;
  assert.deepEqual(second.value, { items: [{ ref: 'c3', title: 'Third' }], next: null });
  assert.ok(first.again.asked[0]!.at - first.asked[0]!.at >= 1000, 'the second request started an interval after the first');
  assert.ok(Date.now() - started < 20_000);
});

test('S5.3 a site page\'s exchanges are answered from their recordings, the token one earns among them, each in its place among the requests', async () => {
  const exchange = (page: string, route: string, value: string | undefined, answer: LoadedExchange['answer']): LoadedExchange => {
    const sent = { page, route, ...(value !== undefined ? { value } : {}) };
    return { exchange: sent, answer, at: '2026-03-04T05:06:07.000Z', name: exchangeName(sent) };
  };
  const exchanges = [
    exchange('reader', 'list', 'popular', { ok: true, value: { items: [{ ref: 'a1', title: 'First' }] } }),
    exchange('reader', 'list', 'latest', { ok: false, code: 'sign-in', message: 'the site wants a sign-in' }),
    exchange('gate', 'token', undefined, { ok: true, value: 'token-1' }),
  ];
  const item = recorded('https://api.example.org/item/a1', { title: 'First' });
  const [boot, source] = await Promise.all([bootScript(), sourceScript(PAGED_DIR)]);
  const out = await run({ mode: 'replay', boot, source, manifest: pagedManifest(), recordings: [item], exchanges, cases: [one('list', ['popular']), one('item', ['a1']), one('list', ['latest'])] });
  assert.equal(out.failed, undefined);
  const [list, got, locked] = out.ran;
  assert.deepEqual([list!.value, recordingsOf(list!)], [{ items: [{ ref: 'a1', title: 'First' }], next: null }, [exchanges[0]!.name]]);
  assert.deepEqual([(got!.value as { title: string }).title, recordingsOf(got!)], ['First', [exchanges[2]!.name, item.name]], 'the token is earned before the request that carries it');
  assert.equal(got!.asked[0]!.headers['x-token'], 'token-1');
  assert.deepEqual(locked!.error, { code: 'sign-in', message: 'the site wants a sign-in' });
  const never = (await run({ mode: 'replay', boot, source, manifest: pagedManifest(), recordings: [], exchanges: [], cases: [one('list', ['popular'])] })).ran[0]!;
  assert.deepEqual([never.error?.code, never.exchanged.map((e) => e.recording)], ['unavailable', [null]], 'an exchange never recorded isn\'t answered');
});

test('S5.3 the same asked of a page again in one call is answered in order: the nth ask, the nth answer recorded', async () => {
  const sent = { page: 'reader', route: 'list', value: 'popular' };
  const answers = [{ items: [] }, { items: [{ ref: 'a1', title: 'First' }] }];
  const exchanges: LoadedExchange[] = answers.map((value, i) => ({ exchange: sent, answer: { ok: true, value }, at: '2026-03-04T05:06:07.000Z', ...(i ? { nth: i + 1 } : {}), name: exchangeName(sent, i + 1) }));
  const [boot, source] = await Promise.all([bootScript(), sourceScript(PAGED_DIR)]);
  const [list] = (await run({ mode: 'replay', boot, source, manifest: pagedManifest(), recordings: [], exchanges, cases: [one('list', ['popular'])] })).ran;
  assert.deepEqual([list!.value, recordingsOf(list!)], [{ items: [{ ref: 'a1', title: 'First' }], next: null }, exchanges.map((e) => e.name)]);
  assert.deepEqual(list!.again.value, list!.value, 'the call run again is answered in the same order');
});
