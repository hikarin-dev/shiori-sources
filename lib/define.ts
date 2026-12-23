// define.ts — what a source's module starts from: the identity functions that give `source.ts` and `site.ts`
// their types, and `fail`, the one way a source gives up on a call with a code (traffic.md, Errors).
import type { Code, Open, OpenCapture, OpenSite } from './host.ts';

/** `source.ts`'s default export: `export default defineSource((h, site) => ({ list, item, pages, derive }))`. */
export const defineSource = (open: Open): Open => open;

/** `site.ts`'s default export, for a site of a family: answers only the calls it replaces. */
export const defineSite = (open: OpenSite): OpenSite => open;

/** `capture.ts`'s default export: what the site's own pages show (spec/capture.md). */
export const defineCapture = (open: OpenCapture): OpenCapture => open;

/** Throws an Error carrying `code`. The library reads `code` off whatever a source throws; a plain Error
 *  keeps the helpers free of the host half's classes. */
export function fail(code: Code, message?: string): never {
  throw Object.assign(new Error(message ?? code), { code });
}
