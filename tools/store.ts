// tools/store.ts — what's on disk: a package's manifest and cases, and the recordings kept by request, apart
// from the code that asked (tester.md). A picture is never kept: its stand-in is, of the same type and size.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './build.ts';
import { headerSize } from '../../app/js/page-size.js';
import { EXT, pictureType, withFamily, type Json, type Manifest, type PictureType } from './host.ts';
import type { Case, Loaded, Recording } from './replay/shapes.ts';

export interface Package { id: string; dir: string; manifest: Manifest; family?: string; cases: Case[] }

const json = (file: string): unknown => JSON.parse(readFileSync(file, 'utf8'));
const write = (file: string, value: unknown) => writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`);
export const packageDir = (id: string) => join(ROOT, 'packages', id);
export const recordingsDir = (id: string) => join(ROOT, 'recordings', id);

/** A package as its author wrote it. A site of a family gets its family's fields (package.md, Families). */
export function readPackage(id: string): Package {
  const dir = packageDir(id);
  if (!existsSync(join(dir, 'manifest.json'))) throw new Error(`there is no package "${id}"`);
  const own = json(join(dir, 'manifest.json')) as Record<string, Json>;
  const family = typeof own.family === 'string' ? own.family : undefined;
  const manifest = (family ? withFamily(own, json(join(ROOT, 'families', family, 'family.json')) as Record<string, Json>) : own) as unknown as Manifest;
  return { id, dir, manifest, ...(family ? { family } : {}), cases: readCases(join(dir, 'cases')) };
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

export function readRecordings(id: string): Loaded[] {
  const dir = recordingsDir(id);
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((file) => file.endsWith('.recording.json')).sort().map((file) => {
    const recording = json(join(dir, file)) as Recording;
    return { ...recording, name: file.slice(0, -'.recording.json'.length), bytes: readFileSync(join(dir, recording.answer.body)).toString('base64') };
  });
}

const keyOf = (r: { method: string; url: string; body?: string }) => `${r.method} ${r.url}\n${r.body ?? ''}`;
/** A recording's name: what it asked, readable, and a few characters of its request's hash. */
export function nameOf(request: { method: string; url: string; body?: string }): string {
  const url = new URL(request.url);
  const words = `${url.hostname}${url.pathname}`.replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
  return `${request.method.toLowerCase()}-${words}-${createHash('sha256').update(keyOf(request)).digest('hex').slice(0, 8)}`;
}

const TEXT_EXT: [RegExp, string][] = [[/json/, 'json'], [/html/, 'html'], [/xml/, 'xml'], [/javascript/, 'js'], [/^text\//, 'txt']];
/**
 * Writes one recording. A picture's bytes are dropped here and its stand-in kept. Of the answer's headers
 * only `keep` are kept: the ones the library or the source reads. Cookies and the rest never reach the disk.
 */
export function writeRecording(id: string, request: Recording['request'], answer: { status: number; url: string; headers: Record<string, string>; bytes: Uint8Array }, keep: string[]): Loaded {
  const dir = recordingsDir(id);
  mkdirSync(dir, { recursive: true });
  const name = nameOf(request);
  const picture = pictureType(answer.bytes);
  const type = answer.headers['content-type'] ?? '';
  const ext = picture ? EXT[picture] : TEXT_EXT.find(([match]) => match.test(type))?.[1] ?? 'bin';
  const headers = Object.fromEntries(keep.filter((h) => answer.headers[h] !== undefined).map((h) => [h, answer.headers[h]!]));
  const recording: Recording = { request, answer: { status: answer.status, url: answer.url, headers, body: `${name}.${ext}` }, at: new Date().toISOString() };
  writeFileSync(join(dir, recording.answer.body), answer.bytes);
  write(join(dir, `${name}.recording.json`), recording);
  return { ...recording, name, bytes: Buffer.from(answer.bytes).toString('base64') };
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
