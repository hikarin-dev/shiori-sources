import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { bootScript, sourceScript } from '../build.ts';
import { owedLive, signedOutCases, verdicts, waiting, type Evidence, type LiveRecord } from '../checks.ts';
import { joined, misfit, sameOfAll, untold } from '../fits.ts';
import type { Chapter, Item, Json, Manifest } from '../host.ts';
import { byHand, choicesFault, FILTERS, kindUnsaid, leftInFault, ordersFault, languagesFault, fieldsFault, frontUnproven, listingsFault, owedFields, pageFault, readerFault, singleFault, tagsFault, kindsFault, layoutFault, partsOf, chosenParts, uncounted, unproven, wordsFault } from '../offered.ts';
import { reportOf } from '../release.ts';
import { nameOf, siteValues } from '../store.ts';
import { withBrowser } from '../replay/run.ts';
import type { Case, Loaded, Ran } from '../replay/shapes.ts';

// The made-up source of the tester's tests, with cases as an author would write them, run once.
const manifest: Manifest = {
  spec: '1.0', id: 'example', name: 'Example', home: 'https://example.org', kind: 'series', adult: false, languages: ['en'],
  hosts: ['example.org', { host: 'api.example.org', as: 'client' }, '*.cdn.example.net'],
  pace: { interval: 1000, images: 3, basis: { from: 'published', url: 'https://example.org/limits' } },
  lists: ['popular'], refs: { item: { link: '{home}/title/{ref}', reads: ['{home}/title/{ref}'] } }, gives: ['description', 'cover'],
};
const recorded = (url: string, body: unknown): Loaded => {
  const request = { method: 'GET' as const, url, headers: {} };
  return { request, answer: { status: 200, url, headers: { 'content-type': 'application/json' }, body: 'in memory' }, at: '2026-03-04T05:06:07.000Z', name: nameOf(request), bytes: Buffer.from(JSON.stringify(body)).toString('base64') };
};
const urls = { one: 'https://api.example.org/list/popular?page=1', two: 'https://api.example.org/list/popular?page=2', a1: 'https://api.example.org/title/a1' };
const recordings = [
  recorded(urls.one, { titles: [{ id: 'a1', name: 'First' }, { id: 'b2', name: 'Second' }], more: true }),
  recorded(urls.two, { titles: [{ id: 'c3', name: 'Third' }], more: false }),
  recorded(urls.a1, { id: 'a1', name: 'First', summary: 'About the first.' }),
];
const named = (url: string) => nameOf({ method: 'GET', url });
const cases: Case[] = [
  { name: 'list-1', call: 'list', args: ['popular'], asks: [named(urls.one)], gives: 'x' },
  { name: 'list-2', call: 'list', args: ['popular', 2], asks: [named(urls.two)], gives: 'x' },
  { name: 'item', call: 'item', args: ['a1'], asks: [named(urls.a1)], gives: 'x' },
  { name: 'gone', call: 'item', args: ['gone'], asks: [], throws: 'not-found' },
];
const answers = new Map<string, Json>([
  ['list-1', { items: [{ ref: 'a1', title: 'First' }, { ref: 'b2', title: 'Second' }], next: 2 }],
  ['list-2', { items: [{ ref: 'c3', title: 'Third' }], next: null }],
  ['item', { ref: 'a1', title: 'First', description: 'About the first.', extra: { id: 'a1', name: 'First', summary: 'About the first.' } }],
]);

/** What the made-up site offers, as its source's `options.json` would say it. */
const offered = {
  seen: ['https://example.org/search'], orders: {}, filters: {}, listings: { 'Front page': { left: 'the same titles, with an article', because: 'other' }, Popular: 'popular' }, reader: { Strip: 'reader' },
  fields: { [owedFields('series').filter((name) => !manifest.gives.includes(name)).join(', ')]: 'a title\'s page says none of them' },
} as unknown as NonNullable<Evidence['offered']>;

async function evidence(more: Case[] = [], m: Manifest = manifest): Promise<Evidence> {
  const dir = join(import.meta.dirname, 'fixtures/example');
  const [boot, source] = await Promise.all([bootScript(), sourceScript(dir)]);
  const all = [...cases, ...more];
  const out = await withBrowser((run) => run({ mode: 'replay', boot, source, manifest: m, recordings, exchanges: [], cases: all }));
  return { pkg: { id: 'example', dir, manifest: m, cases: all, recordings: '', pictures: '' }, out, answers, recordings, lint: [], others: [], accepted: [], today: {}, offered };
}

test('one verdict per point of the spec: what the cases prove passes, what nothing proves is untested', async () => {
  const e = await evidence();
  const all = verdicts(e);
  const is = (id: string) => all[id]!.is;
  for (const id of ['S1.1', 'S1.4', 'S1.12', 'S1.13', 'S1.14', 'S2.1', 'S2.2', 'S2.11', 'S3.2', 'S3.12', 'S3.13', 'S3.14', 'S4.4', 'S8.2', 'S8.4']) assert.equal(is(id), 'pass', `${id}: ${all[id]!.why}`);
  assert.equal(is('S3.1'), 'untested', 'parts move on and the last is null, but no case is offered as its proof');
  assert.deepEqual([is('S3.7'), all['S3.7']!.why], ['untested', 'no case is offered as its proof (`proves`)'], 'the tester\'s own half of it holds');
  assert.match(all['S1.8']!.why!, /in `gives` and filled by no case: cover/);
  assert.deepEqual([is('S3.9'), is('S6.1'), is('S3.15'), is('S1.10')], ['untested', 'untested', 'untested', 'untested'], 'S1.10 also needs a run against the site');
  assert.deepEqual([is('S9.1'), is('S10.1'), all['S9.1']!.why], ['n/a', 'n/a', 'no one has galleries from it yet']);
  assert.equal(Object.keys(all).length, 81, 'every point a source owes has a verdict');
  assert.deepEqual(waiting(e, all), []);
});

test('a case that asks for a recorded picture not on this computer proves nothing, and its points say why', async () => {
  const e = await evidence();
  const request = { method: 'GET' as const, url: 'https://a.cdn.example.net/a1/cover.png', headers: {} };
  e.recordings = [...e.recordings, { request, answer: { status: 200, url: request.url, headers: {}, picture: { type: 'image/png', size: 900, sha256: '0'.repeat(64) } }, at: '2026-03-04T05:06:07.000Z', name: nameOf(request), bytes: '', missing: true }];
  e.pkg.cases = [...e.pkg.cases, { name: 'cover-a1', call: 'cover', args: ['a1'], asks: [nameOf(request)], gives: 'x', proves: ['S2.6'] }];
  const all = verdicts(e);
  for (const id of ['S2.6', 'S6.1']) assert.deepEqual([all[id]!.is, all[id]!.why], ['untested', 'the recorded picture isn\'t on this computer: cover-a1 asks for it, and runs once recorded again'], id);
});

test('S9 a site people already have galleries from is known by its key or its home, and held to both', async () => {
  const page = { of: 'item' as const, ref: 'a1', n: 1, ext: 'png', key: 'example.org://a1/1.png' };
  const e = await evidence();
  e.today = { 'example.org': { home: 'example.org', page } };
  const underAnotherId = verdicts(e);
  assert.deepEqual([underAnotherId['S9.1']!.is, underAnotherId['S9.1']!.why], ['fail', 'people\'s galleries from example.org carry the key "example.org", and this package\'s id is "example"']);
  assert.match(underAnotherId['S9.4']!.why!, /stored today as example\.org:\/\/a1\/1\.png, and this package would look for example:\/\/a1\/1\.png/);

  e.pkg.manifest = { ...manifest, id: 'example.org' };
  const asItself = verdicts(e);
  assert.deepEqual([asItself['S9.1']!.is, asItself['S9.4']!.is], ['pass', 'pass'], asItself['S9.4']!.why);
  e.today = { 'example.org': { home: 'example.org' } };
  assert.deepEqual([verdicts(e)['S9.4']!.is, verdicts(e)['S9.4']!.why], ['untested', '`today.json` has no stored page\'s key for it yet']);
});

test('S8.2 a request is held to the first bucket its method and path fit, a published number a minute with a fifth to spare', async () => {
  const e = await evidence();
  const basis = { from: 'published', url: 'https://example.org/limits' } as const;
  e.pkg.manifest = { ...manifest, pace: { interval: 0, basis }, buckets: [
    { match: 'api.example.org/list/', method: 'POST', path: '/list/{kind}/download', perMinute: 2, basis },
    { match: 'api.example.org/list/', perMinute: 20, basis },
  ] };
  const run = e.out.ran.find((r) => r.name === 'list-1')!;
  const asked = (method: 'GET' | 'POST', path: string, at: number) => ({ ...run.asked[0]!, method, url: `https://api.example.org${path}`, at });
  run.asked = [asked('GET', '/list/popular', 0), asked('POST', '/list/popular/download', 1000), asked('GET', '/list/popular', 3750)];
  assert.equal(verdicts(e)['S8.2']!.is, 'pass', verdicts(e)['S8.2']!.why);
  run.asked = [asked('POST', '/list/popular/download', 0), asked('POST', '/list/popular/download', 3000)];
  assert.equal(verdicts(e)['S8.2']!.why, 'list-1: two requests to POST api.example.org/list/ (/list/{kind}/download) 3000 ms apart, where its bucket says 37500');
  // (A number a minute that isn't the site's own is kept as it is.)
  e.pkg.manifest.buckets = [{ match: 'api.example.org/list/', perMinute: 20, basis: { from: 'reference', url: 'https://example.org/client' } }];
  run.asked = [asked('GET', '/list/popular', 0), asked('GET', '/list/popular', 3000)];
  assert.equal(verdicts(e)['S8.2']!.is, 'pass', verdicts(e)['S8.2']!.why);
});

test('S2.11 derive never fails: no case expects it to, whatever a kept record lacks', async () => {
  const e = await evidence();
  assert.equal(verdicts(e)['S2.11']!.is, 'pass');
  e.pkg.cases = [...e.pkg.cases, { name: 'derive-old', call: 'derive', args: [{ id: 'a1' }], asks: [], throws: 'changed' }];
  assert.equal(verdicts(e)['S2.11']!.why, 'derive-old expects derive to fail as "changed": derive answers what a kept record holds, or null, and never fails');
});

test('S2.11 an item\'s chapters are galleries of their own, not derived; S1.12 a kept ref the site has since changed stays', async () => {
  const e = await evidence([{ name: 'item-kept', call: 'item', args: ['old~1', { titleKey: 'old' }], asks: [], gives: 'x' }]);
  const run = e.out.ran.find((r) => r.name === 'item')!, value = run.value as Record<string, Json>;
  value.chapters = [{ ref: 'a1~1', number: 1 }];
  assert.equal(verdicts(e)['S2.11']!.is, 'pass', verdicts(e)['S2.11']!.why);
  const kept = e.out.ran.find((r) => r.name === 'item-kept')!;
  delete kept.error;
  Object.assign(kept, { value: { ref: 'old', title: 'First' }, asked: run.asked });
  assert.equal(verdicts(e)['S1.12']!.is, 'pass', verdicts(e)['S1.12']!.why);
  Object.assign(kept, { value: { ref: 'other', title: 'First' } });
  assert.equal(verdicts(e)['S1.12']!.why, 'item-kept answers the ref other, which no case asks by');
});

test('S8.2 a redirect\'s steps are one request, timed by its first', async () => {
  const e = await evidence();
  const run = e.out.ran.find((r) => r.name === 'item')!;
  const moved = recorded('https://api.example.org/title/old', {});
  moved.answer = { ...moved.answer, status: 302, headers: { location: '/title/a1' } };
  e.recordings = [...e.recordings, moved];
  const a1 = run.asked[0]!;
  run.asked = [{ ...a1, url: moved.request.url, recording: moved.name, at: 0 }, { ...a1, at: 0 }];
  assert.equal(verdicts(e)['S8.2']!.is, 'pass', 'the site led there, and the step is followed at once');
  run.asked = [{ ...a1, at: 0 }, { ...a1, at: 0 }];
  assert.equal(verdicts(e)['S8.2']!.why, 'item: two requests 0 ms apart, where the pace says 1000', 'two of the source\'s own are held to the pace');
});

test('S9.4 a key that names what the gallery keeps is made with the value today.json gives for it', async () => {
  const e = await evidence();
  e.pkg.manifest = { ...manifest, id: 'example.org', continuity: { pageKey: 'https://img.example.org/g/{extra.media_id}/{n}.{ext}' } };
  const page = { of: 'item' as const, ref: 'a1', n: 1, ext: 'png', key: 'https://img.example.org/g/987/1.png' };
  const s94 = () => verdicts(e)['S9.4']!;
  e.today = { 'example.org': { home: 'example.org', page } };
  assert.deepEqual([s94().is, s94().why], ['untested', 'the key names what the gallery keeps (extra.media_id), and `today.json`\'s stored page gives no such value yet']);
  e.today = { 'example.org': { home: 'example.org', page: { ...page, extra: { media_id: '987' } } } };
  assert.equal(s94().is, 'pass', s94().why);
  e.today = { 'example.org': { home: 'example.org', page: { ...page, extra: { media_id: '986' } } } };
  assert.match(s94().why!, /stored today as https:\/\/img\.example\.org\/g\/987\/1\.png, and this package would look for https:\/\/img\.example\.org\/g\/986\/1\.png/);
});

test('S9.2 every chapter ref an answer gives is of the form today\'s chapters are kept under', async () => {
  const e = await evidence();
  e.today = { example: { home: 'example.org' } };
  e.pkg.cases = e.pkg.cases.map((c) => (c.name === 'item' ? { ...c, proves: ['S9.2'] } : c));
  const s92 = () => verdicts(e)['S9.2']!;
  assert.deepEqual([s92().is, s92().why], ['untested', 'no case answers a chapter yet']);
  const value = { items: [{ ref: 's1~a7', number: 1 }, { ref: 's1~12', number: 2 }], next: null };
  const outcome = { value, asked: [], exchanged: [], told: [] };
  e.pkg.cases = [...e.pkg.cases, { name: 'chapters-s1', call: 'chapters', args: ['s1', null], asks: [], gives: 'x' }];
  e.answers.set('chapters-s1', value);
  e.out.ran = [...e.out.ran, { name: 'chapters-s1', ...outcome, again: outcome, findings: [], refs: [], traffic: [] }];
  assert.deepEqual([s92().is, s92().why], ['untested', '`today.json` has no form of a stored chapter\'s ref for it yet'], 'the case alone proves no chapter ref');
  e.today.example!.chapter = '[a-z0-9]+~[a-z0-9]*[a-z][a-z0-9]*';
  assert.deepEqual([s92().is, s92().why], ['fail', 'the chapter ref "s1~12" isn\'t of the form today\'s chapters are kept under ([a-z0-9]+~[a-z0-9]*[a-z][a-z0-9]*)'], 'a ref is held to the form whole');
  e.today.example!.chapter = '[a-z0-9]+~[a-z0-9]+';
  assert.equal(s92().is, 'pass', s92().why);
});

test('S9.3 a match moved answers is held to its series\' chapter list, as the cases recorded it, and `null` is for today\'s refs alone', async () => {
  const e = await evidence();
  e.today = { example: { home: 'example.org' } };
  const ran = (name: string, value: Json): Ran => {
    const outcome = { value, asked: [], exchanged: [], told: [] };
    return { name, ...outcome, again: outcome, findings: [], refs: [], traffic: [] };
  };
  const add = (name: string, call: string, args: Json[], value: Json, proves?: string[]) => {
    e.pkg.cases = [...e.pkg.cases, { name, call, args, asks: [], gives: 'x', ...(proves ? { proves } : {}) }];
    e.answers.set(name, value);
    e.out.ran = [...e.out.ran, ran(name, value)];
  };
  add('moved-old', 'moved', ['4567', { titleHid: 's1' }], { series: 's1', match: { number: 2, language: 'en' } }, ['S9.3']);
  const s93 = () => verdicts(e)['S9.3']!;
  assert.deepEqual([s93().is, s93().why], ['fail', 'moved-old answers a match in "s1", and no case lists that series\' chapters']);
  add('chapters-s1', 'chapters', ['s1', null], { items: [{ ref: 's1~a', number: 1, language: 'en' }, { ref: 's1~b', number: 2, language: 'en' }], next: null });
  assert.equal(s93().is, 'pass', s93().why);
  add('moved-own', 'moved', ['s1~b', { titleHid: 's1' }], null, ['S9.3']);
  assert.equal(s93().is, 'pass', `a ref an answer gives is today's, and stays: ${s93().why}`);
  add('moved-lost', 'moved', ['4569', { titleHid: 's1' }], null);
  assert.deepEqual([s93().is, s93().why], ['fail', 'moved-lost answers `null` for "4569", a ref no case\'s answer gives'], 'an older form always moves');
  e.pkg.cases = e.pkg.cases.filter((c) => c.name !== 'moved-lost');
  add('moved-none', 'moved', ['4568', { titleHid: 's1' }], { series: 's1', match: { number: 2, language: 'fr' } });
  assert.deepEqual([s93().is, s93().why], ['fail', 'moved-none\'s match finds no chapter in "s1" as its cases recorded it']);
});

test('S1.17 a source names its icon', async () => {
  const e = await evidence();
  assert.match(verdicts(e)['S1.17']!.why!, /names no `icon`/);
  e.pkg.manifest = { ...manifest, icon: 'data:image/svg+xml;base64,PHN2Zy8+' };
  assert.equal(verdicts(e)['S1.17']!.is, 'pass', 'one drawn for the package');
  e.pkg.manifest = { ...manifest, icon: 'https://example.org/icon.png' };
  assert.match(verdicts(e)['S1.17']!.why!, /hasn't been asked for as the app asks/);
  const live = { at: '2026-01-01T00:00:00Z', sourceHash: '', points: {}, hosts: [], requests: 1 };
  e.live = { ...live, icon: 'its icon answers 302' };
  assert.deepEqual([verdicts(e)['S1.17']!.is, verdicts(e)['S1.17']!.why], ['fail', 'its icon answers 302: give an address that answers it, or a small mark drawn for the package']);
  e.live = { ...live, icon: 'same' };
  assert.equal(verdicts(e)['S1.17']!.is, 'pass');
});

test('S1.9 evidence is what a reader can open: no working note, no file that isn\'t here', async () => {
  const e = await evidence();
  const s19 = (evidence: string) => { e.pkg.manifest = { ...manifest, na: { 'S6.2': { reason: 'plain', evidence } } }; const said = verdicts(e)['S1.9']!; return said.why ?? said.is; };
  assert.match(s19('.work/sheet.md ("none")'), /S6\.2's evidence is \.work\/sheet\.md, which isn't in this repository/);
  assert.match(s19('tools/no-such.ts'), /tools\/no-such\.ts/);
  for (const fine of ['https://example.org/tools/none.md (plain)', 'spec/package.md says so.', 'signed in/out, and every case']) assert.equal(s19(fine), 'pass', fine);
});

test('S3.6 what an item says of its tags, people and counts a card says too; a point the package itself shows can\'t be marked not applicable', async () => {
  const e = await evidence();
  e.answers = new Map(e.answers);
  const ran = (name: string) => e.out.ran.find((r) => r.name === name)!;
  const card = (ran('list-1').value as { items: Record<string, Json>[] }).items[0]!, item = ran('item').value as Record<string, Json>;
  e.pkg.cases = cases.map((c) => (c.name === 'list-1' ? { ...c, proves: ['S3.6'] } : c));
  const now = () => { for (const name of ['list-1', 'item']) ran(name).again.value = ran(name).value!; e.answers.set('list-1', ran('list-1').value!); e.answers.set('item', ran('item').value!); return verdicts(e)['S3.6']!; };
  assert.equal(now().is, 'pass', 'an item with none of them asks nothing of its cards');
  Object.assign(item, { tags: [{ kind: 'genre', name: 'Drama' }], counts: { chapters: 3 }, stats: { score: 4 } });
  assert.deepEqual([now().is, now().why], ['fail', 'an item says tags, counts.chapters, and no card does: a card gives them in the list\'s own answer (`details: inline`), or by `detailsOf` (`apart`, `each`)']);
  card.counts = { chapters: 3 };
  assert.match(now().why!, /^an item says tags, and no card/);
  e.pkg.manifest = { ...manifest, na: { 'S3.6': { reason: 'made up', evidence: 'none' } } };
  assert.match(now().why!, /^an item says tags/, 'marked not applicable all the same');
  card.tags = [{ kind: 'genre', name: 'Drama' }];
  assert.deepEqual([now().is, now().why], ['fail', 'it is marked not applicable, and the manifest declares `details` or a card carries them']);
  e.pkg.manifest = manifest;
  Object.assign(item, { tags: [{ kind: 'genre', name: 'Drama' }, { kind: 'warning', name: 'Gore' }] });
  assert.match(now().why!, /the card of "a1" lacks 1 of its tags \(warning:Gore\)/, 'a card with some of them');
  Object.assign(item, { tags: card.tags });
  e.pkg.manifest = { ...manifest, search: {}, na: { 'S3.3': { reason: 'made up', evidence: 'none' } } };
  assert.deepEqual([now(), verdicts(e)['S3.3']!.why], [{ is: 'pass' }, 'it is marked not applicable, and the manifest declares `search`']);
});

test('S3.4 a window of time over a list is a list of its own, not a filter', async () => {
  const e = await evidence();
  const filter = (options: string[]) => ({ id: 'period', name: 'Popular in', kind: 'one' as const, on: ['popular'], options });
  e.pkg.manifest = { ...manifest, filters: [filter(['today', 'week', 'year'])] };
  assert.equal(verdicts(e)['S3.4']!.why, 'the filter "period" is a window of time (today, week, year): each is a list of its own, and an order of the search where that takes it');
  e.pkg.manifest = { ...manifest, filters: [filter(['mon', 'tue', 'sun'])] };
  assert.doesNotMatch(verdicts(e)['S3.4']!.why ?? '', /window/, 'a weekday is none');
});

test('S3.6 what a part\'s cards cost says which word the manifest gives them', async () => {
  const e = await evidence();
  const list = e.out.ran.find((r) => r.name === 'list-1')!, cards = (list.value as { items: Json[] }).items.slice(0, 2);
  assert.equal(cards.length, 2);
  const ran = { ...list, name: 'details', value: cards, asked: [] as typeof list.asked, again: { ...list.again, value: cards, asked: [] as typeof list.asked } };
  e.out.ran.push(ran);
  e.answers = new Map([...e.answers, ['details', cards]]);
  const details = { name: 'details', call: 'detailsOf' as const, args: [cards], asks: [] as string[], proves: ['S3.6'], gives: 'details.answer.json' };
  const now = (word: 'apart' | 'each', asked: number, given = [...cases, details]) => {
    e.pkg.manifest = { ...manifest, details: word }; e.pkg.cases = given as typeof cases;
    details.asks = Array.from({ length: asked }, (_, i) => `asked-${i}`);
    return verdicts(e)['S3.6']!.why ?? '';
  };
  assert.match(now('apart', 2), /took 2 requests for 2 cards, so `details` is `each`/);
  assert.match(now('each', 1), /fewer requests than it has cards, so `details` is `apart`/);
  assert.doesNotMatch(now('apart', 1), /so `details` is/);
  assert.doesNotMatch(now('each', 2), /so `details` is/);
  assert.match(now('each', 2, cases), /no case asks `detailsOf` of two cards or more/);
});

test('S2.5 chapters run from the first to the last in each language, its volumes too; releases of a number and a new season may step back', async () => {
  const chapters = (numbers: number[], more: Partial<Chapter> = {}) => numbers.map((number) => ({ ref: `a1-${more.language ?? ''}${more.kind ?? ''}${number}-${Math.random()}`, number, ...more }));
  const verdict = async (items: Json[]) => {
    const e = await evidence();
    const one = e.out.ran.find((r) => r.name === 'list-1')!, value = { items, next: null } as unknown as Json;
    e.answers = new Map(e.answers).set('chapters', value);
    e.pkg.cases = [...e.pkg.cases, { name: 'chapters', call: 'chapters', args: ['a1', null], asks: [], gives: 'x', proves: ['S2.5'] }];
    e.out.ran = [...e.out.ran, { ...one, name: 'chapters', value, again: { ...one.again, value }, asked: [], refs: [], findings: [], exchanged: [], told: [] }];
    return verdicts(e)['S2.5']!;
  };
  assert.match((await verdict(chapters([3, 2, 1]) as Json[])).why!, /^chapters lists the last chapter first/);
  assert.match((await verdict([...chapters([1, 2, 3]), ...chapters([2, 1], { kind: 'volume' })] as Json[])).why!, /last chapter first/);
  assert.equal((await verdict([...chapters([1, 2, 3], { language: 'en' }), ...chapters([1, 2], { language: 'fr' }), ...chapters([1, 2], { kind: 'volume' })] as Json[])).is, 'pass');
  assert.equal((await verdict(chapters([1, 1.5, 2, 3, 1, 2, 3]) as Json[])).is, 'pass', 'a season that counts again');
});

test('S2.5 a series with no chapter in the languages chosen lists those it has: a source of chosen languages proves it by a case', async () => {
  const languages = { id: 'languages', name: 'Languages', kind: 'many' as const, options: ['en', 'fr'], default: [] as string[] };
  const e = await evidence([], { ...manifest, settings: [languages] });
  e.answers = new Map(e.answers);
  const list = (name: string, value: Json, chosen?: string[]) => {
    e.pkg.cases = [...e.pkg.cases, { name, call: 'chapters', args: ['a1', null], asks: [], gives: 'x', proves: ['S2.5'], ...(chosen ? { settings: { languages: chosen } } : {}) }];
    e.answers.set(name, value);
    const one = e.out.ran.find((r) => r.name === 'list-1')!;
    e.out.ran = [...e.out.ran, { ...one, name, value, again: { ...one.again, value }, asked: [], refs: [], findings: [], exchanged: [], told: [] }];
    return verdicts(e)['S2.5']!;
  };
  const one: Json = { items: [{ ref: 'a1-1', number: 1, language: 'en' }], next: null };
  assert.match(list('chapters', one).why!, /doesn't say the `languages` the series has/);
  assert.match(verdicts({ ...e, pkg: { ...e.pkg, manifest: { ...e.pkg.manifest, settings: [{ ...languages, default: ['en'] }] } } })['S2.5']!.why!, /has a default/);
  for (const r of e.out.ran.filter((r) => e.pkg.cases.some((c) => c.name === r.name && c.call === 'item'))) { r.value = { ...(r.value as object), languages: ['en', 'fr'] } as unknown as Json; e.answers.set(r.name, r.value); }
  assert.match(list('one', one).why!, /with no chapter in fr, which the series says it has/);
  e.offered = { ...offered, languages: { left: 'its French chapters are the publisher\'s, at addresses of its own', titles: ['a1'] } };
  assert.match(list('other', { items: [{ ref: 'a1-9', number: 1, language: 'de' }], next: null }).why!, /"de" is no option of `languages`/);
  e.pkg.cases = e.pkg.cases.filter((c) => c.name !== 'other');
  assert.match(list('chapters', one).why!, /^no case chooses `languages` a series has no chapter in/);
  assert.match(list('chosen', { items: [{ ref: 'a1-2', number: 1, language: 'fr' }], next: null }, ['fr']).why!, /^no case chooses `languages` a series has no chapter in/);
  assert.equal(list('other', { items: [{ ref: 'a1-1', number: 1, language: 'en' }], next: null }, ['fr']).is, 'pass');
  assert.match(list('none', { items: [], next: null }, ['fr']).why!, /^none lists nothing in the languages chosen \(fr\)/);
});

test('a source that keeps something between calls, a case that proves a point, and a point marked not applicable', async () => {
  const kept: Case = { name: 'counts', call: 'item', args: ['counts'], asks: [], gives: 'x' };
  const proving = cases.map((c) => (c.name === 'list-2' ? { ...c, proves: ['S3.1'] } : c));
  const e = await evidence([kept], { ...manifest, na: { 'S3.3': { reason: 'the site has no search', evidence: 'https://example.org/' }, 'S3.9': { reason: 'made up', evidence: 'none' } } });
  e.pkg.cases = [...proving, kept];
  e.answers.set('counts', { ref: 'counts', title: 'call 1' });
  const all = verdicts(e);
  assert.deepEqual([all['S1.4']!.is, all['S1.4']!.why], ['fail', 'counts answers otherwise in a used frame']);
  assert.equal(all['S3.1']!.is, 'pass');
  assert.deepEqual(all['S3.3'], { is: 'n/a', why: 'the site has no search', evidence: 'https://example.org/' });
  assert.deepEqual(waiting(e, all), ['S3.9 is required and marked not applicable: made up'], 'a required point marked not applicable waits for the owner');
  e.accepted = ['S3.9'];
  assert.deepEqual(waiting(e, all), []);
  e.pkg.manifest = { ...e.pkg.manifest, lists: [...e.pkg.manifest.lists, 'never-asked'] };
  assert.deepEqual(waiting(e, all), ['the list "never-asked" is declared and no case asks it'], 'a declaration no case proves waits for the owner');
  e.accepted = ['S3.9', 'list:never-asked'];
  assert.deepEqual(waiting(e, all), []);
});

test('a search by a person in a role, or by a language, declared and asked by no case waits for the owner', async () => {
  const e = await evidence();
  const all = verdicts(e);
  e.pkg.manifest = { ...manifest, search: { people: ['art', 'story'], languages: ['en'] } };
  e.pkg.cases = [...e.pkg.cases, { name: 'by-artist', call: 'search', args: ['', null, { people: [{ name: 'someone', role: 'art' }] }], asks: [] }];
  assert.deepEqual(waiting(e, all), ['a search by a person in the role "story" is declared and no case asks it', 'a search by a language is declared and no case asks it']);
  e.accepted = ['person:story', 'language'];
  assert.deepEqual(waiting(e, all), []);
});

test('a case that runs signed in and was never recorded waits for the owner: the points it proves are untested, and say so', async () => {
  const e = await evidence();
  const waits: Case = { name: 'account', call: 'account', args: [], asks: [], proves: ['S7.2'], signedIn: true };
  e.pkg.cases = [...e.pkg.cases, waits];
  e.pkg.manifest = { ...manifest, settings: [{ id: 'key', name: 'API key', kind: 'secret' }], auth: { kind: 'key', unlocks: ['archive'], key: { setting: 'key', header: 'authorization', on: ['api.example.org'] } } };
  assert.deepEqual(verdicts(e)['S7.2'], { is: 'untested', why: 'waits for the owner\'s key: account runs signed in, and is recorded once they have' });
  e.pkg.manifest = { ...e.pkg.manifest, auth: { kind: 'window', unlocks: ['adult'], page: 'https://example.org/login', cookies: ['example.org'] } };
  assert.match(verdicts(e)['S7.2']!.why!, /^waits for the owner to sign in: account/);
  const opened = (cs: Case[]) => waiting({ ...e, pkg: { ...e.pkg, cases: cs } }, verdicts({ ...e, pkg: { ...e.pkg, cases: cs } })).filter((line) => /unlock/.test(line));
  assert.match(opened(e.pkg.cases).join(), /said to unlock "adult", and no case that runs signed in shows it/);
  e.pkg.cases = [...e.pkg.cases.filter((c) => c !== waits), { ...waits, asks: [], throws: 'sign-in' }];
  assert.equal(verdicts(e)['S7.2']!.why, 'no case is offered as its proof (`proves`)', 'once recorded it runs as any case (here it never ran)');
});

test('where a site shows nothing without a sign-in, a case that asks it signed out is named, but the one that proves a sign-in is needed', () => {
  const one = (name: string, more: Partial<Case> = {}): Case => ({ name, call: 'search', args: ['x'], asks: ['r'], ...more });
  const cases = [one('in', { signedIn: true }), one('out', { throws: 'sign-in', proves: ['S3.4'] }), one('asked-out', { throws: 'sign-in', proves: ['S7.4'] }), one('kept', { call: 'derive', asks: [] })];
  const auth = { kind: 'cookies', page: 'https://example.org/login', cookies: ['example.org'], asks: ['id'] };
  assert.deepEqual(signedOutCases({ ...manifest, auth: { ...auth, unlocks: ['all'] } } as Manifest, cases), ['out']);
  assert.deepEqual(signedOutCases({ ...manifest, auth: { ...auth, unlocks: ['original'] } } as Manifest, cases), []);
});

test('a case that needs a host whose site pages pass the site\'s check, never recorded, waits for that host: the points it proves are untested, and say so', async () => {
  const e = await evidence();
  const waits: Case = { name: 'item-behind', call: 'item', args: ['a1'], asks: [], proves: ['S7.2'], needs: ['check'] };
  e.pkg.cases = [...e.pkg.cases, waits];
  assert.deepEqual(verdicts(e)['S7.2'], { is: 'untested', why: 'waits for a host whose site pages pass the site\'s check (Shiori Desktop\'s don\'t): item-behind is recorded in its runner' });
  e.pkg.cases = [...e.pkg.cases.filter((c) => c !== waits), { ...waits, throws: 'check' }];
  assert.equal(verdicts(e)['S7.2']!.why, 'no case is offered as its proof (`proves`)', 'once recorded it runs as any case (here it never ran)');
});

test('S10.1 S10.2 a site of a family: its family\'s cases recorded for it as the family asks them, and a site.ts only for some calls', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'sources-site-'));
  try {
    const e = await evidence();
    const site = (more: Partial<Evidence['pkg']>): Evidence => ({ ...e, pkg: { ...e.pkg, dir, family: 'kin', familyCases: [{ name: 'item', call: 'item', args: ['a1'], asks: [] }], unrecorded: [], ...more } });
    const of = (more: Partial<Evidence['pkg']> = {}) => { const all = verdicts(site(more)); return [all['S10.1'], all['S10.2']]; };
    assert.deepEqual(of(), [{ is: 'pass' }, { is: 'pass' }], 'no site.ts, and the family\'s case passes as the site recorded it');
    assert.match(of({ familyCases: [{ name: 'item', call: 'item', args: ['b2'], asks: [] }] })[1]!.why!, /^item: the site's record asks otherwise than its family's case/);
    const unrecorded = { familyCases: [...site({}).pkg.familyCases!, { name: 'list-3', call: 'list', args: ['popular', 3], asks: [] }], unrecorded: ['list-3'] };
    assert.deepEqual(of(unrecorded)[1], { is: 'untested', why: 'list-3 is a case of its family not yet recorded for this site (npm run sources -- record example list-3)' });
    assert.deepEqual(of({ familyCases: [] })[1], { is: 'untested', why: 'its family has no cases yet (families/kin/cases/)' });

    writeFileSync(join(dir, 'site.ts'), "import { defineSite } from '../../lib/index.ts';\nexport default defineSite((h, site, family) => ({ item: family.item }));\n");
    assert.deepEqual(of()[0], { is: 'pass' }, 'it replaces one call');
    assert.deepEqual(reportOf({ pkg: site({}).pkg, all: {}, liveIsCurrent: false } as never, '1').replaces, ['item'], 'the report counts it');
    writeFileSync(join(dir, 'site.ts'), `export default defineSite(() => ({ ${e.out.calls.map((call) => `${call}: () => null`).join(', ')} }));\n`);
    assert.match(of()[0]!.why!, /replaces every call the source has/);
    writeFileSync(join(dir, 'site.ts'), 'export default defineSite((h, site, family) => ({ ...family }));\n');
    assert.equal(of()[0]!.is, 'untested', 'a spread can\'t be read as the calls it replaces');
    writeFileSync(join(dir, 'source.ts'), 'export default null;\n');
    assert.match(of()[0]!.why!, /has a source\.ts of its own/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('a family\'s cases are each site\'s with its values put in: {home} and {site.<name>}, a lone hole taking the value as it is', () => {
  const m = { home: 'https://example.org/', site: { path: '/list', page: 2 } };
  assert.deepEqual(siteValues(['{home}/g/1', '{site.path}?p={site.page}', '{site.page}', { at: '{home}' }, 3, '{site.none}'], m), ['https://example.org/g/1', '/list?p=2', 2, { at: 'https://example.org' }, 3, '{site.none}']);
});

test('S3.15 every case that asks the site needs a verdict against it of its own, given since it was recorded', async () => {
  const e = await evidence();
  // The recordings are of 2026-03-04T05:06:07Z; `gone` asks nothing, so no run is owed for it.
  const record = (cases: Record<string, string>, more: Partial<LiveRecord> = {}): LiveRecord => ({ at: '2026-03-05T00:00:00.000Z', sourceHash: 'x', points: { 'S3.15': 'pass' }, hosts: [], requests: 1, cases, ...more });
  const s315 = (live: LiveRecord) => { e.live = live; return [verdicts(e)['S3.15'], owedLive(e)] as const; };
  const all = { 'list-1': 'same', 'list-2': 'same', item: 'same' };
  assert.deepEqual(s315(record(all)), [{ is: 'pass' }, []]);
  assert.deepEqual(s315(record({ ...all, gone: 'same' })), [{ is: 'pass' }, []]);

  // Not asked in the run: one added after it, or one that runs signed in left out while the owner wasn't.
  assert.deepEqual(s315(record({ 'list-1': 'same', 'list-2': 'same' })), [{ is: 'untested', why: 'item asks the site and has no verdict against it since recorded' }, ['item']]);
  // Recorded again after its verdict: by the time each verdict was given, or, in a record made before that was kept, its `at`.
  assert.deepEqual(s315(record(all, { asked: { 'list-1': '2026-03-05T00:00:00.000Z', 'list-2': '2026-03-05T00:00:00.000Z', item: '2026-03-01T00:00:00.000Z' } }))[1], ['item']);
  assert.deepEqual(s315(record(all, { at: '2026-03-01T00:00:00.000Z' }))[1], ['list-1', 'list-2', 'item']);
  assert.equal(s315(record(all, { at: '2026-03-01T00:00:00.000Z', points: { 'S3.15': 'pass' } }))[0].is, 'untested', 'the record\'s own word for the whole run isn\'t enough');

  // A case that failed against the site fails it, unless it was recorded again since: then it is only owed.
  assert.deepEqual(s315(record({ ...all, item: 'the site\'s answer now lacks .description' }))[0], { is: 'fail', why: 'item: the site\'s answer now lacks .description' });
  assert.equal(s315(record({ ...all, item: 'failed as "check"' }, { asked: { 'list-1': '2026-03-05T00:00:00.000Z', 'list-2': '2026-03-05T00:00:00.000Z', item: '2026-03-01T00:00:00.000Z' } }))[0].is, 'untested');
  // An exchange with a site page counts as a recording does.
  e.pkg.cases = e.pkg.cases.map((c) => (c.name === 'item' ? { ...c, asks: [...c.asks, 'page-reader-x'] } : c));
  e.exchanges = [{ name: 'page-reader-x', at: '2026-03-06T00:00:00.000Z' }];
  assert.deepEqual(s315(record(all))[1], ['item']);
});

test('S3.4 every order and filter the site offers is had or left out with a reason, and a list is an order of the search too', async () => {
  const m: Manifest = { ...manifest, lists: ['popular', 'latest'], search: { sorts: ['popular'], tags: ['genre'] }, filters: [{ id: 'status', name: 'Status', kind: 'one', options: ['ongoing'] }] } as unknown as Manifest;
  const e = await evidence([], m);
  const says = (offered: Evidence['offered']) => { const v = verdicts({ ...e, offered })['S3.4']!; return `${v.is}: ${v.why}`; };
  const seen = ['https://example.org/search'], one = { count: 1, at: seen[0]! }, whole = { seen, single: { status: 'one a request' }, choices: { status: one, type: one }, orders: { 'Most viewed': 'popular' }, filters: { Status: 'status', Genres: 'tags' }, lists: { latest: 'its search has no such order' }, words: { '-word': { left: 'made up' } } };
  assert.match(says(undefined), /fail: there is no options\.json/);
  assert.match(says({ ...whole, orders: { ...whole.orders, Oldest: 'oldest' } }), /order "Oldest" is "oldest", which the manifest doesn't have/);
  assert.match(says({ ...whole, orders: { ...whole.orders, Oldest: { left: ' ' } } }), /"Oldest" is left out with no reason/);
  assert.match(says({ ...whole, filters: { Genres: 'tags' } }), /the manifest's "status" is none of the site's filters/);
  assert.match(says({ seen, single: whole.single, orders: whole.orders, filters: whole.filters }), /the list "latest" isn't an order of the search/);
  assert.match(says({ ...whole, seen: [] }), /names no page of the site/);
  assert.match(says({ ...whole, orders: { ...whole.orders, Random: { left: 'it has no parts' } } }), /^untested/, 'what holds still waits for its cases');
  assert.match(says({ ...whole, words: undefined } as Evidence['offered']), /^fail: options\.json has no `words`/);
  // In the library's order, whatever the site's is; one the order doesn't name comes after those it does.
  const filters = { Status: 'status', Genres: 'tags', Colour: 'colour', Type: 'type' };
  const having = (...ids: string[]) => { e.pkg.manifest = { ...m, filters: ids.map((id) => ({ id, name: id, kind: 'one', options: ['a'] })), layout: ids.map((id) => [id]) } as unknown as Manifest; return says({ ...whole, filters, single: { status: 'one a request', type: 'one a request' } }); };
  assert.match(having('type', 'status', 'colour'), /^untested/);
  assert.match(having('status', 'type', 'colour'), /aren't in the library's order .*: the one of "status" stands where that of "type" belongs\. In order: type, status, colour$/);
  assert.match(having('colour', 'type', 'status'), /the one of "colour" stands where that of "type" belongs/);
});

test('S3.4, S3.5 what a search answers is what it was asked for, wherever a card says so', () => {
  const m = { ...manifest, search: { sorts: ['popular'] }, filters: [
    { id: 'type', name: 'Type', kind: 'many', options: [{ id: 'mh', name: 'Manhwa' }] }, { id: 'exclude', name: 'Leave out', kind: 'words' },
    { id: 'tags', name: 'Tags', kind: 'tags', exclude: true, match: ['all', 'any'], matchOut: ['any', 'all'], groups: [{ id: 'genre', name: 'Genres', options: [{ id: '7', name: 'Slice of Life' }, 'gore', 'none'] }, { id: 'theme', name: 'Themes', options: ['school'] }] },
    { id: 'status', name: 'Status', kind: 'one', options: [{ id: 'end', name: 'Completed' }] },
    { id: 'year', name: 'Year', kind: 'number', of: 'year' }, { id: 'pages', name: 'Pages', kind: 'range', of: 'number' }] } as unknown as Manifest;
  const title = (more: object) => ({ ref: 'a', title: 'A', tags: [{ kind: 'genre', name: 'slice of life' }], category: 'manhwa', status: 'completed', years: { start: 2023 }, ...more }) as unknown as Item;
  const every = { type: ['mh'], tags: { in: ['7'], out: ['gore'] }, status: 'end', year: 2023, pages: { from: 50 } }, tags = (value: object) => ({ filters: { tags: value } }) as never;
  assert.equal(misfit([title({})], { filters: every }, m), null, 'by an option\'s name as by its id; what a card doesn\'t say is no fault');
  assert.match(misfit([title({}), title({ years: { start: 2020 } })], { filters: every }, m)!, /asks for year 2023, and 1 of the 2 titles that say aren't so \("A"\): the site ignores it, or joins/);
  assert.match(misfit([title({ counts: { pages: 12 } })], { filters: every }, m)!, /asks for pages from 50/);
  assert.match(misfit([title({ tags: [{ kind: 'genre', name: 'gore' }] })], tags({ out: ['gore'] }), m)!, /none with any of gore/);
  // All of those chosen, across the groups, unless any is asked for; and the same of those left out.
  assert.match(misfit([title({})], tags({ in: ['7', 'school'] }), m)!, /asks for all of 7, school/);
  assert.equal(misfit([title({})], tags({ in: ['7', 'school'], match: 'any' }), m), null);
  assert.match(misfit([title({})], tags({ out: ['7', 'school'] }), m)!, /none with any of 7, school/);
  assert.equal(misfit([title({})], tags({ out: ['7', 'school'], matchOut: 'all' }), m), null);
  // "Any" is shown by a title that has one and not the other, of two groups; "all" left out, by one that has one of them.
  const school = title({ tags: [{ kind: 'theme', name: 'school' }] });
  assert.deepEqual([...untold([title({})], tags({ in: ['7', 'gore'], match: 'any' }), m).keys()], ['tags.match.any'], 'two of one group say nothing of a genre with a theme');
  assert.deepEqual([...untold([title({}), school], tags({ in: ['7', 'school'], match: 'any' }), m).keys()], []);
  assert.deepEqual([...untold([title({})], tags({ out: ['gore', 'school'], matchOut: 'all' }), m).keys()], ['tags.matchOut.all']);
  assert.deepEqual([...untold([school], tags({ out: ['gore', 'school'], matchOut: 'all' }), m).keys()], []);
  assert.match(misfit([title({ language: 'en' })], { language: 'fr' }, m)!, /language fr/);
  const tagged = (kind: string) => [title({ tags: [{ kind, name: 'big hat' }] })];
  assert.match(misfit(tagged('tag:female'), { filters: { exclude: ['gore', 'female:big hat'] } }, m)!, /exclude gore, female:big hat/);
  assert.equal(misfit(tagged('tag:male'), { filters: { exclude: ['female:big hat'] } }, m), null, 'another namespace is another tag');
  assert.match(misfit([title({ people: [{ name: 'Kim', roles: ['art'] }] })], { people: [{ name: 'Lee', role: 'art' }] }, m)!, /person Lee/);
  assert.equal(misfit([title({})], tags({ in: ['none'] }), m), null);
  assert.equal(misfit(Array.from({ length: 10 }, (_, i) => title(i ? {} : { status: 'ongoing' })), { filters: every }, m), null, 'a site\'s index runs a little behind');
  assert.deepEqual(joined(m), ['tags.genre', 'type', 'status', 'year']);
  assert.deepEqual(joined({ ...m, filters: [m.filters![0]!] }), [], 'one alone joins nothing');
});

test('S2.13 what two unlike titles say word for word is the site\'s own', () => {
  const title = (ref: string, more: object) => ({ ref, title: `Title ${ref}`, ...more }) as unknown as Item, near = (...refs: string[]) => ({ related: refs.map((ref) => ({ ref, relation: 'similar' })) });
  assert.match(sameOfAll([title('a', near('x', 'y')), title('b', near('x', 'y'))])!, /"a" and "b" have the same related titles/);
  assert.match(sameOfAll([title('a', { description: 'Read it here.' }), title('b', { description: 'Read it here.' })])!, /the same description/);
  assert.equal(sameOfAll([title('a', near('x', 'y')), title('b', near('y', 'z')), title('a', near('x', 'y'))]), null);
  assert.equal(sameOfAll([title('a', { description: 'One.', ...near('b') }), title('b', { description: 'One.' })]), null, 'a version of the same work');
});

test('S3.4 a filter is shown by a search that finds something, and those a card shows by one that asks for all of them', async () => {
  const m = { ...manifest, search: { sorts: ['popular'] }, filters: [{ id: 'status', name: 'Status', kind: 'one', options: ['ongoing'] }, { id: 'year', name: 'Year', kind: 'number', of: 'year' }], layout: [['status', 'year']] } as unknown as Manifest;
  const e = await evidence([], m);
  const says = (items: object[], filters: object) => {
    const c: Case = { name: 'asked', call: 'search', args: ['', null, { filters } as Json], asks: [], gives: 'x', proves: ['S3.4'] }, run = e.out.ran[0]!;
    const value = { items, next: null } as unknown as Json;
    const v = verdicts({ ...e, answers: new Map([...e.answers, ['asked', value]]), pkg: { ...e.pkg, cases: [...e.pkg.cases, c] }, out: { ...e.out, ran: [...e.out.ran, { ...run, name: 'asked', value, asked: [], exchanged: [], again: { ...run.again, value } }] },
      offered: { ...e.offered!, orders: { Popular: 'popular' }, filters: { Status: 'status', Year: 'year', ...(m.filters!.length > 2 ? { Pages: 'pages' } : {}) }, choices: { status: { count: 1, at: 'https://example.org/search' } }, single: { status: 'one a request', year: 'one alone' }, words: { left: 'plain words' } } })['S3.4']!;
    return `${v.is}: ${v.why}`;
  };
  const title = { ref: 'a1', title: 'First', status: 'ongoing', years: { start: 2020 } };
  assert.match(says([title], { status: 'gone' }), /^fail: asked chooses "gone" of the filter "status", which has no such option/);
  assert.match(says([], { status: 'ongoing' }), /^untested: every case that chooses the filter "status" finds nothing/);
  assert.match(says([title], { status: 'ongoing' }), /^untested: no case asks for status, year at once/);
  assert.match(says([title], { status: 'ongoing', year: 2021 }), /^fail: asked: it asks for year 2021/);
  assert.match(says([title], { status: 'ongoing', year: 2020 }), /^pass/);
  m.filters = [...m.filters!, { id: 'pages', name: 'Pages', kind: 'range', of: 'number' }]; m.layout = [['status', 'year'], ['pages']];
  assert.match(says([], { pages: { from: 20, to: 30 } }), /^fail: asked asks for a narrow range of "pages" and finds nothing/);
  assert.doesNotMatch(says([], { pages: { from: 20 } }), /narrow range/);
});

test('S3.4 the order of the filters is the one the spec\'s table has', () => {
  const table = readFileSync(join(import.meta.dirname, '../../spec/package.md'), 'utf8').split('| | In this order |')[1]!.split('\n\n')[0]!;
  const rows = table.split('\n').filter((row) => /^\| \d\. /.test(row)).map((row) => row.split('|')[2]!);
  assert.deepEqual(rows.flatMap((ids) => [...ids.matchAll(/`([^`]+)`/g)].map((m) => m[1])), Object.keys(FILTERS));
});

test('S3.4 the same question has the same id and the same kind in every source', () => {
  const of = (...all: [string, string][]) => kindsFault(all.map(([id, kind]) => ({ id, name: id, kind })) as never);
  assert.match(of(['expunged', 'toggle'], ['torrent', 'toggle'])!, /"expunged", "torrent" are each a `toggle`: boxes to tick are options of one filter/);
  assert.equal(of(['hot', 'toggle'], ['pages', 'range'], ['colour', 'one']), null, 'one box stands alone; a filter the table has no name for is of any kind');
  assert.match(of(['pages', 'text'])!, /"pages" is of the kind "text", and is "range" or "number" in every source/);
  assert.match(of(['before', 'date'])!, /"before" is an end of the range `posted`/);
  assert.match(of(['pages-most', 'number'])!, /"pages-most" is an end of the range `pages`/);
  assert.match(of(['not-genre', 'many'])!, /"not-genre" is `exclude: true` of the filter `tags`/);
  assert.match(of(['genre', 'many'])!, /"genre" is a group of the filter `tags`/);
  assert.match(of(['any', 'toggle'])!, /`match: \["all", "any"\]`/);
});

test('S3.4 a search that takes several languages lets the person choose one', () => {
  const search = { languages: ['en', 'ja'] };
  assert.match(languagesFault({ search } as never)!, /takes 2 languages .* no filter `language`/);
  assert.equal(languagesFault({ search, filters: [{ id: 'language', name: 'Language', kind: 'many' }] } as never), null);
  assert.equal(languagesFault({ search: { languages: ['en'] } } as never), null, 'with one there is nothing to choose');
});

test('S3.4 a range of numbers is shown with its ends close together', () => {
  const pages = { id: 'pages', name: 'Pages', kind: 'range', of: 'number' } as never;
  assert.deepEqual(chosenParts(pages, { from: 20, to: 30 }), ['pages.from', 'pages.to', 'pages.narrow']);
  assert.deepEqual(chosenParts(pages, { from: 20, to: 100 }), ['pages.from', 'pages.to']);
  assert.deepEqual(partsOf({ id: 'posted', name: 'Posted', kind: 'range', of: 'date' } as never), ['posted.from', 'posted.to']);
});

test('what no answer can show is listed for the author: such filters, and the signs no case has met', () => {
  const m = { filters: [{ id: 'pages' }, { id: 'lift' }], signs: [{ is: 'banned' }, { is: 'not-found' }] } as never;
  assert.deepEqual(byHand(m, ['not-found']).map((line) => line.split(':')[0]), ['S3.4  the filters lift', 'S4.7  the signs banned']);
  assert.deepEqual(byHand({ filters: [], signs: [] } as never, []), []);
});

test('S3.4 how the window is laid out is said, and nothing in it is too long to use', () => {
  const f = (id: string, kind = 'one', n = 3, more = {}) => ({ id, name: id, kind, options: Array.from({ length: n }, (_, i) => `o${i}`), ...more });
  const of = (filters: object[], layout?: string[][]) => layoutFault({ filters, layout } as never);
  assert.equal(of([f('type')]), null, 'one filter is a row');
  assert.match(of([f('type'), f('status')])!, /has no `layout`/);
  assert.equal(of([f('type'), f('status'), f('hot')], [['type', 'hot'], ['status']]), null, 'the second of a row is whichever goes with the first');
  assert.match(of([f('type'), f('category', 'many', 45)], [['type'], ['category']])!, /"category" has 45 options: .* `look: "search"`/);
  assert.equal(of([f('type'), f('category', 'many', 45, { look: 'search' })], [['type', 'category']]), null);
  const spoken = (...names: string[]) => ({ ...f('language', 'one', 8), options: [...names, 'Czech', 'Danish', 'Thai', 'Greek', 'Dutch'].map((name) => ({ id: name.toLowerCase(), name })) });
  assert.match(of([spoken('Catalan', 'Cebuano'), f('status')], [['language', 'status']])!, /starts with Catalan/);
  assert.equal(of([spoken('All', 'Japanese', 'English'), f('status')], [['language', 'status']]), null);
  assert.match(of([f('category', 'many', 10), f('type')], [['type', 'category']])!, /"category" has too many options to stand beside another/);
});

test('S3.4 each part of a filter\'s value is shown by a case: a range\'s ends, each group of tags, had and left out, each other way they combine', () => {
  const pages = { id: 'pages', kind: 'range', of: 'number' } as never;
  const tags = { id: 'tags', kind: 'tags', exclude: true, match: ['all', 'any'], matchOut: ['any'], groups: [{ id: 'genre', name: 'G', options: ['a'] }, { id: 'theme', name: 'T', options: ['b'] }] } as never;
  assert.deepEqual([partsOf(pages), partsOf(tags)], [['pages.from', 'pages.to', 'pages.narrow'], ['tags.genre', 'tags.theme', 'tags.not.genre', 'tags.not.theme', 'tags.match.any']]);
  assert.deepEqual([chosenParts(pages, { to: 3 }), chosenParts(tags, { in: ['b'], out: ['a'], match: 'any' }), chosenParts(tags, undefined)], [['pages.to'], ['tags.theme', 'tags.not.genre', 'tags.match.any'], []]);
});

test('S3.4 tags are typed only where the site has too many to tick', () => {
  const m = { ...manifest, filters: [{ id: 'exclude', name: 'Leave out tags', kind: 'words' }] } as Manifest, tags = (count: number) => ({ tags: { count, at: 'https://example.org/tags' } });
  assert.match(tagsFault({}, m)!, /has no `tags`/);
  assert.match(tagsFault(tags(77), m)!, /has 77 tags, few enough to tick/);
  assert.equal(tagsFault(tags(5400), m), null);
  assert.equal(tagsFault({}, manifest), null, 'a source that has none typed');
});

test('S3.1 a list the search has no order for is held against the site\'s own page of it', () => {
  const list = Array.from({ length: 12 }, (_, i) => `t${i}`);
  assert.equal(pageFault(list, ['other', ...list]), null, 'another list may stand beside it');
  assert.equal(pageFault(list, [list[1]!, list[0]!, ...list.slice(2, 9)]), null, 'a title may have moved since');
  assert.match(pageFault(list, ['x', 'y', 't3'])!, /^9 of its first 10 titles aren't on/);
  assert.match(pageFault(list, list.toReversed())!, /in another order/);
  assert.equal(pageFault([], list), 'the source\'s list is empty');
  const pages = [{ name: 'list' }, { name: 'week', list: 'popular-week' }];
  assert.equal(unproven([], pages, undefined), null, 'no such list, or one no page of the site shows');
  assert.match(unproven(['picks'], pages, {})!.none!, /^no page case shows the list "picks"/);
  assert.match(unproven(['popular-week'], pages, undefined)!.none!, /hasn't been held against the site's page/);
  assert.match(unproven(['popular-week'], pages, { week: 'its first titles come in another order' })!.fault!, /another order .*\(week\)/);
  assert.equal(unproven(['popular-week'], pages, { week: 'same' }), null);
});

test('S3.4 the choices a site has are counted, each an option or left out by name', () => {
  const m = { ...manifest, filters: [{ id: 'tags', name: 'Genres', kind: 'tags', groups: [{ id: 'genre', name: 'Genres', options: ['drama', 'comedy'] }] }, { id: 'status', name: 'Status', kind: 'one', options: ['any', 'ongoing'] }, { id: 'stars', name: 'Least', kind: 'one', options: ['any', 'two'] }] } as unknown as Manifest;
  const at = 'https://example.org/genres', status = { count: 1, at };
  assert.match(choicesFault({}, m)!, /doesn't say how many the site has of "genre"/);
  assert.match(choicesFault({ choices: { genre: { count: 3, at }, status } }, m)!, /the site has 3 of "genre", and the filter has 2/);
  assert.equal(choicesFault({ choices: { genre: { count: 3, at, left: { Unused: 'no title has it' } }, status } }, m), null, 'the control\'s own "any" is no choice of the site\'s, and a number has none');
  assert.match(choicesFault({ choices: { genre: { count: 3, at, left: { Unused: ' ' } }, status } }, m)!, /"Unused" of "genre" is left out with no reason/);
});

test('S3.1 a list of the front page is held against the front page itself', () => {
  const listings = { listings: { 'Front page: Popular Now': 'popular', 'Menu: New': 'new' } }, home = 'https://example.org/';
  const page = (address: string) => [{ name: 'front', list: 'popular', address }];
  assert.match(frontUnproven(listings, home, page('https://example.org/search?sort=popular'), { front: 'same' })!.none!, /no page case shows the list "popular"/);
  assert.equal(frontUnproven(listings, home, page('https://example.org'), { front: 'same' }), null);
  assert.equal(frontUnproven({ listings: { 'Front page: Popular (/popular)': 'popular' } }, home, page('https://example.org/popular'), { front: 'same' }), null, 'a row that is a part of a page of its own');
  assert.match(frontUnproven(listings, home, page(home), { front: '9 of its first 10 titles aren\'t on the site\'s page of it' })!.fault!, /^the list "popular": 9 of/);
});

test('S3.4 a filter of numbers or days is held against the titles that say them', () => {
  const m = { ...manifest, filters: [{ id: 'posted', kind: 'range', of: 'date' }, { id: 'pages', kind: 'range', of: 'number' }, { id: 'favourites', kind: 'number' }] } as unknown as Manifest;
  const items = [{ ref: 'a', title: 'A', posted: Date.parse('2025-01-12') / 1000, counts: { pages: 30 }, stats: { favourites: 60 } }] as unknown as Item[];
  const says = (filters: object) => misfit(items, { filters } as never, m);
  assert.equal(says({ posted: { from: '2025-01-10', to: '2025-01-12' }, pages: { to: 30 }, favourites: 50 }), null);
  assert.match(says({ posted: { from: '2025-01-20' } })!, /it asks for posted from 2025-01-20/);
  assert.match(says({ favourites: 100 })!, /favourites 100/);
  assert.deepEqual([...untold([{ ref: 'a', title: 'A' }], { filters: { posted: { from: '2025-01-10' } } } as never, m)], [['posted.from', 'posted from 2025-01-10']], 'a card that says nothing of it shows nothing');
});

test('S2.13, S3.1, S3.4, S11.1 what the site offers is had or left out in words: details, lists, the search box, the reader', () => {
  const m = { ...manifest, lists: ['popular'], search: { sorts: ['rated'], tags: ['genre'] }, filters: [{ id: 'exclude', name: 'Exclude tags', kind: 'words' }] } as unknown as Manifest;
  const lost = owedFields('series').filter((name) => !m.gives.includes(name));
  assert.match(fieldsFault({}, m)!, /gives no altTitles, .*chapter\.thumbnail, and options\.json/);
  assert.equal(fieldsFault({ fields: { [lost.join(', ')]: 'its page says none' } }, m), null);
  assert.match(fieldsFault({ fields: { [lost.slice(1).join(', ')]: 'its page says none' } }, m)!, /gives no altTitles, and/);
  assert.equal(fieldsFault({ fields: { [lost.filter((name) => !['rating', 'languages', 'chapter.language'].includes(name)).join(', ')]: 'its page says none' } }, { ...m, defaults: { language: 'en', rating: 'safe' } }), null, 'what the whole site is');
  assert.match(fieldsFault({ fields: { cover: 'none' } }, m)!, /why "cover" is left out, and the source gives it/);
  assert.match(fieldsFault({ fields: { colour: 'none' } }, m)!, /names "colour", which is none/);
  assert.match(fieldsFault({ fields: { rating: ' ' } }, m)!, /leaves "rating" out with no reason/);
  assert.ok(!owedFields('works').includes('chapter.number') && !owedFields('series').includes('uploader'));

  assert.match(listingsFault({}, m)!, /has no `listings`/);
  assert.equal(listingsFault({ listings: { 'Front page': { left: 'the same titles, with an article', because: 'other' }, Popular: 'popular', 'Best of all time': 'rated', Random: { left: 'one title, by chance', because: 'chance' } } }, m), null, 'a list is a list or an order of the search');
  assert.match(listingsFault({ listings: { 'Front page': { left: 'the same titles, with an article', because: 'other' }, Popular: 'popular', 'Best of the week': 'week' } }, m)!, /"Best of the week" is "week", which is no list/);
  assert.match(listingsFault({ listings: { 'Front page': { left: 'the same titles, with an article', because: 'other' }, Popular: 'popular', Random: { left: '', because: 'chance' } } }, m)!, /"Random" is left out with no reason/);
  assert.match(listingsFault({ listings: { 'Front page': { left: 'the same titles, with an article', because: 'other' }, Popular: 'popular', 'Staff picks': { left: 'its staff change it' } as never } }, m)!, /"Staff picks" is left out with no `because` that holds/);
  assert.match(listingsFault({ listings: { 'Front page': { left: 'the same titles, with an article', because: 'other' }, Best: 'rated' } }, m)!, /the manifest's list "popular" is none/);

  assert.match(wordsFault({}, m)!, /has no `words`/);
  assert.equal(wordsFault({ words: { left: 'its help page names plain words alone' } }, m), null);
  assert.equal(wordsFault({ words: { '-word': 'exclude', '"a phrase"': 'typed', 'tag:': 'tags' } }, m), null);
  assert.match(wordsFault({ words: { 'uploader:': 'uploader' } }, m)!, /"uploader:" is "uploader", which is no filter/);
  assert.equal(wordsFault({}, { ...m, search: undefined } as unknown as Manifest), null, 'a source with no search');

  assert.match(wordsFault({ words: { 'pages:, title:': 'typed' } }, m)!, /has a number or a day a person would choose/);
  assert.equal(wordsFault({ words: { 'title:, weak:': 'typed' } }, m), null);
  assert.match(listingsFault({ listings: { Popular: 'popular' } }, m)!, /names nothing of the site's front page/);

  assert.match(readerFault({}, ['reader'])!, /has no `reader`/);
  assert.equal(readerFault({ reader: { Strip: 'reader', Volume: { left: 'the site has it for no title a visitor opens' } } }, ['reader']), null);
  assert.match(readerFault({ reader: { Strip: 'reader', 'Page by page': 'paged' } }, ['reader'])!, /"Page by page" is the case "paged", which shows no page/);
});

test('an example looked for and not found is said as that, only of a point owed where the site has it, and only while nothing proves it', async () => {
  const e = await evidence();
  const says = (id: string) => { const v = verdicts({ ...e, offered: { ...offered, unfound: { [id]: 'forty titles of its lists' } } })[id]!; return `${v.is}: ${v.why ?? ''}`; };
  assert.equal(says('S2.7'), 'n/a: no example was found, though the site may have one: forty titles of its lists');
  assert.match(says('S2.5'), /^untested/, 'a point every series owes');
  e.pkg.cases = [...e.pkg.cases, { name: 'volumes', call: 'chapters', args: ['a1', null], asks: [], gives: 'x', proves: ['S2.7'] }];
  const one = e.out.ran.find((r) => r.name === 'list-1')!, value: Json = { items: [{ ref: 'a1-v1', kind: 'volume', volume: 1 }], next: null };
  e.answers = new Map(e.answers).set('volumes', value);
  e.out.ran = [...e.out.ran, { ...one, name: 'volumes', value, again: { ...one.again, value }, asked: [], refs: [], findings: [], exchanged: [], told: [] }];
  assert.equal(says('S2.7'), 'pass: ');
});

test('S3.14 a case that expects the site to turn the source away proves nothing', async () => {
  const e = await evidence();
  const why = (throws: string, signedIn = false) => { e.pkg.cases = e.pkg.cases.map((c) => (c.name === 'gone' ? { ...c, throws, ...(signedIn ? { signedIn: true } : {}) } : c)) as Case[]; return verdicts(e)['S3.14']!.why ?? ''; };
  for (const code of ['check', 'throttled', 'banned', 'quota', 'unavailable']) assert.match(why(code), /the site turning the source away/, code);
  assert.match(why('sign-in', true), /runs signed in and expects "sign-in"/);
});

test('S4.7, S7.1, S9.6 what only the owner can know is held to: what they saw of the site by hand, and the records people keep', async () => {
  const e = await evidence();
  const says = (id: string) => verdicts(e)[id]!.why ?? '';
  e.seen = { on: '2026-12-12', saw: 'made up', signIn: 'cookies', check: 'browser' };
  assert.match(says('S4.7'), /never clear in Shiori Desktop's window \(seen\.json: made up\)/);
  e.pkg.manifest = { ...manifest, auth: { kind: 'window', unlocks: ['adult'], page: 'https://example.org/login', cookies: ['example.org'] } };
  assert.match(says('S7.1'), /of the kind "window", and the owner has seen that only "cookies" works/);
  e.today = { example: { home: 'example.org' } };
  assert.match(says('S9.6'), /no record people's galleries of it keep is in kept\/example\//);
  e.kept = [{ name: 'today', record: { id: 'a1' } }, { name: 'older', record: { titleId: 'a1' } }];
  e.pkg.cases = [...e.pkg.cases, { name: 'derive-today', call: 'derive', args: [{ id: 'a1' }], asks: [], gives: 'x', proves: ['S9.6'] }];
  assert.match(says('S9.6'), /with the record people keep in kept\/example\/: older$/);
});

test('S2.12 how the site gives a title\'s other versions is said, and proved by a case that answers one with its language', async () => {
  const e = await evidence();
  const says = (versions: unknown, related?: { ref: string; relation: string; language?: string }[]) => {
    const ran = e.out.ran.map((r) => (r.name === 'item' && r.value && related ? { ...r, value: { ...(r.value as object), related } as unknown as Json } : r));
    const v = verdicts({ ...e, out: { ...e.out, ran }, offered: { seen: ['https://example.org/search'], orders: {}, filters: {}, ...(versions ? { versions } : {}) } as Evidence['offered'] })['S2.12']!;
    return `${v.is}: ${v.why}`;
  };
  const other = { ref: 'b2', relation: 'translation' as const };
  assert.match(says(undefined), /^fail: options\.json has no `versions`/);
  assert.match(says({ left: ' ' }), /^fail: options\.json has no `versions`/);
  assert.match(says({ left: 'a title\'s page links none' }), /^pass/);
  assert.match(says({ left: 'a title\'s page links none' }, [{ ...other, language: 'en' }]), /^fail: .*left out, and an item answers "b2"/);
  assert.match(says('item'), /^untested/);
  assert.match(says('item', [other]), /^fail: the version "b2" .* doesn't say its `language`/);
  assert.match(says('item', [{ ...other, language: 'en' }]), /^pass/);
});

test('S6.4 every quality the site gives its pictures in is said and offered, and proved by a case that lists the same pages in each', async () => {
  const e = await evidence();
  const setting = { id: 'quality', name: 'Picture quality', kind: 'one', options: [{ id: 'original', name: 'Original' }, { id: 'light', name: 'Light' }], default: 'light' };
  const pagesIn = (name: string, size: string) => ({ ...e.out.ran[0]!, name, value: [1, 2].map((n) => ({ picture: `https://example.org/${size}/${n}.png` })) as unknown as Json });
  const listed = { call: 'pages' as const, args: ['a1'], asks: [], gives: 'x' };
  const says = (quality: unknown, { settings, chosen }: { settings?: unknown[]; chosen?: string } = {}) => {
    const cases = [...e.pkg.cases, { ...listed, name: 'pages' }, ...(chosen ? [{ ...listed, name: 'pages-original', settings: { quality: 'original' } }] : [])];
    const v = verdicts({ ...e, pkg: { ...e.pkg, cases, manifest: { ...e.pkg.manifest, ...(settings ? { settings } : {}) } as Manifest },
      out: { ...e.out, ran: [...e.out.ran, pagesIn('pages', 'light'), ...(chosen ? [pagesIn('pages-original', chosen)] : [])] },
      offered: { seen: ['https://example.org/search'], orders: {}, filters: {}, ...(quality ? { quality } : {}) } as Evidence['offered'] })['S6.4']!;
    return `${v.is}: ${v.why}`;
  };
  const both = { Original: 'original', Light: 'light' };
  assert.match(says(undefined), /^fail: options\.json has no `quality`/);
  assert.match(says({ left: 'its reader names one picture a page' }), /^pass/);
  assert.match(says({ left: 'one' }, { settings: [setting] }), /^fail: .*the manifest has the setting/);
  assert.match(says({ Original: { left: 'an account\'s, and there is no sign-in here' }, Light: { left: 'the one a visitor is given' } }), /^pass/);
  assert.match(says(both), /^fail: .*no setting `quality`/);
  assert.match(says({ Light: 'light' }, { settings: [setting] }), /^fail: "original" is an option/);
  assert.match(says(both, { settings: [{ ...setting, default: undefined }] }), /^fail: .*its default the one the site's reader shows/);
  assert.match(says(both, { settings: [setting] }), /^untested: .*"original"/);
  assert.match(says(both, { settings: [setting], chosen: 'light' }), /^fail: .*is the same picture/);
  assert.match(says(both, { settings: [setting], chosen: 'original' }), /^pass/);
});

test('S3.16 what the site\'s API offers is said: every request, several items at once, a whole file, a key; and none it has goes unused', async () => {
  const e = await evidence();
  const calls = (...more: string[]): Evidence['out'] => ({ ...e.out, calls: [...new Set([...e.out.calls, 'detailsOf', ...more])] as Evidence['out']['calls'] });
  const none = { left: 'its documentation, read whole, has none' };
  const api = { docs: ['https://example.org/api/docs'], requests: { 'GET /works': 'list', 'GET /works?ids=': 'detailsOf', 'GET /comments': none }, several: 'GET /works?ids=', file: none, key: none };
  const says = (more: Partial<NonNullable<NonNullable<Evidence['offered']>['api']>> | null, m: Partial<Manifest> = {}, out = calls()) => {
    const offered = { seen: ['https://example.org/search'], orders: {}, filters: {}, ...(more ? { api: { ...api, ...more } } : {}) };
    const v = verdicts({ ...e, out, offered, pkg: { ...e.pkg, manifest: { ...e.pkg.manifest, ...m } as Manifest } })['S3.16']!;
    return `${v.is}: ${v.why}`;
  };
  assert.match(says({}), /^pass/);
  assert.match(says(null), /fail: options\.json has no `api`/);
  assert.match(says({ docs: [] }), /names neither the API's documentation nor where it was looked for/);
  const undocumented = { docs: { left: 'none: no link to one' } };
  assert.match(says(undocumented), /`api\.client` doesn't name the scripts/);
  assert.match(says({ ...undocumented, client: [] }), /`api\.client` doesn't name the scripts/);
  assert.match(says({ ...undocumented, client: ['https://example.org/static/main.js'] }), /^pass/);
  assert.match(says({ ...undocumented, client: { left: 'its pages run no script of its own' } }), /^pass/);
  assert.match(says({ requests: {} }), /lists no request/);
  assert.match(says({ requests: { ...api.requests, 'GET /related': { left: ' ' } } }), /"GET \/related" is left out with no reason/);
  assert.match(says({ requests: { ...api.requests, 'GET /me': 'account' } }), /"GET \/me" is `account`, a call the source doesn't have/);
  assert.match(says({ several: { left: '' } }), /`api\.several` names neither/);
  assert.match(says({ several: 'GET /comments' }), /`api\.several` names neither/, 'a request that is left out serves no one');
  assert.match(says({}, { details: 'each' }), /"GET \/works\?ids=" answers several items at once, and `details` is `each`/);
  assert.match(says({ several: none }, { details: 'each' }), /^pass/);
  assert.match(says({ file: 'GET /works' }), /"GET \/works" gives a whole work as one file, and `archive` doesn't make it/);
  assert.match(says({}, {}, calls('archive')), /says there is no whole-work file, and the source has `archive`/);
  assert.match(says({ requests: { ...api.requests, 'GET /zip': 'archive' }, file: 'GET /zip' }, {}, calls('archive')), /^pass/);
  assert.match(says({ key: 'twice the requests' }), /declares no `auth`/);
});

test('S3.4 a recorded title with a genre the filter neither offers nor leaves out shows the site has more than were counted', () => {
  const m = { ...manifest, filters: [{ id: 'tags', name: 'Genre', kind: 'tags', groups: [{ id: 'genre', name: 'Genre', options: [{ id: 'slice-of-life', name: 'Slice of Life' }, 'action'] }] }] } as Manifest;
  const items = (...names: string[]) => [{ title: 'First', tags: names.map((name) => ({ kind: 'genre' as const, name })) }];
  assert.equal(uncounted(items('slice of life', 'Action'), undefined, m), null);
  assert.match(uncounted(items('action', 'campus'), undefined, m)!, /"First" has the genre "campus", which the filters' "genre" neither offers nor leaves out/);
  assert.equal(uncounted(items('campus'), { choices: { genre: { count: 3, at: 'https://example.org/genres', left: { Campus: 'the site counts none' } } } } as never, m), null);
  assert.equal(uncounted([{ title: 'First', tags: [{ kind: 'theme', name: 'school' }] }], undefined, m), null, 'a kind no filter lists is not asked after');
});

test('S3.10 thumbnails go on to the last page the item says, and a short work proves nothing', async () => {
  const e = await evidence();
  const shown = (from: number, to: number, next: Json) => ({ items: Array.from({ length: to - from + 1 }, (_, i) => ({ page: from + i, image: { url: 'https://a.cdn.example.net/t.jpg' } })), next });
  const says = (count: number, parts: [Json, unknown][]) => {
    const cs: Case[] = parts.map(([after], i) => ({ name: `thumbs-${i + 1}`, call: 'thumbs', args: ['a1', after], asks: cases[0]!.asks, gives: 'x', proves: ['S3.10'] }));
    const ran = [...e.out.ran.map((r) => (r.name === 'item' && r.value ? { ...r, value: { ...(r.value as object), counts: { pages: count } } as unknown as Json } : r)),
      ...parts.map(([, value], i) => ({ ...e.out.ran[0]!, name: `thumbs-${i + 1}`, value: value as Json }))];
    const answers = new Map([...e.answers, ...parts.map(([, value], i) => [`thumbs-${i + 1}`, value as Json] as [string, Json])]);
    for (const r of ran) r.again = { ...r.again, value: r.value! };
    for (const r of ran) if (r.name === 'item') answers.set('item', r.value!);
    const v = verdicts({ ...e, answers, pkg: { ...e.pkg, cases: [...e.pkg.cases, ...cs] }, out: { ...e.out, ran } })['S3.10']!;
    return `${v.is}: ${v.why ?? ''}`;
  };
  assert.match(says(43, [[null, shown(1, 24, null)]]), /fail: thumbs-1 ends at page 24 of 43/);
  assert.match(says(7, [[null, shown(1, 7, null)]]), /untested: no case shows a long work's/);
  assert.doesNotMatch(says(43, [[null, shown(1, 24, 2)], [2, shown(25, 43, null)]]), /ends at page|no case shows/);
  assert.doesNotMatch(says(102, [[null, shown(1, 102, null)]]), /ends at page|no case shows/);
});

test('S3.4: several chosen of what a title is one of bring a title of each, and a filter that takes one says why', () => {
  const m = { ...manifest, search: {}, filters: [
    { id: 'type', name: 'Type', kind: 'many', options: ['manga', 'manhwa', 'any'] }, { id: 'language', name: 'Language', kind: 'many', options: ['english', 'fr', 'none'] },
    { id: 'original', name: 'Original', kind: 'many', options: ['ja', 'ko'] }, { id: 'only', name: 'Only', kind: 'many', options: ['a', 'b'] }, { id: 'status', name: 'Status', kind: 'one', options: ['any', 'completed'] }] } as unknown as Manifest;
  const [type, , , only, status] = m.filters!;
  assert.deepEqual([partsOf(type!), partsOf(only!), partsOf(status!)], [['type', 'type.several'], ['only'], ['status']], 'boxes that join otherwise, and a choice of one, have no such part');
  assert.deepEqual([chosenParts(type!, ['manga', 'manhwa']), chosenParts(type!, ['manga']), chosenParts(type!, ['manga', 'any'])], [['type', 'type.several'], ['type'], ['type']]);
  const title = (more: object) => ({ ref: 'a', title: 'A', ...more }) as unknown as Item, asks = (filters: object) => ({ filters }) as never;
  const mute = (items: Item[], filters: object) => [...untold(items, asks(filters), m).keys()];
  assert.deepEqual(mute([title({ category: 'manga' })], { type: ['manga', 'manhwa'] }), ['type.several'], 'the site answered the first alone');
  assert.deepEqual(mute([title({ category: 'manga' }), title({ category: 'manhwa' })], { type: ['manga', 'manhwa'] }), []);
  // (One in both says nothing of "any": a site may ask for all of them.)
  assert.deepEqual(mute([title({ languages: ['en', 'fr'] })], { language: ['english', 'fr'] }), ['language.several']);
  assert.deepEqual(mute([title({ languages: ['en'] }), title({ languages: ['fr', 'de'] })], { language: ['english', 'fr'] }), []);
  assert.match([...untold([title({ category: 'manga' })], asks({ type: ['manga', 'manhwa'] }), m).values()][0]!, /no title is said to be manhwa alone of them$/);
  assert.match(misfit([title({ original: 'zh-Hans' })], asks({ original: ['ja'] }), m)!, /original ja/);
  assert.match(singleFault(undefined, m)!, /"status" takes one choice alone/);
  assert.match(singleFault({ single: { status: ' ' } }, m)!, /"status" takes one choice alone/);
  assert.equal(singleFault({ single: { status: 'two are refused' } }, m), null);
  assert.match(singleFault({ single: { status: 'x', type: 'y' } }, m)!, /names "type"/);
  const one = { filters: [{ id: 'favourites', name: 'Favourites', kind: 'number' }] } as never;
  assert.match(singleFault(undefined, one)!, /"favourites" takes one number alone: a `range`/);
  assert.equal(singleFault({ single: { favourites: 'the second end is refused' } }, one), null);
});

test('S3.4 the newest first is owed turned round, and one thing has one id', () => {
  const m = (lists: unknown[], sorts: unknown[]) => ({ lists, search: { sorts } }) as never;
  assert.match(ordersFault({}, m(['latest'], ['latest']))!, /no `oldest`/);
  assert.equal(ordersFault({}, m(['latest'], ['latest', { id: 'oldest', name: 'Oldest' }])), null);
  assert.equal(ordersFault({}, m(['latest'], ['latest', { id: 'latest-last', name: 'Latest, turned round' }])), null);
  assert.equal(ordersFault({ orders: { Oldest: { left: 'page 21 and after are refused' } } }, m(['latest'], ['latest'])), null);
  assert.match(ordersFault({ orders: { Oldest: { left: ' ' } } }, m(['latest'], ['latest']))!, /no `oldest`/);
  assert.equal(ordersFault({}, m(['rated'], [{ id: 'rated', name: 'Top rated' }])), null, 'a search that has no newest first owes none');
  const liked = { id: 'favourites', name: 'Most favourited' };
  assert.equal(ordersFault({}, m([liked], [liked])), null);
  assert.match(ordersFault({}, m([liked], [{ id: 'popular', name: 'Most favourited' }]))!, /"favourites" \(Most favourited\) and the order "popular"/);
  assert.match(ordersFault({}, m([{ id: 'popular', name: 'Popular now' }], [{ id: 'popular', name: 'Most favourited' }]))!, /one id and one name/);
});

test('S2.13 a kind of work only the tags say is the category', () => {
  const items = [{ tags: [{ kind: 'tag', name: 'Western' }] }] as never;
  assert.match(kindUnsaid(items, { gives: ['tags'] })!, /"Western"/);
  assert.equal(kindUnsaid(items, { gives: ['tags', 'category'] }), null);
  assert.equal(kindUnsaid([{ tags: [{ kind: 'tag', name: 'cosplaying' }] }] as never, { gives: ['tags'] }), null);
});

test('S3.4 a tag no option names is left out by name', () => {
  const items = [{ tags: [{ kind: 'genre', name: 'Slice of Life' }, { kind: 'tag', name: 'Time travel' }] }] as never;
  const tags = { id: 'tags', name: 'Genres', kind: 'many', exclude: true, groups: [{ id: 'genre', name: 'Genres', options: ['slice-of-life'] }] };
  const m = (filters: unknown[], kinds = ['genre', 'tag']) => ({ filters, search: { sorts: [], tags: kinds } }) as never;
  assert.match(leftInFault(items, m([tags]))!, /"Time travel" \(tag\)/);
  assert.equal(leftInFault(items, m([tags, { id: 'exclude', name: 'Leave out tags', kind: 'words' }])), null);
  assert.equal(leftInFault(items, m([{ ...tags, exclude: undefined }])), null, 'a site that leaves none out owes nothing');
  assert.equal(leftInFault(items, m([tags], ['genre'])), null, 'a kind the search doesn\'t find titles by');
});
