// tools/build.ts — the scripts a run needs, packed with esbuild: the frame's boot script (the library's own
// file), a package's source as the one script a frame runs, its page script as a site's page runs it, the
// tester's page and the development start's.
import { build } from 'esbuild';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';

const tools = import.meta.dirname;
export const ROOT = resolve(tools, '..');

async function pack(entry: string | { contents: string; resolveDir: string }, more: { globalName?: string; footer?: string } = {}): Promise<string> {
  const result = await build({
    ...(typeof entry === 'string' ? { entryPoints: [entry] } : { stdin: { ...entry, loader: 'ts' as const, sourcefile: 'entry.ts' } }),
    bundle: true, write: false, format: 'iife', platform: 'browser', target: 'es2022', legalComments: 'none', logLevel: 'silent',
    ...(more.globalName ? { globalName: more.globalName } : {}), ...(more.footer ? { footer: { js: more.footer } } : {}),
  });
  return result.outputFiles[0]!.text;
}

/** The first script of a source's frame. */
export const bootScript = (): Promise<string> => pack(resolve(ROOT, '../src/sources/frame/boot.ts'));
/** The first script of a source's code on its site's page. */
export const captureBootScript = (): Promise<string> => pack(resolve(ROOT, '../src/sources/capture/boot.ts'));
/** The tester's page. */
export const pageScript = (): Promise<string> => pack(resolve(tools, 'replay/page.ts'));
/** The tools' page in the development start's runner. */
export const runnerScript = (): Promise<string> => pack(resolve(tools, 'runner/page.ts'));

/**
 * A package's code as the one script a frame runs: the source's module with the helpers it uses, leaving its
 * `open` at `source`. A site of a family is its family's module, with the calls its own `site.ts` replaces.
 */
export function sourceScript(dir: string, family?: string): Promise<string> {
  const own = (file: string) => existsSync(join(dir, file));
  const from = family ? sharedFile(family, 'source.ts') : '';
  const contents = !family ? "export { default } from './source.ts';"
    : own('site.ts') ? `import family from ${from};\nimport site from './site.ts';\nexport default (h, s) => { const calls = family(h, s); return { ...calls, ...site(h, s, calls) }; };`
      : `export { default } from ${from};`;
  return pack({ contents, resolveDir: dir }, { globalName: '__source', footer: 'globalThis.source = __source.default;' });
}
const sharedFile = (family: string, file: string) => JSON.stringify(join(ROOT, 'families', family, file).replace(/\\/g, '/'));

/**
 * A package's `capture.ts` as the one script a host puts in its site's pages, leaving `__capture`: the module, and the
 * source's (its family's, for a site of one), for what an address is the page of (`reads`). A site of a family with none takes its family's. Null where
 * neither has one.
 */
export function captureScriptOf(dir: string, family?: string): Promise<string> | null {
  const from = existsSync(join(dir, 'capture.ts')) ? "'./capture.ts'"
    : family && existsSync(join(ROOT, 'families', family, 'capture.ts')) ? sharedFile(family, 'capture.ts') : null;
  const source = family ? sharedFile(family, 'source.ts') : "'./source.ts'";
  return from ? pack({ contents: `export { default as capture } from ${from};\nexport { default as source } from ${source};`, resolveDir: dir }, { globalName: '__capture' }) : null;
}

/**
 * A package's `page.ts` as the one script a host puts in a site's page: the module with the helpers it uses, leaving
 * its exports at `__page`, where the host takes the function a page's `run` names. A site of a family with no
 * `page.ts` of its own takes its family's. Null where neither has one.
 */
export function pageScriptOf(dir: string, family?: string): Promise<string> | null {
  const own = join(dir, 'page.ts'), shared = family ? join(ROOT, 'families', family, 'page.ts') : null;
  const entry = existsSync(own) ? own : shared && existsSync(shared) ? shared : null;
  return entry ? pack(entry, { globalName: '__page' }) : null;
}
