// tools/store.ts — what's on disk: a package's manifest and cases, and the recordings kept by request (and by
// exchange with a site page), apart from the code that asked (tester.md). A picture is kept only on this computer,
// outside git (PICTURES), and as its stand-in, of the same type and size, wherever one can be made.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { ROOT } from './build.ts';
import { headerSize } from '../../app/js/page-size.js';
import { EXT, declaredHosts, pictureType, withFamily, type Json, type Manifest, type PictureType } from './host.ts';
import { exchangeKey, requestKey, type Case, type Exchange, type Loaded, type LoadedExchange, type RecordedPicture, type Recording } from './replay/shapes.ts';

/**
 * A package as its author wrote it, the folder its recordings are kept in, and the one its recorded pictures are. A site
 * of a family: its family's cases as they are for it (`familyCases`), among its `cases`, and those never recorded for it
 * yet (`unrecorded`), which no run but `record` asks.
 */
export interface Package { id: string; dir: string; manifest: Manifest; family?: string; familyCases?: Case[]; unrecorded?: string[]; cases: Case[]; recordings: string; pictures: string }

const json = (file: string): unknown => JSON.parse(readFileSync(file, 'utf8'));
const write = (file: string, value: unknown) => writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`);
const sha256 = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex');
export const packageDir = (id: string) => join(ROOT, 'packages', id);
export const recordingsDir = (id: string) => join(ROOT, 'recordings', id);
/**
 * What the tools keep on this computer alone, in the user's own data folder (`%LOCALAPPDATA%` on Windows,
 * `~/.local/share` elsewhere): outside every checkout, and shared by them all.
 */
export const LOCAL = join(process.env.LOCALAPPDATA ?? join(homedir(), '.local', 'share'), 'shiori-sources');
/**
 * Where recorded pictures are kept (LOCAL). No recorded picture of a site goes to GitHub (the owner's rule, 2026-12-12).
 * One folder a site, each picture named by its hash.
 */
export const PICTURES = join(LOCAL, 'recorded-pictures');
export const picturesDir = (id: string) => join(PICTURES, id);
/** A recorded picture's file in the store. */
export const pictureFile = (p: RecordedPicture): string => `${p.sha256}.${EXT[p.type as PictureType] ?? 'bin'}`;

/** Live requests for a build of a source (tester.md, The budget of live requests). The number is this repository's, and only the owner changes it. */
export const LIVE_REQUESTS = 500;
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
  const cases = readCases(join(dir, 'cases'));
  if (!family) return { id, dir, manifest, cases, recordings: recordingsDir(id), pictures: picturesDir(id) };
  // A family's case the site hasn't recorded runs as the family wrote it, with the site's values; the site's record of
  // one, in its own cases, under the same name, stands for it.
  const shared = familyCases(join(ROOT, 'families', family, 'cases'), manifest);
  const unrecorded = shared.filter((c) => !cases.some((one) => one.name === c.name));
  return {
    id, dir, manifest, family, familyCases: shared, unrecorded: unrecorded.map((c) => c.name),
    cases: [...cases, ...unrecorded].sort((a, b) => (a.name < b.name ? -1 : 1)), recordings: recordingsDir(id), pictures: picturesDir(id),
  };
}
/**
 * Whether a case of `m` has to run signed in: its site shows nothing without a sign-in (`auth.unlocks` has `all`), and the
 * case asks the site for something else than the proof that it says so (S7.4).
 */
export const needsSignIn = (m: Pick<Manifest, 'auth'>, c: Pick<Case, 'call' | 'proves'>): boolean => !!m.auth?.unlocks.includes('all')
  && !['derive', 'link', 'reads', 'shortId', 'moved'].includes(c.call) && !c.proves?.includes('S7.4');
/**
 * A family's cases (`dir`, its `cases/`) as they are for one of its sites: each its call and arguments, with the site's
 * values put in (siteValues), and run signed in where the site shows nothing signed out. What a case asks and gives is
 * each site's, never the family's.
 */
export function familyCases(dir: string, m: Pick<Manifest, 'home' | 'site' | 'auth'>): Case[] {
  return readCases(dir).map(({ asks: _asks, gives: _gives, throws: _throws, ...c }) => ({ ...c, args: siteValues(c.args ?? [], m) as Json[], asks: [], ...(needsSignIn(m, c) ? { signedIn: true } : {}) }));
}
/**
 * A family case's arguments with a site's values put in: `{home}` (its home, with no slash at its end) and
 * `{site.<name>}` (a value of its `site`) in any text. A text that is one such hole alone takes the value as it is.
 */
export function siteValues(value: Json, m: Pick<Manifest, 'home' | 'site'>): Json {
  const valueOf = (name: string): Json | undefined => (name === 'home' ? m.home.replace(/\/+$/, '') : m.site?.[name.slice('site.'.length)]);
  const HOLE = /\{(home|site\.[A-Za-z0-9_-]+)\}/g;
  if (typeof value === 'string') {
    const whole = /^\{(home|site\.[A-Za-z0-9_-]+)\}$/.exec(value);
    if (whole) return valueOf(whole[1]!) ?? value;
    return value.replace(HOLE, (hole, name: string) => { const v = valueOf(name); return v === undefined ? hole : typeof v === 'string' ? v : JSON.stringify(v); });
  }
  if (Array.isArray(value)) return value.map((v) => siteValues(v, m));
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, siteValues(v, m)]));
  return value;
}
/** A case's own file is `<name>.json`; the answer it must give is beside it, named by its `gives`. */
export function readCases(dir: string): Case[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((file) => file.endsWith('.json') && !file.endsWith('.answer.json')).sort()
    .map((file) => ({ ...(json(join(dir, file)) as Omit<Case, 'name'>), name: file.slice(0, -5) }));
}
// (A site of a family may have no cases/ of its own until its first record of one.)
export function writeCase(dir: string, c: Case): void {
  const { name, ...rest } = c;
  mkdirSync(dir, { recursive: true });
  write(join(dir, `${name}.json`), rest);
}
export const readAnswer = (dir: string, file: string): Json => json(join(dir, file)) as Json;
export const writeAnswer = (dir: string, file: string, value: Json): void => { mkdirSync(dir, { recursive: true }); write(join(dir, file), value); };

/** The recordings of requests in `dir` (a package's `recordings`), their pictures read from `pictures` (its `pictures`). */
export function readRecordings(dir: string, pictures: string): Loaded[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((file) => file.endsWith('.recording.json')).sort().map((file) => {
    const recording = json(join(dir, file)) as Recording;
    const name = file.slice(0, -'.recording.json'.length);
    const { picture } = recording.answer;
    const bytes = picture ? pictureBytes(pictures, picture) : readFileSync(join(dir, recording.answer.body!));
    return bytes ? { ...recording, name, bytes: Buffer.from(bytes).toString('base64') } : { ...recording, name, bytes: '', missing: true };
  });
}
/**
 * A recorded picture's bytes: from the store, or, where it isn't there (another computer), its stand-in made again from
 * its type and size, as long as that is the file recorded (its hash). A stand-in holds nothing of the picture. Null where
 * neither has it.
 */
function pictureBytes(pictures: string, p: RecordedPicture): Uint8Array | null {
  const file = join(pictures, pictureFile(p));
  if (existsSync(file)) return readFileSync(file);
  const made = p.width && p.height ? madeUp(p.type as PictureType, p.width, p.height) : null;
  return made && sha256(made) === p.sha256 ? made : null;
}
/** The recorded exchanges with site pages in `dir`: each one file, `<name>.exchange.json`. */
export function readExchanges(dir: string): LoadedExchange[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((file) => file.endsWith('.exchange.json')).sort()
    .map((file) => ({ ...(json(join(dir, file)) as Exchange), name: file.slice(0, -'.exchange.json'.length) }));
}

/**
 * The recordings and exchanges in `dir` (a package's `recordings`) that no case of `cases` asks: each by its name, with
 * its files there (a recording's body beside it). A case's `asks` names every one its run reads.
 */
export function unusedRecordings(dir: string, cases: Pick<Case, 'asks'>[]): { name: string; files: string[] }[] {
  if (!existsSync(dir)) return [];
  const used = new Set(cases.flatMap((c) => c.asks ?? []));
  return readdirSync(dir).sort().flatMap((file) => {
    const found = /^(.+)\.(recording|exchange)\.json$/.exec(file);
    if (!found || used.has(found[1]!)) return [];
    const body = found[2] === 'recording' ? (json(join(dir, file)) as Recording).answer.body : undefined;
    return [{ name: found[1]!, files: body ? [file, body] : [file] }];
  });
}
/**
 * Removes what no case of `pkg` asks (unusedRecordings), and gives their names. A recorded picture stays in the local
 * store, which every checkout on this computer shares.
 */
export function pruneRecordings(pkg: Pick<Package, 'recordings' | 'cases'>): string[] {
  return removeUnused(pkg, () => true);
}
/** Removes one recording, by its name, where no case asks it: the answer that turned a source away, which would be given again in place of the site's. */
export const forget = (pkg: Pick<Package, 'recordings' | 'cases'>, name: string): string[] => removeUnused(pkg, (one) => one === name);
function removeUnused(pkg: Pick<Package, 'recordings' | 'cases'>, which: (name: string) => boolean): string[] {
  const unused = unusedRecordings(pkg.recordings, pkg.cases).filter(({ name }) => which(name));
  for (const { files } of unused) for (const file of files) rmSync(join(pkg.recordings, file), { force: true });
  return unused.map((one) => one.name);
}

const words = (text: string) => text.replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '');
const hash8 = (text: string) => createHash('sha256').update(text).digest('hex').slice(0, 8);
/**
 * A recording's name: what it asked, readable, and a few characters of its request's hash (requestKey; `signedIn`: it
 * went signed in by the session, signedInBySession).
 */
export function nameOf(request: { method: string; url: string; body?: string; headers?: Record<string, string> }, signedIn = false): string {
  const url = new URL(request.url);
  return `${request.method.toLowerCase()}-${words(`${url.hostname}${url.pathname}`).slice(0, 60)}-${hash8(requestKey(request, signedIn))}`;
}
/** An exchange's name, the same way: the page and the route, a few characters of the hash of what was sent, and which time it was asked in its case from the second on. */
export const exchangeName = (e: Exchange['exchange'], nth = 1): string => `page-${words(`${e.page}-${e.route}`).slice(0, 60)}-${hash8(exchangeKey(e))}${nth > 1 ? `-${nth}` : ''}`;

const TEXT_EXT: [RegExp, string][] = [[/json/, 'json'], [/html/, 'html'], [/xml/, 'xml'], [/javascript/, 'js'], [/^text\//, 'txt']];
/**
 * Writes one recording into `dir`. A picture (by its bytes, or by the type the answer says) is written to `pictures`,
 * outside git, and the recording names it by its type, length, hash and size. Of the answer's headers only `keep` are
 * kept: the ones the library or the source reads. Cookies and the rest never reach the disk. `signedIn`: it was asked
 * for a case that runs signed in; `bySession`: and went signed in by the session, so it's kept apart from the same
 * request signed out (signedInBySession).
 */
export function writeRecording(dir: string, pictures: string, request: Recording['request'], answer: { status: number; url: string; headers: Record<string, string>; bytes: Uint8Array }, keep: string[], signedIn = false, bySession = false): Loaded {
  mkdirSync(dir, { recursive: true });
  const name = nameOf(request, signedIn && bySession);
  const type = answer.headers['content-type'] ?? '';
  const headers = Object.fromEntries(keep.filter((h) => answer.headers[h] !== undefined).map((h) => [h, answer.headers[h]!]));
  const picture = recordedPicture(answer.bytes, type);
  let body: Pick<Recording['answer'], 'body' | 'picture'>;
  if (picture) {
    mkdirSync(pictures, { recursive: true });
    writeFileSync(join(pictures, pictureFile(picture)), answer.bytes);
    body = { picture };
  } else {
    body = { body: `${name}.${TEXT_EXT.find(([match]) => match.test(type))?.[1] ?? 'bin'}` };
    writeFileSync(join(dir, body.body!), answer.bytes);
  }
  const recording: Recording = { request, answer: { status: answer.status, url: answer.url, headers, ...body }, at: new Date().toISOString(), ...(signedIn ? { signedIn: true as const } : {}) };
  write(join(dir, `${name}.recording.json`), recording);
  return { ...recording, name, bytes: Buffer.from(answer.bytes).toString('base64') };
}
/**
 * Writes again what recording or exchange `name` in `dir` was answered, through `how`: its body (read as single bytes:
 * `bytes`), the address and headers it was answered with, an exchange's value. What it asked, and so its name, stays.
 */
/** An answer of this content type is a page's markup, where a stand-in is written as markup escapes it. */
export const isMarkup = (type: string | undefined): boolean => /\b(?:x?html|xml)\b/i.test(type ?? '');
export function rescrub(dir: string, name: string, how: (text: string, bytes?: boolean, html?: boolean) => string): void {
  const exchange = join(dir, `${name}.exchange.json`);
  if (existsSync(exchange)) {
    const recorded = JSON.parse(readFileSync(exchange, 'utf8')) as Exchange;
    write(exchange, { ...recorded, answer: JSON.parse(how(JSON.stringify(recorded.answer))) as Exchange['answer'] });
    return;
  }
  const file = join(dir, `${name}.recording.json`);
  if (!existsSync(file)) return;
  const recording = JSON.parse(readFileSync(file, 'utf8')) as Recording;
  const { answer } = recording;
  answer.url = how(answer.url);
  answer.headers = Object.fromEntries(Object.entries(answer.headers).map(([n, v]) => [n, how(v)]));
  // (A picture holds no text.)
  if (answer.body) {
    const bytes = Buffer.from(how(readFileSync(join(dir, answer.body)).toString('latin1'), true, isMarkup(answer.headers['content-type'])), 'latin1');
    if (answer.headers['content-length'] !== undefined) answer.headers['content-length'] = String(bytes.length);
    writeFileSync(join(dir, answer.body), bytes);
  }
  write(file, recording);
}
/** What a recording says of a picture: null where the bytes are none, by what they are and by the type the answer says. */
export function recordedPicture(bytes: Uint8Array, contentType: string): RecordedPicture | null {
  const type = pictureType(bytes) ?? (/^image\//i.test(contentType) ? contentType.split(';')[0]!.trim().toLowerCase() : null);
  if (!type) return null;
  const size = headerSize(bytes) as { w: number; h: number } | null | undefined;
  return { type, size: bytes.length, sha256: sha256(bytes), ...(size ? { width: size.w, height: size.h } : {}) };
}
/** Writes one exchange with a site page, into `dir`: the `nth` time its case asked the same. */
export function writeExchange(dir: string, exchange: Exchange['exchange'], answer: Exchange['answer'], nth = 1): LoadedExchange {
  mkdirSync(dir, { recursive: true });
  const recorded: Exchange = { exchange, answer, at: new Date().toISOString(), ...(nth > 1 ? { nth } : {}) };
  const name = exchangeName(exchange, nth);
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
