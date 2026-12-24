// The lint against small made-up packages written to a temporary folder: each rule broken once and kept once.
// Every title starts with the point it proves.
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { lintPackage, lintSite, type LintFinding } from '../lint.ts';

const roots: string[] = [];
after(() => { for (const root of roots) rmSync(root, { recursive: true, force: true }); });

const REFERENCE = 'https://example.org/reference/client';
const manifest = (more: Record<string, unknown> = {}) => JSON.stringify({
  spec: '1.0', id: 'sample', name: 'Sample', home: 'https://example.org/', kind: 'works', adult: false, languages: ['en'],
  hosts: ['example.org'], pace: { interval: 1000, basis: { from: 'reference', url: REFERENCE } }, lists: ['latest'], refs: { item: {} },
  gives: [], settings: [{ id: 'key', name: 'Key', kind: 'secret' }, { id: 'quality', name: 'Quality', kind: 'toggle', default: true }],
  ...more,
}, null, 2);

/** A source that keeps every rule. `inside` goes into `list`, `outside` before the module's export. */
const source = (inside = '', outside = '') => `import { defineSource, fail, type Json } from '../../lib/index.ts';
${outside}
export default defineSource((h) => {
  const { fetch } = h;
  return {
    list: async (kind: string) => {
      ${inside}
      const { json } = await fetch(\`https://example.org/list/\${kind}\`, { as: 'json', headers: { accept: 'application/json', range: 'bytes=0-9' } });
      return { items: json as never, next: null };
    },
    item: async (ref: string) => ({ ref, title: String(await h.setting('quality')) }),
    pages: async () => fail('not-found'),
    derive: (kept: Json) => ({ ref: String(kept), title: new DOMParser().parseFromString('<b>x</b>', 'text/html').body.textContent ?? '' }),
  };
});
`;
const NOTES = `# sample

## References

- A reader's client for the site: ${REFERENCE}
- The site's own help pages
  (https://example.org/help)

## What's odd

- Nothing yet.
`;

/** Writes a package (null leaves a file out; a name ending "/" is a folder) and answers its folder. */
function make(files: Record<string, string | null> = {}, at = 'packages/sample', more: Record<string, string> = {}): string {
  const root = mkdtempSync(join(tmpdir(), 'lint-'));
  roots.push(root);
  const all: Record<string, string | null> = { 'manifest.json': manifest(), 'source.ts': source(), 'options.json': '{}', 'NOTES.md': NOTES, 'cases/': '', ...files };
  for (const [name, text] of Object.entries(all)) {
    if (text === null) continue;
    const file = join(root, at, name);
    if (name.endsWith('/')) mkdirSync(file, { recursive: true });
    else { mkdirSync(dirname(file), { recursive: true }); writeFileSync(file, text); }
  }
  for (const [name, text] of Object.entries(more)) { mkdirSync(dirname(join(root, name)), { recursive: true }); writeFileSync(join(root, name), text); }
  return join(root, at);
}
const of = (found: LintFinding[], point: string) => found.filter((f) => f.point === point);
const lintSource = (inside: string, outside = '') => lintPackage(make({ 'source.ts': source(inside, outside) }));

test('S1.2 S1.3 S1.5 S4.1 S4.2 S4.5 S5.2 S7.3 a package that keeps every rule has no finding', () => {
  assert.deepEqual(lintPackage(make()), []);
});

test('S1.2 a file the spec does not name is a finding, and so is a capture.ts with no default export of its open', () => {
  const found = of(lintPackage(make({ 'extra.ts': 'export {};', 'capture.ts': 'export {};', 'live.json': '{}', 'bench.json': '{}' })), 'S1.2');
  assert.deepEqual(found.map((f) => f.file).sort(), ['capture.ts', 'extra.ts']);
  assert.match(found.find((f) => f.file === 'capture.ts')!.says, /defineCapture/);
});

test('S1.2 a package lacking its manifest, its source, its cases or its notes is a finding for each', () => {
  const found = lintPackage(make({ 'manifest.json': null, 'source.ts': null, 'cases/': null, 'options.json': null, 'NOTES.md': null }));
  assert.deepEqual(of(found, 'S1.2').map((f) => f.file).sort(), ['NOTES.md', 'cases/', 'manifest.json', 'options.json', 'source.ts']);
  assert.equal(of(found, 'S1.5').length, 1);
  assert.match(of(lintPackage(make({ 'cases/': null, cases: '' })), 'S1.2')[0]!.says, /is a folder/);
});

test('S1.2 a manifest that is not strict JSON is a finding', () => {
  const found = of(lintPackage(make({ 'manifest.json': '{ spec: "1.0", }' })), 'S1.2');
  assert.equal(found[0]?.file, 'manifest.json');
  assert.match(found[0]!.says, /strict JSON/);
});

test('S1.2 source.ts exports its open by default; one without is a finding', () => {
  const found = of(lintPackage(make({ 'source.ts': "import { fail } from '../../lib/index.ts';\nexport const list = () => fail('changed');\n" })), 'S1.2');
  assert.match(found[0]!.says, /default export/);
  assert.deepEqual(of(lintPackage(make({ 'source.ts': 'export default function open() { return {}; }\n' })), 'S1.2'), []);
});

test('S1.2 source.ts is one module that imports only the helpers', () => {
  const found = of(lintSource('', "import { more } from './more.ts';\nimport { other } from '../other/source.ts';"), 'S1.2');
  assert.equal(found.length, 2);
  assert.match(found[0]!.says, /one module/);
});

test('S1.2 code Node cannot run as it stands is a finding', () => {
  const found = of(lintSource('', 'enum Kind { A, B }'), 'S1.2');
  assert.equal(found.length, 1);
  assert.match(found[0]!.says, /can't be read/);
});

test('S1.2 page.ts is there only for a manifest whose pages run a function, and needed there', () => {
  assert.match(of(lintPackage(make({ 'page.ts': 'export {};' })), 'S1.2')[0]!.says, /pages that run a function/);
  const pages = [{ name: 'reader', url: 'https://example.org/', run: 'serve', routes: ['list'] }];
  const found = of(lintPackage(make({ 'manifest.json': manifest({ pages }) })), 'S1.2');
  assert.deepEqual(found.map((f) => f.file), ['page.ts']);
});

test('S1.2 S1.5 what the scaffold left to fill is a finding in each file that holds it', () => {
  const found = lintPackage(make({ 'manifest.json': manifest({ name: 'TODO(scaffold): its name' }), 'NOTES.md': `${NOTES}\n- TODO(scaffold): more\n` }));
  assert.deepEqual(found.map((f) => `${f.point} ${f.file}`).sort(), ['S1.2 manifest.json', 'S1.5 NOTES.md']);
});

test('S1.3 timers, storage, a host\'s API and a run-time import are findings', () => {
  const found = of(lintSource("setTimeout(() => {}, 9); localStorage.getItem('x'); chrome.runtime; await import('./x.ts');", "import { readFileSync } from 'node:fs';"), 'S1.3');
  assert.deepEqual(found.map((f) => f.says.match(/"[^"]+"/)?.[0] ?? 'import').sort(), ['"chrome"', '"localStorage"', '"node:fs"', '"setTimeout"', 'import']);
});

test('S1.3 a name the source declares itself is its own, not a global', () => {
  assert.deepEqual(lintSource('const setTimeout = (n: number) => n; const open = 1; setTimeout(open);'), []);
});

test('S4.1 a global fetch, a request object or the global object is a finding; h.fetch and its destructured name are not', () => {
  const found = of(lintSource("await globalThis.fetch('https://example.org/'); new XMLHttpRequest(); fetch;"), 'S4.1');
  assert.deepEqual(found.map((f) => f.says.match(/"([^"]+)"/)![1]), ['globalThis', 'XMLHttpRequest']);
  const bare = of(lintPackage(make({ 'source.ts': source().replace('const { fetch } = h;', '') })), 'S4.1');
  assert.equal(bare.length, 1);
  assert.match(bare[0]!.says, /"fetch" sends/);
});

test('S4.2 a header beyond accept, x-requested-with and range is a finding, and so are headers the lint can\'t read', () => {
  const found = of(lintSource("await h.fetch('https://example.org/', { headers: { referer: 'https://example.org/', 'User-Agent': 'x' } }); const hs = {}; await h.fetch('https://example.org/', { headers: hs });"), 'S4.2');
  assert.equal(found.length, 3);
  assert.match(found[0]!.says, /"referer"/);
  assert.match(found[2]!.says, /written out/);
  assert.deepEqual(of(lintSource("await h.fetch('https://example.org/', { headers: { 'X-Requested-With': 'XMLHttpRequest' } });"), 'S4.2'), []);
});

test('S4.5 eval, new Function and reaching a constructor are findings; JSON.parse is not', () => {
  const found = of(lintSource("eval('1'); new Function('return 1'); (() => 0).constructor('return 1');"), 'S4.5');
  assert.equal(found.length, 3);
  assert.deepEqual(of(lintSource("JSON.parse('{}');"), 'S4.5'), []);
});

const PAGES = [{ name: 'reader', url: 'https://example.org/', run: 'serve', routes: ['list', 'item'] }];
const PAGE = `// The reader's page: asks the site's own client.
export async function serve(route: string, value: unknown) {
  const client = (window as any).siteClient;
  switch (route) {
    case 'list': return client.list(value);
    case 'item': return client.item(value);
    default: throw new Error('no such route');
  }
}
`;
const page = (code: string) => lintPackage(make({ 'manifest.json': manifest({ pages: PAGES }), 'page.ts': code }));

test('S5.1 page.ts that exports the function its page runs and serves just the routes listed has no finding', () => {
  assert.deepEqual(page(PAGE), []);
});

test('S5.1 page.ts that misses its function, a route, or serves a route not listed is a finding', () => {
  const found = of(page(PAGE.replace('serve', 'answer').replace("case 'item'", "case 'search'")), 'S5.1');
  assert.deepEqual(found.map((f) => f.says.match(/"([^"]+)"/)![1]).sort(), ['answer', 'item', 'search', 'serve']);
});

test('S5.1 page.ts that listens to or posts on the page\'s own messages is a finding', () => {
  const found = of(page(`${PAGE}addEventListener('message', () => {});\nwindow.postMessage('x', '*');\n`), 'S5.1');
  assert.equal(found.length, 2);
});

test('S1.3 S4.1 page.ts may use the site\'s page and client, and still never a request, a timer or storage of its own', () => {
  assert.deepEqual(page(`${PAGE}document.title; location.href;\n`), []);
  const found = page(`${PAGE}window.fetch('https://example.org/'); setTimeout(() => {}, 1); window.localStorage;\n`);
  assert.deepEqual(of(found, 'S4.1').length, 1);
  assert.deepEqual(of(found, 'S1.3').length, 3);
  assert.equal(of(lintSource('document.title;'), 'S4.1').length, 1);
});

test('S1.3 page.ts may read the site\'s own storage, and never write it; a source reads none', () => {
  const reads = "localStorage.getItem('clearance'); window.sessionStorage.getItem('a'); localStorage.key(0); window['localStorage'].length;\n";
  assert.deepEqual(page(`${PAGE}${reads}`), [], 'getItem, key and length, by its name or the window\'s');
  const writes = "localStorage.setItem('a', 'b'); window.localStorage.removeItem('a'); sessionStorage.clear(); localStorage.a = 'b'; const s = localStorage; indexedDB.open('x');\n";
  const found = of(page(`${PAGE}${writes}`), 'S1.3');
  assert.equal(found.length, 6);
  assert.equal(found.filter((f) => /never writes it/.test(f.says)).length, 5, 'indexedDB is the page\'s own keeping, as before');
  assert.equal(of(lintSource("localStorage.getItem('a');"), 'S1.3').length, 1, 'the source itself keeps S1.3 whole');
});

test('S5.2 crypto.subtle, a long table of numbers, text like a key and dense bit work are flagged for review', () => {
  const table = `const TABLE = [${Array.from({ length: 40 }, (_, i) => (i * 7919) % 256).join(', ')}];`;
  const bits = `const mix = (a: number, b: number) => ${Array.from({ length: 13 }, () => '((a << 3) ^ b)').join(' | ')};`;
  const found = lintSource("await crypto.subtle.digest('SHA-256', new Uint8Array(1)); const k = 'q8Ld2kXv9PzR4mWn7TbY1cHs';", `${table}\n${bits}`);
  const review = of(found, 'S5.2');
  assert.equal(review.length, 4);
  assert.ok(review.every((f) => f.review === true));
  assert.deepEqual(found.filter((f) => !f.review), []);
});

test('S5.2 short tables, a few bit operations, addresses and ordinary words are not flagged', () => {
  const found = lintSource("const t = [1, 2, 3, 4]; const n = (1 << 4) | 2; const u = 'https://example.org/api/v2/GalleryList?page=12'; const w = 'gallery-thumbnail-container-2x'; const id = 'abc123';");
  assert.deepEqual(of(found, 'S5.2'), []);
});

test('S7.3 a cookie, a secret setting, a credential header or field, or a key in an address is a finding', () => {
  const found = of(lintSource(`await h.setting('key');
    await h.fetch('https://example.org/', { method: 'POST', form: { password: 'x' }, headers: { authorization: 'x' } });
    await h.fetch('https://example.org/api?api_key=1');
    const q = new URLSearchParams(); q.set('access_token', 'x');`), 'S7.3');
  assert.equal(found.length, 5);
  assert.equal(of(page(`${PAGE}document.cookie;\n`), 'S7.3').length, 1);
  assert.deepEqual(of(lintSource("await h.setting('quality'); new URLSearchParams().set('page', '2');"), 'S7.3'), []);
});

test('S1.5 notes without a References heading, a reference without its address, or missing the pace\'s basis are findings', () => {
  assert.match(of(lintPackage(make({ 'NOTES.md': '# sample\n\nRead the site.\n' })), 'S1.5')[0]!.says, /References/);
  const found = of(lintPackage(make({ 'NOTES.md': '# sample\n\n## References\n\n- A forum thread, somewhere\n\n## What\'s odd\n' })), 'S1.5');
  assert.equal(found.length, 2);
  assert.equal(found[0]!.line, 5);
  assert.match(found[1]!.says, /basis of its pace/);
});

const FAMILY = JSON.stringify({ spec: '1.0', kind: 'works', adult: false, languages: ['en'], pace: { basis: { from: 'default' } }, lists: ['latest'], refs: { item: {} }, gives: [] });
const SITE = JSON.stringify({ id: 'sample', name: 'Sample', home: 'https://example.org/', hosts: ['example.org'], family: 'kin', site: { path: '/list' } });

test('S1.2 a family\'s folder holds family.json, its source and its cases', () => {
  const dir = make({ 'manifest.json': null, 'options.json': null, 'family.json': FAMILY, 'NOTES.md': '# kin\n\n## References\n\n- Its docs: https://example.org/docs\n' }, 'families/kin');
  assert.deepEqual(lintPackage(dir), []);
  const bare = make({ 'manifest.json': null, 'options.json': null, 'family.json': FAMILY, 'NOTES.md': null, 'source.ts': null, 'live.json': '{}' }, 'families/kin');
  assert.deepEqual(lintPackage(bare).map((f) => `${f.point} ${f.file}`).sort(), ['S1.2 live.json', 'S1.2 source.ts']);
});

test('S1.2 a site of a family is a manifest, with site.ts only where it needs one and no source.ts of its own', () => {
  const kin = { 'families/kin/family.json': FAMILY };
  const site = "import { defineSite } from '../../lib/index.ts';\nexport default defineSite(() => ({}));\n";
  assert.deepEqual(lintPackage(make({ 'manifest.json': SITE, 'source.ts': null, 'cases/': null, 'site.ts': site }, 'packages/sample', kin)), []);
  const found = of(lintPackage(make({ 'manifest.json': SITE }, 'packages/sample', kin)), 'S1.2');
  assert.deepEqual(found.map((f) => f.file), ['source.ts']);
  assert.match(of(lintPackage(make({ 'manifest.json': SITE, 'source.ts': null })), 'S1.2')[0]!.says, /families\/kin\/family\.json/);
  assert.match(of(lintPackage(make({ 'manifest.json': SITE, 'source.ts': null, 'site.ts': 'export default {};' }, 'packages/sample', kin)), 'S1.2')[0]!.says, /defineSite/);
});

test('S1.3 a site is held to its family\'s code: linting the site lints its family\'s folder too', () => {
  const kin = { 'families/kin/family.json': FAMILY, 'families/kin/source.ts': source('', 'export const send = () => new XMLHttpRequest();'),'families/kin/cases/a.json': '{}' };
  const dir = make({ 'manifest.json': SITE, 'source.ts': null, 'cases/': null }, 'packages/sample', kin);
  assert.deepEqual(lintPackage(dir), [], 'the package\'s own files keep every rule');
  const found = of(lintSite(dir), 'S1.3');
  assert.ok(found.length && found.every((f) => f.file === '../../families/kin/source.ts'), 'its family\'s source reaches for a way to send, named from the package');
});

test('S1.3 capture.ts reads the site\'s page, and does nothing else there', () => {
  const capture = (body: string) => `import { defineCapture } from '../../lib/index.ts';\nexport default defineCapture((at) => ({ pictures: 'img', page: (img) => { ${body} return null; } }));\n`;
  assert.deepEqual(lintPackage(make({ 'capture.ts': capture('if (location.pathname === "/read") return Number(document.title) || img.dataset.n?.length || 1;') })), []);
  for (const body of ['fetch("https://example.org");', 'setTimeout(() => {}, 1);', 'localStorage.getItem("a");', 'window.localStorage.getItem("a");', 'document.addEventListener("click", () => {});', 'window.postMessage("a");', 'new Image();']) {
    assert.ok(of(lintPackage(make({ 'capture.ts': capture(body) })), 'S1.3').length, body);
  }
  assert.ok(of(lintPackage(make({ 'capture.ts': capture('String(document.cookie);') })), 'S7.3').length);
});
