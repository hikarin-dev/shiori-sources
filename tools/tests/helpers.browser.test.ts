import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { join } from 'node:path';
import puppeteer, { type Browser, type Page } from 'puppeteer-core';
import { chromePath } from '../replay/run.ts';

// The helpers that read a page need a browser's own parser, so they're tested where sources run: in one.
let browser: Browser;
let page: Page;
type Lib = typeof import('../../lib/index.ts');
const inPage = <T>(work: (lib: Lib) => T): Promise<T> => page.evaluate(`(${work.toString()})(globalThis.lib)`) as Promise<T>;

before(async () => {
  const packed = await build({ entryPoints: [join(import.meta.dirname, '../../lib/index.ts')], bundle: true, write: false, format: 'iife', globalName: 'lib', platform: 'browser', logLevel: 'silent' });
  browser = await puppeteer.launch({ executablePath: chromePath(), headless: true, args: ['--no-first-run', '--disable-extensions', '--host-resolver-rules=MAP * ~NOTFOUND'] });
  page = await browser.newPage();
  await page.addScriptTag({ content: packed.outputFiles[0]!.text });
});
after(() => browser.close());

test('a page is read with the browser\'s own parser: an element, every match, an attribute, none where there is none', async () => {
  const got = await inPage((lib) => {
    const doc = lib.parse('<main><h1 class="t">A &amp; B</h1><a href="/x" title=" ">one</a><a href="/y">two</a><script>var x = 1</script></main>');
    return {
      title: lib.plain(lib.first(doc, 'h1.t')), links: lib.all(doc, 'a').map((a) => lib.attr(a, 'href')), blank: lib.attr(lib.first(doc, 'a'), 'title'),
      missing: [lib.first(doc, '.none') === null, lib.all(null, 'a').length, lib.attr(null, 'href'), lib.plain(lib.first(doc, '.none'))], body: lib.plain(lib.first(doc, 'main')),
    };
  });
  assert.deepEqual(got, { title: 'A & B', links: ['/x', '/y'], missing: [true, 0, null, null], body: 'A & B\nonetwo' });
});

test('S2.3 markup is read as text: entities, line breaks and paragraphs, and nothing of a script', async () => {
  const got = await inPage((lib) => [
    lib.plain('First line<br>second &lt;b&gt; &#39;quoted&#39;<p>A paragraph.</p><p>Another, with <i>emphasis</i>.</p>'),
    lib.plain('<ul><li>one</li><li>two</li></ul>'),
    lib.plain('no tags &amp; one entity\nits own line break'),
    lib.plain('<p> </p>') ?? null, lib.plain('N/A') ?? null,
  ]);
  assert.deepEqual(got, ['First line\nsecond <b> \'quoted\'\n\nA paragraph.\n\nAnother, with emphasis.', 'one\ntwo', 'no tags & one entity\nits own line break', null, null]);
});

test('an address is read against its page as an https address', async () => {
  const got = await inPage((lib) => [lib.absolute('/a?b=1', 'https://example.org/x/y'), lib.absolute('//img.example.org/1.png', 'https://example.org/'), lib.absolute('http://example.org/a', 'https://example.org/'), lib.absolute('javascript:void(0)', 'https://example.org/') ?? null, lib.absolute('', 'https://example.org/') ?? null]);
  assert.deepEqual(got, ['https://example.org/a?b=1', 'https://img.example.org/1.png', 'https://example.org/a', null, null]);
});
