// pages.test.ts — capture.ts against snapshots of its site's pages (tools/pages.ts), through the two halves a host uses
// (src/sources/capture/): what it says of a reader and of a list, that a page it changes or answers wrongly is caught,
// and that a cut-down page keeps what it reads and nothing else.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import puppeteer from 'puppeteer-core';
import { captureScriptOf } from '../build.ts';
import { readerFault } from '../offered.ts';
import { verdicts, type Evidence } from '../checks.ts';
import type { Manifest } from '../host.ts';
import { WHOLE, lookScript, readSnapshots, writeSnapshot } from '../pages.ts';
import { alone, pressed } from '../runner/look.ts';
import { chromePath } from '../replay/run.ts';
import type { PageCase, PageSeen } from '../replay/shapes.ts';
import type { Package } from '../store.ts';

const recordings = mkdtempSync(join(tmpdir(), 'sources-shown-'));
after(() => rmSync(recordings, { recursive: true, force: true }));
const dir = join(import.meta.dirname, 'fixtures/shown');
const manifest = { spec: '1.0', id: 'shown', name: 'Shown', home: 'https://example.org', kind: 'series', adult: false, languages: ['en'], hosts: ['example.org'],
  pace: { basis: { from: 'default' } }, lists: ['latest'], refs: { item: {}, chapter: {} }, gives: [] } as Manifest;
const pkg: Package = { id: 'shown', dir, manifest, cases: [], recordings, pictures: '' };

const reader = (title = 'reader') => `<!doctype html><title>${title}</title><body><nav>Signed in as Someone</nav><main id="r" class="reader" data-x="1">
  <img class="page" data-n="1" src="https://example.org/f/1.jpg" onclick="x()"><img class="page" src="https://example.org/f/abcdef12.webp"><img src="https://example.org/logo.png"></main>
  <script>1</script><p>A comment</p>`;
const list = `<!doctype html><title>list</title><body><p>Someone wrote</p><ul><li><a class="card" href="/title/a1" data-cover="https://example.org/a1.jpg"> First
  title </a></li><li><a class="card" href="/title/b2">Second</a></li><li><a class="card" href="/title/a1">Again</a></li></ul>`;
const read: PageSeen = { open: { ref: 'a1', chapter: 'a1~c1' }, pages: [{ n: 1, file: 'https://example.org/f/1.jpg' }, { holds: 'abcdef12.webp' }], listed: null };
const listed: PageSeen = { open: null, pages: [], listed: [{ ref: 'a1', title: 'First title', cover: 'https://example.org/a1.jpg' }, { ref: 'b2', title: 'Second' }] };
const cases: PageCase[] = [{ name: 'reader', address: 'https://example.org/title/a1/c1', gives: read }, { name: 'list', address: 'https://example.org/', gives: listed }];

const verdictOf = (pages: Evidence['pages']) => {
  const e: Evidence = { pkg, out: { calls: [], ran: [], said: [] }, answers: new Map(), recordings: [], lint: [], others: [], accepted: [], today: {}, offered: { reader: { Strip: 'reader' } } as unknown as Evidence['offered'], ...(pages ? { pages } : {}) };
  const all = verdicts(e);
  return [all['S11.1']!, all['S11.2']!];
};

test('S11.1, S11.2: what is open, which page each picture is, and what a page lists, as its snapshots read', async () => {
  writeSnapshot(pkg, 'reader', reader());
  writeSnapshot(pkg, 'list', list);
  const seen = await readSnapshots(pkg, [...cases, { name: 'none', address: 'https://example.org/title/x1/c1' }]);
  assert.deepEqual([...seen.keys()].sort(), ['list', 'reader']);
  assert.deepEqual(seen.get('reader'), read);
  assert.deepEqual(seen.get('list'), listed, 'a card listed twice is one, and what is no ref is none');
  assert.deepEqual(verdictOf(cases.map((c) => ({ case: c, seen: seen.get(c.name)! }))).map((v) => v.is), ['pass', 'pass']);
});

test('S11.1 a way of reading a menu turns on is a case that presses it, never left out for that', () => {
  const reason = (left: string) => readerFault({ reader: { Strip: 'reader', 'Page by page': { left } } }, ['reader']);
  assert.match(reason('the reader\'s own menu turns it on, at the same address')!, /a case turns it on with `press`/);
  assert.equal(reason('a perk an account buys: no visitor\'s page shows it'), null);
});

test('what isn\'t proved says why: no capture.ts, no snapshot, another answer, a page changed, a chapter not named', async () => {
  assert.deepEqual(verdictOf(undefined).map((v) => [v.is, v.why]), [['untested', 'the package has no capture.ts'], ['untested', 'the package has no capture.ts']]);
  assert.match(verdictOf([{ case: cases[0]! }])[0]!.why!, /no snapshot of its page yet.*look shown reader/);
  assert.match(verdictOf([{ case: cases[0]!, seen: { ...read, pages: [] } }])[0]!.why!, /reader: it now says/);
  const unnamed: PageSeen = { ...read, open: { ref: 'a1' } };
  assert.match(verdictOf([{ case: { ...cases[0]!, gives: unnamed }, seen: unnamed }])[0]!.why!, /names no chapter/);
  assert.match(verdictOf([{ case: cases[0]!, seen: read }])[1]!.why!, /no case shows a page that lists/);
  const untitled: PageSeen = { ...listed, listed: [{ ref: 'a1' }] };
  assert.match(verdictOf([{ case: { ...cases[1]!, gives: untitled }, seen: untitled }])[1]!.why!, /with no title/);
  writeSnapshot(pkg, 'touches', reader('touches'));
  writeSnapshot(pkg, 'throws', reader('throws'));
  const at = 'https://example.org/title/a1/c1';
  const seen = await readSnapshots(pkg, [{ name: 'touches', address: at }, { name: 'throws', address: at }]);
  assert.equal(seen.get('touches')!.changed, true);
  assert.match(verdictOf([{ case: { name: 'touches', address: at, gives: seen.get('touches')! }, seen: seen.get('touches')! }])[0]!.why!, /isn't as it was/);
  assert.deepEqual(seen.get('throws'), { open: read.open, pages: [], listed: null }, 'code that fails answers nothing');
});

test('a snapshot keeps the reader\'s pictures and what the case names, inside bare elements, and no other words of the page', async () => {
  const script = await lookScript(pkg);
  const browser = await puppeteer.launch({ executablePath: chromePath(), headless: true });
  try {
    const page = await browser.newPage();
    const cut = async (html: string, keep: string[]) => {
      await page.setContent(html);
      await page.evaluate(script!);
      return page.evaluate((k) => (globalThis as unknown as { shioriLook: { cut(keep: string[]): string } }).shioriLook.cut(k), keep);
    };
    const kept = await cut(reader(), []);
    assert.equal(kept, '<!doctype html>\n<html><body><main id="r" class="reader"><img class="page" data-n="1" src="https://example.org/f/1.jpg"><img class="page" src="https://example.org/f/abcdef12.webp"></main></body></html>\n');
    const cards = await cut(list, ['a.card']);
    assert.match(cards, /<li><a class="card" href="\/title\/b2">Second<\/a><\/li>/);
    assert.doesNotMatch(cards, /Someone/);
  } finally { await browser.close(); }
});

test('capture.js leaves the capture and its source at `__capture`, and a package with no capture.ts has none', async () => {
  assert.match((await captureScriptOf(dir))!, /^var __capture = /);
  assert.equal(captureScriptOf(join(import.meta.dirname, 'fixtures/example')), null);
});

test('read presses the controls named, in turn, before it keeps the page: what each opened is in it, and one not there is waited for', async () => {
  const browser = await puppeteer.launch({ executablePath: chromePath()!, headless: true });
  try {
    const page = await browser.newPage();
    await page.setContent(`<button style="display:none">Filters</button><button onclick="this.insertAdjacentHTML('afterend', '<div role=combobox onclick=\\'this.textContent=&quot;Manga, Manhwa&quot;\\'>Type</div>')">Filters</button>`);
    await page.evaluate(WHOLE);
    const words = async () => (JSON.parse(await page.evaluate('shioriLook.seen() && shioriLook.cut()') as string) as { words: string }).words.replace(/\s+/g, ' ');
    assert.equal(await page.evaluate('shioriLook.seen()'), null, 'a page just loaded is given time to fill itself');
    await page.waitForFunction('shioriLook.seen()');
    assert.equal(await words(), 'Filters');
    assert.equal(await page.evaluate(pressed('No such')), false);
    assert.equal(await page.evaluate(pressed('Filters')), true, 'the one in sight');
    assert.equal(await page.evaluate(pressed('Type')), true);
    assert.equal(await words(), 'Filters Manga, Manhwa');
    await page.setContent('<div onclick="this.append(\' open\')"><span>Menu</span></div>');
    assert.equal(await page.evaluate(pressed('Menu')), true, 'one the site made no control of');
    assert.equal(await page.evaluate('document.body.innerText'), 'Menu open');
    await page.setContent('<div id="way" style="display:none">Way</div>');
    assert.equal(await page.evaluate(pressed('#way')), false, 'one by its id is waited for until it is in sight too');
    await page.setContent('<div role="option" onmousedown="this.append(\' chosen\')">Week</div>');
    assert.equal(await page.evaluate(pressed('Week')), true);
    assert.equal(await page.evaluate('document.body.innerText'), 'Week chosen', 'one that hears the button go down');
    await page.setContent('<nav>Popular</nav><section id="week"><b>Week</b></section><section id="month">Month</section>');
    assert.equal(await page.evaluate(alone('#week b')), true);
    assert.equal(await page.evaluate('document.body.innerText'), 'Week', 'one part of the page alone');
    assert.equal(await page.evaluate(alone('#year')), false);
    await page.setContent('<button id="gear" onclick="this.textContent = 1"></button>');
    assert.equal(await page.evaluate(pressed('#gear')), true, 'one with no words on it, by its id');
    assert.equal(await page.evaluate('document.body.innerText'), '1');
  } finally { await browser.close(); }
});
