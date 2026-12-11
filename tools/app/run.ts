// tools/app/run.ts — one package in the real Shiori Desktop, hidden, against its site:
//   node tools/app/run.ts <id> --list <list> --search <words> --item <ref> --chapter <ref> --most <n> --out <folder>
// Not a step of the playbook: it is run on the owner's word alone, for it asks the site for whole pages of covers.
// The app is the real one (desktop/main.js), started on folders of its own with the package as its working folder,
// behind the app repository's hidden-window preload (nothing reaches the screen) and count.cjs (only the package's
// declared hosts leave the computer; each request is counted against the build's budget of live requests, and
// cancelled past `--most` or what the budget has left, whichever is less). There it does what a person does: opens a
// list, searches, opens an item, reads a chapter, downloads it. What it saw and what each step asked of the site is
// printed, and written to `--out` with a picture of each step.
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import puppeteer, { type Browser, type Page } from 'puppeteer-core';
import { builtSite } from '../../../build/built.mjs';
import { ROOT } from '../build.ts';
import { writeWorking } from '../runner/start.ts';
import { budget, readPackage, spend, spent } from '../store.ts';

const [id, ...flags] = process.argv.slice(2);
const flag = (name: string) => { const at = flags.indexOf(`--${name}`); return at < 0 ? undefined : flags[at + 1]; };
const most = Number(flag('most'));
function told(): { id: string; list: string; search: string; itemRef: string; chapterRef: string; out: string } {
  const list = flag('list'), search = flag('search'), itemRef = flag('item'), chapterRef = flag('chapter'), out = flag('out');
  if (id && list && search && itemRef && chapterRef && out && Number.isInteger(most) && most >= 1) return { id, list, search, itemRef, chapterRef, out };
  console.error('node tools/app/run.ts <id> --list <list> --search <words> --item <ref> --chapter <ref> --most <n> --out <folder>');
  process.exit(2);
}
const { list, search, itemRef, chapterRef, out } = told();

const pkg = readPackage(told().id);
const left = budget(pkg.recordings) - spent(pkg.recordings);
if (left < 1) { console.error(`the budget of ${budget(pkg.recordings)} live requests is spent: only the owner raises it`); process.exit(1); }
const cap = Math.min(most, left);
builtSite();

const desktop = join(ROOT, '../desktop');
const electron = createRequire(join(desktop, 'package.json'))('electron') as string;
const hidden = join(desktop, 'tests/fixtures/real-app-hidden.cjs');
// The hosts the package declares, as Chromium's list of what goes past a proxy has them (a name, or `*.name`). A
// numbered label's `#` goes as `*`, which Chromium reads: the app's gate still holds each request to its digits.
const allow = [...new Set(pkg.manifest.hosts.map((h) => (typeof h === 'string' ? h : h.host).replace(/:(?:\d+|\*)$/, '').replace('#', '*')))].join(';');

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const freePort = (wanted = 0) => new Promise<number>((resolve, reject) => {
  const server = createServer().once('error', reject).listen(wanted, '127.0.0.1', () => {
    const { port } = server.address() as { port: number };
    server.close(() => resolve(port));
  });
});
// A port of the app's own (a page knows it is the app's by them), the last free one: a running app of the person's has the first.
async function appPort(): Promise<number> {
  for (let port = 47162; port >= 47153; port--) if (await freePort(port).catch(() => 0)) return port;
  throw new Error('every port of the app\'s is taken');
}
type Truthy<T> = Exclude<Awaited<T>, false | null | undefined | 0 | ''>;
async function until<T, A>(page: Page, fn: (arg: A) => T | Promise<T>, arg: A, { timeout = 30_000, what = 'a condition' } = {}): Promise<Truthy<T>> {
  const end = Date.now() + timeout;
  let last: unknown;
  while (Date.now() < end) {
    last = await page.evaluate(fn as never, arg as never).catch((e: Error) => `failed: ${e.message}`);
    if (last && !(typeof last === 'string' && last.startsWith('failed: '))) return last as Truthy<T>;
    await sleep(200);
  }
  throw new Error(`timed out waiting for ${what} (last: ${JSON.stringify(last)})`);
}
// What `fn` answers once it has answered the same for `still` ms (a grid whose covers come as they near the view).
async function settled<T>(page: Page, fn: () => T, { still = 4000, timeout = 90_000, what = 'it to settle' } = {}): Promise<T> {
  const end = Date.now() + timeout;
  let last = '', since = Date.now(), value: T | undefined;
  while (Date.now() < end) {
    value = await page.evaluate(fn).catch(() => undefined);
    const now = JSON.stringify(value ?? null);
    if (now !== last) { last = now; since = Date.now(); }
    else if (value && Date.now() - since >= still) return value;
    await sleep(250);
  }
  throw new Error(`timed out waiting for ${what} (last: ${last})`);
}

const temp = mkdtempSync(join(tmpdir(), 'shiori-app-live-'));
const dirs = { data: join(temp, 'data'), library: join(temp, 'library'), working: join(temp, 'working') };
const countFile = join(temp, 'count.jsonl'), quitFile = join(temp, 'quit');
mkdirSync(out, { recursive: true });

interface Line { at?: number; host?: string; path?: string; stopped?: string }
const lines = (): Line[] => (existsSync(countFile) ? readFileSync(countFile, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l) as Line) : []);
// Each request that left, counted against the build's budget once.
let spentHere = 0;
function count(): void {
  const leftNow = lines().filter((l) => l.host).length;
  for (; spentHere < leftNow; spentHere++) spend(pkg.recordings);
}

interface Step { name: string; ms: number; asked: number; byHost: Record<string, number>; stopped: number; seen?: unknown; failed?: string }
const report = { id, cap, steps: [] as Step[], library: null as unknown, said: [] as string[] };
let child: ChildProcess | undefined, browser: Browser | undefined;
const printed: string[] = [];

function end(): void {
  if (!child || child.exitCode !== null || child.signalCode !== null || child.pid === undefined) return;
  spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' });
}
process.once('exit', end);
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.once(signal, () => { end(); process.exit(130); });

async function step(page: Page, name: string, fn: () => Promise<unknown>): Promise<void> {
  const before = lines().length, started = Date.now();
  const one: Step = { name, ms: 0, asked: 0, byHost: {}, stopped: 0 };
  try { one.seen = await fn(); } catch (e) { one.failed = e instanceof Error ? e.message : String(e); }
  await sleep(1500);   // (what the step started and is still asking)
  const mine = lines().slice(before);
  one.ms = Date.now() - started;
  one.asked = mine.filter((l) => l.host).length;
  one.stopped = mine.filter((l) => l.stopped).length;
  for (const l of mine) if (l.host) one.byHost[l.host] = (one.byHost[l.host] ?? 0) + 1;
  count();
  await page.screenshot({ path: join(out, `${report.steps.length + 1}-${name}.png`) as `${string}.png` }).catch(() => {});
  report.steps.push(one);
  console.log(`${one.failed ? 'FAIL' : 'ok  '}  ${name}  (${one.asked} asked${one.stopped ? `, ${one.stopped} stopped at the cap` : ''}, ${Math.round(one.ms / 100) / 10} s)`);
  if (one.failed) throw new Error(`${name}: ${one.failed}`);
}

try {
  mkdirSync(dirs.data, { recursive: true });
  writeFileSync(join(dirs.data, 'settings.json'), JSON.stringify({ port: await appPort(), lang: 'en', lan: false }));
  await writeWorking(pkg, dirs.working);
  const debug = await freePort();
  const env: NodeJS.ProcessEnv = { ...process.env, SHIORI_USER_DATA: dirs.data, SHIORI_LIBRARY_DIR: dirs.library, SHIORI_SOURCE_WORKING: dirs.working,
    SHIORI_HIDDEN_QUIT: quitFile, SHIORI_LIVE_ALLOW: allow, SHIORI_LIVE_COUNT: countFile, SHIORI_LIVE_MOST: String(cap) };
  delete env.ELECTRON_RUN_AS_NODE;
  delete env.SHIORI_SOURCE_PACKAGES;
  child = spawn(electron, [`--remote-debugging-port=${debug}`, '-r', join(import.meta.dirname, 'count.cjs'), '-r', hidden, desktop], { env, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
  for (const stream of [child.stdout!, child.stderr!]) {
    stream.setEncoding('utf8');
    stream.on('data', (text: string) => { printed.push(...text.split(/\r?\n/).filter(Boolean)); printed.splice(0, Math.max(0, printed.length - 200)); });
  }
  for (const stop = Date.now() + 60_000; !browser && Date.now() < stop && child.exitCode === null;) {
    browser = await puppeteer.connect({ browserURL: `http://127.0.0.1:${debug}`, defaultViewport: null }).catch(() => undefined);
    if (!browser) await sleep(250);
  }
  if (!browser) throw new Error(`the app didn't come up:\n${printed.slice(-20).join('\n')}`);
  let page: Page | null | undefined;
  for (const stop = Date.now() + 60_000; !page && Date.now() < stop;) {
    page = await browser.targets().find((t) => t.type() === 'page' && /^http:\/\/127\.0\.0\.1:\d+\/library/.test(t.url()))?.page();
    if (!page) await sleep(250);
  }
  if (!page) throw new Error(`its window didn't show the library (${browser.targets().map((t) => t.url()).join(', ')})`);
  const app = page, origin = new URL(app.url()).origin;
  app.on('console', (m) => { if (m.type() === 'error') { report.said.push(m.text().slice(0, 300)); report.said.splice(0, Math.max(0, report.said.length - 40)); } });
  // The app's built-in sources off, as Settings turns them off, before Browse is opened: none of them asks anything.
  await app.evaluate(async () => {
    const { SOURCES } = await import(/* @vite-ignore */ '/app/js/sources/registry.js' as string);
    localStorage.setItem('shiori:browseSourcesOff', JSON.stringify(SOURCES.map((s: { id: string }) => s.id)));
  });

  const grid = () => {
    const cards = [...document.querySelectorAll('.browse-grid .browse-card[data-ref]')];
    const drawn = cards.filter((c) => { const i = c.querySelector('img[src^="blob:"]') as HTMLImageElement | null; return !!i && i.complete && i.naturalWidth > 0; }).length;
    const failed = document.querySelector('.browse-failed, [data-failed], [role="alert"]')?.textContent?.trim().slice(0, 200);
    return cards.length || failed ? { cards: cards.length, covers: drawn, first: cards.slice(0, 4).map((c) => (c.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 70)), ...(failed ? { failed } : {}) } : null;
  };

  await step(app, 'list', async () => {
    await app.goto(`${origin}/browse?${new URLSearchParams({ source: id, list })}`, { waitUntil: 'load' });
    const seen = await settled(app, grid, { what: 'the list' });
    if (!seen!.cards) throw new Error(`no card: ${JSON.stringify(seen)}`);
    return { ...seen, heading: await app.evaluate(() => document.querySelector('h1, .browse-title')?.textContent?.trim().slice(0, 80)) };
  });
  await step(app, 'search', async () => {
    await app.goto(`${origin}/browse?${new URLSearchParams({ source: id, list, q: search })}`, { waitUntil: 'load' });
    const seen = await settled(app, grid, { what: 'the search' });
    if (!seen!.cards) throw new Error(`no card: ${JSON.stringify(seen)}`);
    return seen;
  });
  await step(app, 'item', async () => {
    await app.goto(`${origin}/browse?${new URLSearchParams({ source: id, item: itemRef })}`, { waitUntil: 'load' });
    await until(app, () => !!document.querySelector('.browse-item h1')?.textContent && document.querySelectorAll('.browse-item li[data-ref]').length > 0, null, { what: 'the item and its chapters', timeout: 60_000 });
    return settled(app, () => {
      const view = document.querySelector('.browse-item')!;
      const cover = view.querySelector('img[src^="blob:"]') as HTMLImageElement | null;
      return { title: view.querySelector('h1')?.textContent, chapters: [...view.querySelectorAll('li[data-ref]')].map((li) => ({ ref: li.getAttribute('data-ref'), locked: li.hasAttribute('data-locked'), words: (li.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 80) })).slice(0, 6),
        cover: !!cover && cover.complete && cover.naturalWidth > 0, words: (view.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 400) };
    }, { still: 2500, what: 'the item\'s view' });
  });
  let gid = '';
  await step(app, 'read', async () => {
    await app.click(`li[data-ref="${chapterRef}"] button.browse-chapter`);
    gid = await until(app, () => location.pathname === '/reader' && document.querySelectorAll('#stripView .page-wrap').length > 0 && new URLSearchParams(location.search).get('g'), null, { what: 'the reader', timeout: 60_000 }) as string;
    await until(app, () => (document.querySelector('#stripView .page-wrap[data-page="1"] img') as HTMLImageElement | null)?.naturalWidth! > 0, null, { what: 'page 1 drawn', timeout: 90_000 });
    return settled(app, () => {
      const wraps = [...document.querySelectorAll('#stripView .page-wrap')];
      const drawn = wraps.map((w) => w.querySelector('img') as HTMLImageElement | null).filter((i) => !!i && i.complete && i.naturalWidth > 0) as HTMLImageElement[];
      return { pages: wraps.length, drawn: drawn.length, first: drawn[0] ? [drawn[0].naturalWidth, drawn[0].naturalHeight] : null, title: document.title };
    }, { still: 5000, what: 'the reader\'s pages' }).then(async (seen) => ({ ...seen, stored: await app.evaluate(async (gid) => {
      const { pages } = await import(/* @vite-ignore */ '/app/js/api.js' as string);
      return (await pages.list(gid)).map((p: { pageNum: number; url: string }) => [p.pageNum, p.url]).sort((a: [number, string], b: [number, string]) => a[0] - b[0]);
    }, gid) }));
  });
  await step(app, 'download', async () => {
    await app.goto(`${origin}/browse?${new URLSearchParams({ source: id, item: itemRef })}`, { waitUntil: 'load' });
    const button = `li[data-ref="${chapterRef}"] button.browse-chapter-download`;
    await until(app, (button) => { const b = document.querySelector(button) as HTMLButtonElement | null; return !!b && !b.disabled && !b.classList.contains('invisible'); }, button, { what: 'the chapter\'s Download', timeout: 60_000 });
    await app.evaluate(async () => {
      const w = window as unknown as { __news: unknown[] };
      w.__news = [];
      (await import(/* @vite-ignore */ '/app/js/platform.js' as string)).jobs.subscribe((e: { kind?: string; status?: string }) => { if (e?.kind === 'download' && e.status) w.__news.push({ ...e }); });
    });
    await app.click(button);
    const news = await until(app, () => {
      const news = (window as unknown as { __news: { status: string; done?: number; total?: number; skipped?: number; gid?: unknown; error?: unknown }[] }).__news;
      return news.some((e) => e.status === 'done' || e.status === 'error' || e.status === 'failed') && news.map((e) => [e.status, e.done ?? null, e.total ?? null, e.skipped ?? null, String(e.gid ?? ''), e.error ?? null]);
    }, null, { what: 'the download to end', timeout: 180_000 });
    const held = String(news.at(-1)![4] || gid);
    return { news: news.map((e) => e.slice(0, 4)).filter((e, i, all) => i === 0 || JSON.stringify(e) !== JSON.stringify(all[i - 1])), failed: news.at(-1)![5], ...await app.evaluate(async (gid) => {
      const { galleries, meta, pages } = await import(/* @vite-ignore */ '/app/js/api.js' as string);
      const g = await galleries.get(gid), m = await meta.get(gid), stored = await pages.list(gid);
      return { gid, librarys: !g?.temp, title: g?.title, numPages: m?.numPages, stored: stored.length, keys: stored.map((p: { url: string }) => p.url).slice(0, 3) };
    }, held) };
  });
  // Quit as the tray's Quit does, so what it holds is written; then what the library folder holds.
  await browser.disconnect().catch(() => {});
  const exited = new Promise((resolve) => child!.once('exit', resolve));
  writeFileSync(quitFile, '');
  await Promise.race([exited, sleep(40_000)]);
  const files: [string, number][] = [];
  const walk = (dir: string) => { for (const name of existsSync(dir) ? readdirSync(dir) : []) { const at = join(dir, name), s = statSync(at); if (s.isDirectory()) walk(at); else files.push([at.slice(dirs.library.length + 1).replaceAll('\\', '/'), s.size]); } };
  walk(dirs.library);
  report.library = { files: files.length, bytes: files.reduce((sum, [, size]) => sum + size, 0), some: files.slice(0, 12) };
} catch (e) {
  console.error(e instanceof Error ? e.message : String(e));
  process.exitCode = 1;
} finally {
  await browser?.disconnect().catch(() => {});
  end();
  await sleep(500);
  count();
  const all = lines();
  writeFileSync(join(out, 'report.json'), `${JSON.stringify({ ...report, asked: all.filter((l) => l.host).length, stopped: all.filter((l) => l.stopped).length, printed: process.exitCode ? printed.slice(-30) : undefined }, null, 2)}\n`);
  writeFileSync(join(out, 'asked.jsonl'), all.map((l) => JSON.stringify(l)).join('\n'));
  rmSync(temp, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 });
  console.log(`${all.filter((l) => l.host).length} asked of the site; ${spent(pkg.recordings)} of ${budget(pkg.recordings)} live requests used. Wrote ${join(out, 'report.json')}.`);
}
