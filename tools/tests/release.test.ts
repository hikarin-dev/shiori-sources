import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runInNewContext } from 'node:vm';
import { bootScript, sourceScript } from '../build.ts';
import { verdicts, type Evidence } from '../checks.ts';
import type { Index, Manifest, Published } from '../host.ts';
import { elsewhereSaid, inDesktop, pack, stops, type Examined } from '../release.ts';
import { nameOf } from '../store.ts';
import { withBrowser } from '../replay/run.ts';
import type { Case, Loaded } from '../replay/shapes.ts';
import { readInstalled } from '../../../desktop/source-library/packages.ts';
import { PAGED_DIR, pagedManifest } from './fixtures/paged.ts';

const manifest: Manifest = {
  spec: '1.0', id: 'example', name: 'Example', home: 'https://example.org', kind: 'series', adult: false, languages: ['en'],
  hosts: ['example.org', { host: 'api.example.org', as: 'client' }, '*.cdn.example.net'],
  pace: { interval: 1000, images: 3, basis: { from: 'published', url: 'https://example.org/limits' } },
  lists: ['popular'], refs: { item: { link: '{home}/title/{ref}', reads: ['{home}/title/{ref}'] } }, gives: ['description'],
};
const url = 'https://api.example.org/title/a1';
const request = { method: 'GET' as const, url, headers: {} };
const recordings: Loaded[] = [{ request, answer: { status: 200, url, headers: { 'content-type': 'application/json' }, body: 'in memory' }, at: '2026-03-04T05:06:07.000Z', name: nameOf(request), bytes: Buffer.from(JSON.stringify({ id: 'a1', name: 'First', summary: 'About the first.' })).toString('base64') }];
const cases: Case[] = [{ name: 'item', call: 'item', args: ['a1'], asks: [nameOf(request)], gives: 'x' }];
const dir = join(import.meta.dirname, 'fixtures/example');
const sha = (text: string) => createHash('sha256').update(text).digest('hex');

test('the release job\'s packing: a package under its version with the index beside it, and what\'s packed is what runs', async () => {
  const dist = mkdtempSync(join(tmpdir(), 'sources-dist-'));
  try {
    const [boot, source] = await Promise.all([bootScript(), sourceScript(dir)]);
    const examined = async (m: Manifest): Promise<Examined> => {
      const out = await withBrowser((run) => run({ mode: 'replay', boot, source, manifest: m, recordings, exchanges: [], cases }));
      const evidence: Evidence = { pkg: { id: 'example', dir, manifest: m, cases, recordings: '', pictures: '' }, out, answers: new Map(), recordings, lint: [], others: [], accepted: [], today: {} };
      return { pkg: evidence.pkg, evidence, all: verdicts(evidence), waits: [], signedOut: [], away: [], owedLive: [], unused: [], people: [], elsewhere: [], needless: [], hash: 'the-hash', liveIsCurrent: false };
    };
    const index: Index = { format: 1, spec: '1', made: '', packages: [] };

    const first = await pack(await examined(manifest), index, dist);
    assert.deepEqual(first, { said: 'example 1', news: [] });
    const at = join(dist, 'packages/example/1');
    const published = JSON.parse(readFileSync(join(at, 'manifest.json'), 'utf8')) as Published;
    assert.deepEqual([published.id, published.version, published.sourceHash, [...published.calls].sort()], ['example', '1', 'the-hash', ['derive', 'item', 'list', 'page', 'pages']]);
    const report = JSON.parse(readFileSync(join(at, 'report.json'), 'utf8')) as { id: string; version: string; points: Record<string, { is: string }> };
    assert.deepEqual([report.id, report.version, Object.keys(report.points).length], ['example', '1', 76]);
    const entry = index.packages[0]!;
    assert.deepEqual([entry.id, entry.version, entry.path, entry.hosts], ['example', '1', 'packages/example/1/', ['example.org', 'api.example.org', '*.cdn.example.net']]);
    for (const [name, hash] of Object.entries(entry.files)) assert.equal(sha(readFileSync(join(at, name), 'utf8')), hash, `${name} is the file the index names`);

    // The published script, as a host would load it: the same case answers the same.
    const packed = readFileSync(join(at, 'source.js'), 'utf8');
    const out = await withBrowser((run) => run({ mode: 'replay', boot, source: packed, manifest: published, recordings, exchanges: [], cases }));
    assert.deepEqual([out.failed, (out.ran[0]!.value as { title: string }).title], [undefined, 'First']);

    assert.deepEqual(await pack(await examined(manifest), index, dist), { said: 'example 1 (unchanged)', news: [] });
    assert.equal(existsSync(join(dist, 'packages/example/1.1')), false, 'nothing changed, so no new version');

    const wider = await pack(await examined({ ...manifest, hosts: [...manifest.hosts, 'more.example.org'] }), index, dist);
    assert.deepEqual(wider, { said: 'example 1.1', news: ['example now also reaches more.example.org'] });
    assert.deepEqual(index.packages.map((p) => [p.id, p.version]), [['example', '1.1']]);
  } finally { rmSync(dist, { recursive: true, force: true }); }
});

test('a package that needs a host whose site pages pass its site\'s check: its cases that need it wait for that host, and Shiori Desktop never runs it', () => {
  const m = pagedManifest();
  const behind: Manifest = { ...m, pages: m.pages!.map((p) => (p.name === 'gate' ? { ...p, check: true as const } : p)) };
  assert.equal(inDesktop(m), null);
  assert.match(inDesktop(behind)!, /^once released, Shiori Desktop lists it as unavailable and never runs it, not even in part \(it needs "check": H6\)/);
  const cases: Case[] = [{ name: 'item-a1', call: 'item', args: ['a1'], asks: [], needs: ['check'] }, { name: 'list-popular', call: 'list', args: ['popular'], asks: ['x'], gives: 'x.json' }];
  const evidence: Evidence = { pkg: { id: m.id, dir: PAGED_DIR, manifest: behind, cases, recordings: '', pictures: '' }, out: { calls: [], ran: [], said: [] },
    answers: new Map(), recordings: [], lint: [], others: [], accepted: [], today: {} };
  const x: Examined = { pkg: evidence.pkg, evidence, all: {}, waits: [], signedOut: [], away: [], owedLive: [], unused: [], people: [], elsewhere: ['item-a1'], needless: [], hash: '', liveIsCurrent: true };
  assert.equal(elsewhereSaid(x), 'item-a1 needs a host Shiori Desktop\'s runner isn\'t, and waits for a host whose site pages pass the site\'s check (Shiori Desktop\'s don\'t): not ready until it is recorded and asked against the site in that host\'s runner');
  assert.ok(stops(x).includes(elsewhereSaid(x)), 'it holds the release up');
});

test('a package whose site pages run a function carries page.js: in the index by its hash, read by the desktop host, and run as a site page runs it', async () => {
  const dist = mkdtempSync(join(tmpdir(), 'sources-dist-'));
  try {
    const m = pagedManifest();
    const evidence: Evidence = { pkg: { id: m.id, dir: PAGED_DIR, manifest: m, cases: [], recordings: '', pictures: '' }, out: { calls: ['derive', 'item', 'list', 'pages'], ran: [], said: [] },
      answers: new Map(), recordings: [], lint: [], others: [], accepted: [], today: {} };
    const index: Index = { format: 1, spec: '1', made: '', packages: [] };
    const x: Examined = { pkg: evidence.pkg, evidence, all: verdicts(evidence), waits: [], signedOut: [], away: [], owedLive: [], unused: [], people: [], elsewhere: [], needless: [], hash: sha('the authored files'), liveIsCurrent: false };
    assert.deepEqual(await pack(x, index, dist), { said: 'paged 1', news: [] });
    writeFileSync(join(dist, 'index.json'), JSON.stringify(index));
    const page = readFileSync(join(dist, 'packages/paged/1/page.js'), 'utf8');
    assert.equal(index.packages[0]!.files['page.js'], sha(page));

    const [installed] = await readInstalled({ index: dist });
    assert.deepEqual([installed!.id, installed!.version, installed!.unavailable.map((r) => r.says), installed!.page], ['paged', '1', [], page], 'the desktop host reads it whole, and can run it');
    // As the desktop host's site pages put it in a page and take the function a page's `run` names (site-pages.ts).
    const siteClient = { list: async (kind: string) => ({ items: [{ ref: 'a1', title: `Listed ${kind}` }] }), token: async () => 'made-up' };
    const ran = (run: string, route: string, value?: string) => runInNewContext(`(() => {\n${page}\n;return __page;\n})()[${JSON.stringify(run)}]`, { window: { siteClient } })(route, value) as Promise<unknown>;
    assert.deepEqual(JSON.parse(JSON.stringify(await ran('read', 'list', 'popular'))), { items: [{ ref: 'a1', title: 'Listed popular' }] });
    assert.equal(await ran('gate', 'token'), 'made-up');

    assert.deepEqual(await pack(x, index, dist), { said: 'paged 1 (unchanged)', news: [] }, 'the same page script again is no new version');
  } finally { rmSync(dist, { recursive: true, force: true }); }
});
