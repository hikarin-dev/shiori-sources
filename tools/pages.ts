// tools/pages.ts — a package's `capture.ts` against pages of its site (spec/capture.md, How it's proved). Each case is
// `cases/pages/<name>.json`: the page's address, what besides the reader's pictures its snapshot keeps, and what
// `capture.ts` must say of it. The snapshot is the site's page cut down to that (replay/look.ts), kept beside the
// recordings: `recordings/<id>/pages/<name>.html`. `look` takes it from the site once; `check` reads it, at the page's
// own address, in a browser nothing leaves.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import puppeteer from 'puppeteer-core';
import { build } from 'esbuild';
import { captureBootScript, captureScriptOf } from './build.ts';
import type { Manifest } from './host.ts';
import { chromePath } from './replay/run.ts';
import type { PageCase, PageSeen } from './replay/shapes.ts';
import type { Package } from './store.ts';

const casesIn = (pkg: Pick<Package, 'dir'>) => join(pkg.dir, 'cases/pages');
export const snapshotOf = (pkg: Pick<Package, 'recordings'>, name: string) => join(pkg.recordings, 'pages', `${name}.html`);

export function readPageCases(pkg: Pick<Package, 'dir'>): PageCase[] {
  const dir = casesIn(pkg);
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((file) => file.endsWith('.json')).sort().map((file) => ({ ...(JSON.parse(readFileSync(join(dir, file), 'utf8')) as Omit<PageCase, 'name'>), name: file.slice(0, -5) }));
}
export function writePageCase(pkg: Pick<Package, 'dir'>, { name, ...rest }: PageCase): void {
  mkdirSync(casesIn(pkg), { recursive: true });
  writeFileSync(join(casesIn(pkg), `${name}.json`), `${JSON.stringify(rest, null, 2)}\n`);
}
export function writeSnapshot(pkg: Pick<Package, 'recordings'>, name: string, html: string): void {
  mkdirSync(join(pkg.recordings, 'pages'), { recursive: true });
  writeFileSync(snapshotOf(pkg, name), html);
}

/** The script that puts `capture.ts` in a page and asks it, as one text: `shioriLook` is left there. Null where the package has none. */
export async function lookScript(pkg: Pick<Package, 'dir' | 'family'> & { manifest: Manifest }): Promise<string | null> {
  const own = await captureScriptOf(pkg.dir, pkg.family);
  if (own === null) return null;
  const look = await build({ entryPoints: [join(import.meta.dirname, 'replay/look.ts')], bundle: true, write: false, format: 'iife', platform: 'browser', target: 'es2022', logLevel: 'silent' });
  const { home, refs, site } = pkg.manifest;
  const event = 'tester';
  return `${await captureBootScript()}\n${own}\n;serveCapture(__capture, ${JSON.stringify({ event, manifest: { home, refs, ...(site ? { site } : {}) } })});\n${look.outputFiles[0]!.text}\n;shioriLook.start(${JSON.stringify(event)});`;
}

/** What `capture.ts` says of each case's snapshot. One with none yet is left out. */
export async function readSnapshots(pkg: Package, cases: PageCase[] = readPageCases(pkg)): Promise<Map<string, PageSeen>> {
  const out = new Map<string, PageSeen>();
  const there = cases.filter((c) => existsSync(snapshotOf(pkg, c.name)));
  const script = there.length ? await lookScript(pkg) : null;
  if (script === null) return out;
  const browser = await puppeteer.launch({ executablePath: chromePath(), headless: true, args: ['--no-first-run', '--no-default-browser-check', '--disable-extensions', '--host-resolver-rules=MAP * ~NOTFOUND'] });
  try {
    await Promise.all(there.map(async (c) => {
      const page = await browser.newPage();
      await page.setRequestInterception(true);
      page.on('request', (request) => {
        if (!request.isNavigationRequest() || request.frame() !== page.mainFrame()) { void request.abort(); return; }
        void request.respond({ status: 200, contentType: 'text/html; charset=utf-8', headers: { 'content-security-policy': "default-src 'none'" }, body: readFileSync(snapshotOf(pkg, c.name)) });
      });
      await page.goto(c.address, { waitUntil: 'domcontentloaded' });
      await page.evaluate(script);
      out.set(c.name, await page.evaluate(() => (globalThis as unknown as { shioriLook: { seen(): unknown } }).shioriLook.seen()) as PageSeen);
      await page.close();
    }));
  } finally { await browser.close(); }
  return out;
}

/**
 * What `read` keeps of a page: its markup, its words and the requests its scripts made, all of it, once it has loaded and what it is to press is pressed (runner/look.ts: a site's
 * filters are often made only as they're opened), and stands as it was a moment before.
 */
const FILLS = 3000;   // how long after its load a page that fills itself is given
export const WHOLE = `globalThis.shioriLook = {
  seen: () => (document.readyState === 'complete' && performance.now() - performance.getEntriesByType('navigation')[0].loadEventEnd > ${FILLS} ? { open: null, pages: [], listed: [{ ref: String(document.documentElement.outerHTML.length) }] } : null),
  cut: () => JSON.stringify({ html: document.documentElement.outerHTML, words: document.body?.innerText ?? '',
    // (What its scripts asked for, each once. A long value that is no id may be a token: it stays out.)
    asked: [...new Set(performance.getEntriesByType('resource').filter((one) => ['fetch', 'xmlhttprequest'].includes(one.initiatorType)).map((one) => one.name.replace(/(=)(?![0-9a-f-]{36}(?:&|$))[^&]{40,}/g, '$1…')))] }),
};`;
