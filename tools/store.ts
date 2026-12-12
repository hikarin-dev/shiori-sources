// tools/store.ts — what's on disk: a package's manifest and cases, and the recordings kept by request (and by
// exchange with a site page), apart from the code that asked (tester.md). A picture is never kept: its stand-in
// is, of the same type and size.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './build.ts';
import { headerSize } from '../../app/js/page-size.js';
import { EXT, declaredHosts, pictureType, withFamily, type Json, type Manifest, type PictureType } from './host.ts';
import { exchangeKey, requestKey, type Case, type Exchange, type Loaded, type LoadedExchange, type Recording } from './replay/shapes.ts';

/** A package as its author wrote it, and the folder its recordings are kept in. */
export interface Package { id: string; dir: string; manifest: Manifest; family?: string; cases: Case[]; recordings: string }

const json = (file: string): unknown => JSON.parse(readFileSync(file, 'utf8'));
const write = (file: string, value: unknown) => writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`);
export const packageDir = (id: string) => join(ROOT, 'packages', id);
export const recordingsDir = (id: string) => join(ROOT, 'recordings', id);

/** Live requests for a build of a source (tester.md, The budget of live requests). The number is this repository's, and only the owner changes it. */
export const LIVE_REQUESTS = 60;
const grantedFile = (dir: string) => join(dir, 'granted.json');
/**
 * A build's budget: the number, and what the owner has granted this build above it (`granted.json` beside its
 * recordings, `dir`: how many, the day, what for). A grant is written on the owner's word alone.
 */
export const budget = (dir: string): number => LIVE_REQUESTS + (existsSync(grantedFile(dir)) ? (json(grantedFile(dir)) as { granted: number }).granted : 0);
const spentFile = (dir: string) => join(dir, 'spent.json');
/** How many of the build's live requests are used, kept beside its recordings (`dir`). */
export const spent = (dir: string): number => (existsSync(spentFile(dir)) ? (json(spentFile(dir)) as { spent: number }).spent : 0);
/** Counts one more live request, at once, so a run that stops halfway has counted what it asked. */
export function spend(dir: string): void {
  mkdirSync(dir, { recursive: true });
  write(spentFile(dir), { spent: spent(dir) + 1 });
}

// The headers the library reads of any answer, whatever its host.
const READ = ['content-type', 'content-length', 'content-range', 'last-modified', 'retry-after', 'location'];
/** The headers kept of an answer from `url`: what the library reads, and what its host's rule lets the source read. */
export function keptHeaders(manifest: Manifest, url: string): string[] {
  const signs = (manifest.signs ?? []).flatMap((s) => [s.header, typeof s.wait === 'object' ? s.wait.header : undefined]);
  const holds = [...manifest.buckets ?? [], ...manifest.auth?.buckets ?? []].flatMap((b) => (b.hold ? [b.hold.remaining, b.hold.resume] : []));
  const sees = declaredHosts(manifest.hosts).ruleFor(new URL(url))?.sees ?? [];
  return [...READ, ...signs, ...holds, ...sees].filter((h): h is string => !!h).map((h) => h.toLowerCase());
}

/** A package as its author wrote it. A site of a family gets its family's fields (package.md, Families). */
export function readPackage(id: string): Package {
  const dir = packageDir(id);
  if (!existsSync(join(dir, 'manifest.json'))) throw new Error(`there is no package "${id}"`);
  const own = json(join(dir, 'manifest.json')) as Record<string, Json>;
  const family = typeof own.family === 'string' ? own.family : undefined;
  const manifest = (family ? withFamily(own, json(join(ROOT, 'families', family, 'family.json')) as Record<string, Json>) : own) as unknown as Manifest;
  return { id, dir, manifest, ...(family ? { family } : {}), cases: readCases(join(dir, 'cases')), recordings: recordingsDir(id) };
}
/** A case's own file is `<name>.json`; the answer it must give is beside it, named by its `gives`. */
export function readCases(dir: string): Case[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((file) => file.endsWith('.json') && !file.endsWith('.answer.json')).sort()
    .map((file) => ({ ...(json(join(dir, file)) as Omit<Case, 'name'>), name: file.slice(0, -5) }));
}
export function writeCase(dir: string, c: Case): void {
  const { name, ...rest } = c;
  write(join(dir, `${name}.json`), rest);
}
export const readAnswer = (dir: string, file: string): Json => json(join(dir, file)) as Json;
export const writeAnswer = (dir: string, file: string, value: Json): void => write(join(dir, file), value);

/** The recordings of requests in `dir` (a package's `recordings`). */
export function readRecordings(dir: string): Loaded[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((file) => file.endsWith('.recording.json')).sort().map((file) => {
    const recording = json(join(dir, file)) as Recording;
    return { ...recording, name: file.slice(0, -'.recording.json'.length), bytes: readFileSync(join(dir, recording.answer.body)).toString('base64') };
  });
}
/** The recorded exchanges with site pages in `dir`: each one file, `<name>.exchange.json`. */
export function readExchanges(dir: string): LoadedExchange[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((file) => file.endsWith('.exchange.json')).sort()
    .map((file) => ({ ...(json(join(dir, file)) as Exchange), name: file.slice(0, -'.exchange.json'.length) }));
}

const words = (text: string) => text.replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '');
const hash8 = (text: string) => createHash('sha256').update(text).digest('hex').slice(0, 8);
/** A recording's name: what it asked, readable, and a few characters of its request's hash. */
export function nameOf(request: { method: string; url: string; body?: string; headers?: Record<string, string> }): string {
  const url = new URL(request.url);
  return `${request.method.toLowerCase()}-${words(`${url.hostname}${url.pathname}`).slice(0, 60)}-${hash8(requestKey(request))}`;
}
/** An exchange's name, the same way: the page and the route, and a few characters of the hash of what was sent. */
export const exchangeName = (e: Exchange['exchange']): string => `page-${words(`${e.page}-${e.route}`).slice(0, 60)}-${hash8(exchangeKey(e))}`;

const TEXT_EXT: [RegExp, string][] = [[/json/, 'json'], [/html/, 'html'], [/xml/, 'xml'], [/javascript/, 'js'], [/^text\//, 'txt']];
/**
 * Writes one recording. A picture's bytes are dropped here and its stand-in kept. Of the answer's headers
 * only `keep` are kept: the ones the library or the source reads. Cookies and the rest never reach the disk.
 * `signedIn`: it was asked for a case that runs signed in.
 */
export function writeRecording(dir: string, request: Recording['request'], answer: { status: number; url: string; headers: Record<string, string>; bytes: Uint8Array }, keep: string[], signedIn = false): Loaded {
  mkdirSync(dir, { recursive: true });
  const name = nameOf(request);
  const picture = pictureType(answer.bytes);
  const type = answer.headers['content-type'] ?? '';
  const ext = picture ? EXT[picture] : TEXT_EXT.find(([match]) => match.test(type))?.[1] ?? 'bin';
  const headers = Object.fromEntries(keep.filter((h) => answer.headers[h] !== undefined).map((h) => [h, answer.headers[h]!]));
  const recording: Recording = { request, answer: { status: answer.status, url: answer.url, headers, body: `${name}.${ext}` }, at: new Date().toISOString(), ...(signedIn ? { signedIn: true as const } : {}) };
  writeFileSync(join(dir, recording.answer.body), answer.bytes);
  write(join(dir, `${name}.recording.json`), recording);
  return { ...recording, name, bytes: Buffer.from(answer.bytes).toString('base64') };
}
/** Writes one exchange with a site page, into `dir`. */
export function writeExchange(dir: string, exchange: Exchange['exchange'], answer: Exchange['answer']): LoadedExchange {
  mkdirSync(dir, { recursive: true });
  const recorded: Exchange = { exchange, answer, at: new Date().toISOString() };
  const name = exchangeName(exchange);
  write(join(dir, `${name}.exchange.json`), recorded);
  return { ...recorded, name };
}

const bytes = (...parts: (number[] | string)[]) => new Uint8Array(parts.flatMap((p) => (typeof p === 'string' ? [...p].map((c) => c.charCodeAt(0)) : p)));
const be = (n: number) => [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
const le24 = (n: number) => [n & 255, (n >> 8) & 255, (n >> 16) & 255];
/**
 * A stand-in for a picture: a made-up file of the same type that says the same size and ends the way its
 * format ends, with nothing of the picture in it. The library reads a picture's type, size and end, which is
 * all a stand-in has. It can't be drawn, so a source that must draw (to put a scrambled page back) needs more.
 */
export function standIn(real: Uint8Array): Uint8Array | null {
  const type = pictureType(real) as PictureType | null;
  const size = type && (headerSize(real) as { w: number; h: number } | null | undefined);
  return type && size ? madeUp(type, size.w, size.h) : null;
}
/** A made-up file of a picture's type that says a size. Null for a type that's never stored. */
export function madeUp(type: PictureType, w: number, h: number): Uint8Array | null {
  switch (type) {
    case 'image/png': return bytes('\x89PNG\r\n\x1a\n', be(13), 'IHDR', be(w), be(h), [8, 2, 0, 0, 0], be(0), be(1), 'IDAT', [0], be(0), be(0), 'IEND', [0xae, 0x42, 0x60, 0x82]);
    case 'image/jpeg': return bytes([0xff, 0xd8, 0xff, 0xe0, 0, 4, 0, 0], [0xff, 0xc0, 0, 11, 8, h >> 8, h & 255, w >> 8, w & 255, 1, 1, 0x11, 0], [0xff, 0xd9]);
    case 'image/gif': return bytes('GIF89a', [w & 255, w >> 8, h & 255, h >> 8, 0, 0, 0], [0x3b]);
    case 'image/webp': return bytes('RIFF', [22, 0, 0, 0], 'WEBP', 'VP8X', [10, 0, 0, 0], [0, 0, 0, 0], le24(w - 1), le24(h - 1));
    case 'image/avif': return bytes(be(20), 'ftyp', 'avif', be(0), 'avif', be(32), 'meta', be(0), be(20), 'ispe', be(0), be(w), be(h));
    default: return null;
  }
}
