// tools/release.ts — examining a package and releasing it (tester.md). `examine` is the whole of the proof:
// the type check, the lint, a replay of every case, and the tester's own checks. The release job runs it
// itself, trusts no report it's handed, stops where a point owed isn't proved, and is the one way a package
// reaches the folder hosts load from.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { ROOT, bootScript, captureScriptOf, pageScriptOf, sourceScript } from './build.ts';
import { stable } from './cases.ts';
import { owedLive, keptRecords, points, seenByOwner, signedOutCases, signInWait, todays, verdicts, waiting, type Evidence, type LiveRecord, type Linted, type Verdict } from './checks.ts';
import { SPEC, manifestFaults, needsOf, nextVersion, type CallName, type Index, type IndexEntry, type Json, type Manifest, type Published } from './host.ts';
import { lintSite, siteReplaces } from './lint.ts';
import { pageFault } from './offered.ts';
import { lookScript, readPageCases, readSnapshots } from './pages.ts';
import { toReview } from './review.ts';
import { readAnswer, readExchanges, readPackage, readRecordings, spend, unusedRecordings, type Package } from './store.ts';
import { develop, lookAt, type Start } from './runner/start.ts';
import type { Result } from './runner/shapes.ts';
import { withBrowser } from './replay/run.ts';
import { GIVES } from '../../desktop/source-library/packages.ts';
import { ICON_MOST, iconType } from '../../src/sources/repositories.ts';
import { givesHere } from './runner/browser.ts';
import { hostWait, neededElsewhere, picturesAway, waitsForHost, waitsForOwner, type Case, type Input, type Loaded, type PageCase } from './replay/shapes.ts';

const DIST = join(ROOT, 'dist');
const sha = (data: string | Uint8Array) => createHash('sha256').update(data).digest('hex');
const json = (file: string): unknown => JSON.parse(readFileSync(file, 'utf8'));
const write = (file: string, value: unknown) => writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`);
export const packageIds = (): string[] => (existsSync(join(ROOT, 'packages')) ? readdirSync(join(ROOT, 'packages')).filter((id) => existsSync(join(ROOT, 'packages', id, 'manifest.json'))).sort() : []);

/**
 * The files an author wrote that make the source what it is, and their hash (package.md, `sourceHash`): what a run against
 * the site proves. (`capture.ts` asks the site nothing, and is proved by its snapshots: pages.ts.)
 */
function authored(pkg: Package): string[] {
  const own = ['manifest.json', 'source.ts', 'site.ts', 'page.ts'].map((file) => join(pkg.dir, file));
  const shared = pkg.family ? ['family.json', 'source.ts', 'page.ts'].map((file) => join(ROOT, 'families', pkg.family!, file)) : [];
  return [...own, ...shared].filter((file) => existsSync(file));
}
export const sourceHash = (pkg: Package): string => sha(authored(pkg).map((file) => `${relative(ROOT, file).replace(/\\/g, '/')}\n${sha(readFileSync(file))}`).join('\n'));

/** The type check over the repository, as the faults it finds in this package's own files (S1.2). */
function typeFaults(pkg: Package): Linted[] {
  let said = '';
  try { execFileSync(process.execPath, [join(ROOT, 'node_modules/typescript/bin/tsc'), '--noEmit', '--pretty', 'false'], { cwd: ROOT, encoding: 'utf8', stdio: 'pipe' }); } catch (thrown) {
    said = `${(thrown as { stdout?: string }).stdout ?? ''}`;
  }
  const mine = [...authored(pkg), join(pkg.dir, 'capture.ts'), ...(pkg.family ? [join(ROOT, 'families', pkg.family, 'capture.ts')] : [])].map((file) => relative(ROOT, file).replace(/\\/g, '/'));
  return said.split(/\r?\n/).flatMap((line): Linted[] => {
    const found = /^(.+?)\((\d+),\d+\): error (TS\d+: .+)$/.exec(line);
    return found && mine.includes(found[1]!.replace(/\\/g, '/')) ? [{ point: 'S1.2', file: found[1]!, line: Number(found[2]), says: found[3]! }] : [];
  });
}

/**
 * What replay is given to run every case of `pkg` from its recordings: all but those that wait for the owner to sign in,
 * those that wait for a host Shiori Desktop's runner isn't, those that ask for a recorded picture that isn't on this
 * computer, and a family's cases not yet recorded for the site.
 */
export async function inputOf(pkg: Package): Promise<Input> {
  const [boot, source] = await Promise.all([bootScript(), sourceScript(pkg.dir, pkg.family)]);
  const recordings = readRecordings(pkg.recordings, pkg.pictures);
  return { mode: 'replay', boot, source, manifest: pkg.manifest, recordings, exchanges: readExchanges(pkg.recordings), cases: replayed(pkg, recordings) };
}
/** The cases replay runs (inputOf). */
export function replayed(pkg: Package, recordings: Loaded[]): Case[] {
  const away = picturesAway(pkg.cases, recordings);
  return pkg.cases.filter((c) => !waitsForOwner(c) && !waitsForHost(c, givesHere(pkg.manifest)) && !away.includes(c.name) && !pkg.unrecorded?.includes(c.name));
}
/** What `check` and the release job say of the cases left out for a picture that isn't on this computer. */
export const awaySaid = (x: Pick<Examined, 'pkg' | 'away'>): string => `${x.away.join(', ')} ${x.away.length === 1 ? 'asks' : 'ask'} for a recorded picture that isn't on this computer, and ${x.away.length === 1 ? 'is' : 'are'} left out: record ${x.away.length === 1 ? 'it' : 'them'} again to have it (npm run sources -- record ${x.pkg.id} ${x.away.join(' ')})`;
const liveFile = (pkg: Package) => join(pkg.dir, 'live.json');
const accepted = (id: string): string[] => (existsSync(join(ROOT, 'accepted.json')) ? (json(join(ROOT, 'accepted.json')) as Record<string, string[]>)[id] ?? [] : []);

/**
 * `signedOut`: the cases that run signed in and wait for the owner to sign in before they are recorded. `away`: the cases
 * left out, as they ask for a recorded picture that isn't on this computer. `owedLive`: the cases that ask the site and
 * have no verdict against it since they were recorded, where the live record is of this code (checks.ts owedLive).
 * `unused`: the recordings and exchanges no case asks, listed for the author to prune (they hold up no release).
 * `people`: those that say something of people other than the owner and aren't reviewed as they are (review.ts), listed
 * for the author to read before a commit (they hold up no release).
 * `elsewhere`: the cases that need what Shiori Desktop's runner can't give (`needs`) and wait for the runner of a host
 * that can: to be recorded, or asked against the site (they're never in `owedLive`). `needless`: the cases that name a
 * need the manifest doesn't have, and those that run signed out where the site shows nothing so, each said.
 */
export interface Examined {
  pkg: Package; evidence: Evidence; all: Record<string, Verdict>; waits: string[]; signedOut: string[]; away: string[]; owedLive: string[];
  unused: string[]; people: { name: string; found: Record<string, number> }[]; elsewhere: string[]; needless: string[]; hash: string; liveIsCurrent: boolean;
}

/** Everything that proves a package, run now. */
export async function examine(id: string): Promise<Examined> {
  const pkg = readPackage(id);
  const hash = sourceHash(pkg);
  const lint: Linted[] = [...lintSite(pkg.dir), ...typeFaults(pkg)];
  const recordings = readRecordings(pkg.recordings, pkg.pictures);
  const away = picturesAway(pkg.cases, recordings);
  const runnable = !manifestFaults(pkg.manifest).length && replayed(pkg, recordings).length > 0;
  const out = runnable ? await withBrowser(async (run) => run(await inputOf(pkg))) : { calls: [], ran: [], said: [] };
  if (out.failed) lint.push({ point: 'S1.2', file: 'source.ts', says: out.failed });
  const answers = new Map<string, Json>(pkg.cases.flatMap((c) => (c.gives && existsSync(join(pkg.dir, 'cases', c.gives)) ? [[c.name, readAnswer(join(pkg.dir, 'cases'), c.gives)] as [string, Json]] : [])));
  const record = existsSync(liveFile(pkg)) ? json(liveFile(pkg)) as LiveRecord : undefined;
  const liveIsCurrent = record?.sourceHash === hash;
  const pageCases = readPageCases(pkg);
  const seen = captureScriptOf(pkg.dir, pkg.family) === null ? null : await readSnapshots(pkg, pageCases);
  const evidence: Evidence = {
    ...(seen ? { pages: pageCases.map((c) => ({ case: c, ...(seen.has(c.name) ? { seen: seen.get(c.name)! } : {}) })) } : {}),
    ...(existsSync(join(pkg.dir, 'options.json')) ? { offered: json(join(pkg.dir, 'options.json')) as NonNullable<Evidence['offered']> } : {}),
    pkg, out, answers, recordings, exchanges: readExchanges(pkg.recordings), lint, accepted: accepted(id), today: todays(), kept: keptRecords(id),
    others: packageIds().filter((other) => other !== id).map((other) => readPackage(other).manifest),
    ...(record && liveIsCurrent ? { live: record } : {}),
    ...(id in seenByOwner() ? { seen: seenByOwner()[id]! } : {}),
  };
  const all = verdicts(evidence);
  const owed = evidence.live ? owedLive(evidence) : [];
  const gives = givesHere(pkg.manifest);
  const elsewhere = pkg.cases.filter((c) => neededElsewhere(c, gives).length && (waitsForHost(c, gives) || owed.includes(c.name) || !evidence.live)).map((c) => c.name);
  const needs = needsOf(pkg.manifest) as string[];
  const needless = [...pkg.cases.flatMap((c) => (c.needs ?? []).filter((need) => !needs.includes(need)).map((need) => `${c.name} needs "${need}", which its manifest doesn't (${need === 'check' ? 'no site page says `check`' : 'nothing in it needs that'})`)),
    ...signedOutCases(pkg.manifest, pkg.cases).map((name) => `${name} runs signed out, and the site shows nothing without a sign-in: it says "signedIn": true (tester.md, Cases)`)];
  return {
    pkg, evidence, all, waits: waiting(evidence, all), signedOut: pkg.cases.filter(waitsForOwner).map((c) => c.name), away,
    owedLive: owed.filter((name) => !elsewhere.includes(name)), elsewhere, needless, unused: unusedRecordings(pkg.recordings, pkg.cases).map((one) => one.name),
    people: toReview(pkg.recordings), hash, liveIsCurrent,
  };
}

/** The tester's verdict on a source as it stands (tester.md, The report). */
export function reportOf(x: Examined, version: string) {
  const record = existsSync(liveFile(x.pkg)) ? json(liveFile(x.pkg)) as LiveRecord : undefined;
  return {
    spec: SPEC, id: x.pkg.id, version, made: new Date().toISOString(), mode: 'replay' as const, points: x.all, gives: x.pkg.manifest.gives,
    ...(x.pkg.family ? { replaces: siteReplaces(x.pkg.dir) ?? [] } : {}),
    ...(record ? { live: { at: record.at, current: x.liveIsCurrent } } : {}),
  };
}

// The shape of a value: what kind each field is, a list as the fields its entries have between them. A text
// by language is one thing: which languages an item has is the item's own, and moves with the site's content.
const TEXTS = new Set(['title', 'description', 'names']);
// An early-access lock ends by itself: a chapter whose time has come is free, and lacks nothing.
const ended = (key: string, v: unknown) => key === 'lock' && isRecord(v) && v.kind === 'early' && typeof v.freeAt === 'number' && v.freeAt * 1000 <= Date.now();
function shape(value: unknown): unknown {
  if (Array.isArray(value)) return [value.map(shape).reduce(both, undefined) ?? 'nothing'];
  if (isRecord(value)) return Object.fromEntries(Object.entries(value).filter(([key, v]) => key !== 'extra' && key !== 'sha256' && key !== 'size' && !ended(key, v)).map(([key, v]) => [key, TEXTS.has(key) && isRecord(v) ? 'texts' : shape(v)]));
  return value === null ? 'null' : typeof value;
}
// The fields two entries have between them, a field's own fields too.
const both = (a: unknown, b: unknown): unknown => (isRecord(a) && isRecord(b) ? { ...a, ...Object.fromEntries(Object.entries(b).map(([key, v]) => [key, key in a ? both(a[key], v) : v])) }
  : Array.isArray(a) && Array.isArray(b) ? [a[0] === 'nothing' ? b[0] : b[0] === 'nothing' ? a[0] : both(a[0], b[0])] : b);
const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
// What `was` has that `now` lacks, by path.
function lacking(was: unknown, now: unknown, at = ''): string[] {
  if (Array.isArray(was)) return Array.isArray(now) ? (was[0] === 'nothing' || now[0] === 'nothing' ? [] : lacking(was[0], now[0], `${at}[]`)) : [at || 'the answer'];
  if (isRecord(was)) return isRecord(now) ? Object.keys(was).flatMap((key) => (key in now ? lacking(was[key], now[key], `${at}.${key}`) : [`${at}.${key}`])) : [at || 'the answer'];
  return [];
}

/** What an accepted answer has that the site's answer now lacks, by path. */
export const lacks = (accepted: unknown, now: unknown): string[] => lacking(shape(usual(accepted)), shape(now));

/** A list's entries without what a good part of them (over a quarter) has not: today's part may well have none of those. (An item's own case holds
 * the source to them.) */
function usual(value: unknown): unknown {
  if (!isRecord(value) || !Array.isArray(value.items) || value.items.length < 8) return value;
  const entries = value.items as Record<string, unknown>[], had = (key: string) => entries.filter((e) => e[key] !== undefined).length;
  return { ...value, items: entries.map((e) => Object.fromEntries(Object.entries(e).filter(([key]) => had(key) * 4 >= entries.length * 3))) };
}

/**
 * What is wrong with the icon at `address`, or null: asked as the app asks for it (src/sources/repositories.ts), by its
 * address alone, with no cookies, and led nowhere else. One that didn't come is asked for once more.
 */
export async function iconFault(address: string, ask: typeof fetch = fetch, tries = 2): Promise<string | null> {
  try {
    const res = await ask(address, { credentials: 'omit', redirect: 'manual', signal: AbortSignal.timeout(30_000) });
    if (res.status !== 200) return `its icon answers ${res.status}${res.headers.get('location') ? `, a redirect, which the app doesn't follow for an icon` : ''}`;
    const bytes = new Uint8Array(await res.arrayBuffer());
    return bytes.length > ICON_MOST ? `its icon is over ${ICON_MOST / 1024} KB` : iconType(bytes) ? null : 'what its icon\'s address answers is no picture the app shows';
  } catch (thrown) { return tries > 1 ? iconFault(address, ask, tries - 1) : `its icon didn't come: ${(thrown as Error).message}`; }
}

/**
 * The run against the real site, in the host's runner: every case asked afresh, at the source's pace, counted, its
 * site pages and its session the host's own. Each call must still answer what its recordings showed, by shape (the
 * site's content moves on; its fields mustn't go missing). With cases named, those alone are asked again and their
 * verdicts replace the old ones, in a record of this same code. Each verdict is kept with when it was given (`asked`),
 * so a case recorded again after it is known to need asking again, and one never asked is owed. The icon is asked too, by
 * the name `icon`, and each page case that shows a list (`list`) is opened, with that list asked in the same run, and the
 * two compared (S3.1).
 */
export async function live(pkg: Package, names: string[] = [], o: Start = {}): Promise<{ record: LiveRecord & { cases: Record<string, string>; asked: Record<string, string> }; live: number; said: string[]; waiting: string[]; elsewhere: string[] }> {
  // (A record of other code says nothing of this: then those named begin one, and `check` says which cases are still owed.)
  const was = names.length && existsSync(liveFile(pkg)) ? json(liveFile(pkg)) as LiveRecord & { cases: Record<string, string> } : undefined;
  const before = was?.sourceHash === sourceHash(pkg) ? was : undefined;
  const named = names.filter((name) => name !== 'icon');
  const lists = readPageCases(pkg).filter((c) => c.list);
  const unknown = named.filter((name) => ![...pkg.cases, ...lists].some((c) => c.name === name));
  if (unknown.length) throw new Error(`no case named ${unknown.join(', ')}`);
  // (A family's case not yet recorded for the site has no answer to hold the site's to: it's recorded first.)
  const unrecorded = names.filter((name) => pkg.unrecorded?.includes(name));
  if (unrecorded.length) throw new Error(`${unrecorded.join(', ')} ${unrecorded.length === 1 ? 'is a case' : 'are cases'} of its family not yet recorded for this site: record first (npm run sources -- record ${pkg.id} ${unrecorded.join(' ')})`);
  const pages = lists.filter((c) => !names.length || names.includes(c.name));
  const caseOf = ({ list, how }: PageCase) => pkg.cases.find((c) => c.call === 'list' && c.args[0] === list && c.args[1] == null && stable(c.args[2] ?? null) === stable(how ?? null) && !c.throws);
  const bare = pages.find((c) => !caseOf(c));
  if (bare) throw new Error(`the page case ${bare.name} shows the list "${bare.list}", and no case asks the source for that list's first part with ${bare.how ? 'what its `how` chooses' : 'nothing else chosen'}`);
  const asked = (names.length ? pkg.cases.filter((c) => names.includes(c.name) || pages.some((p) => caseOf(p) === c)) : pkg.cases).filter((c) => !pkg.unrecorded?.includes(c.name));
  const out = asked.length ? await develop(pkg, 'live', asked, o) : { ran: [], live: 0, hosts: [], said: [] } as Result;
  const drawn = !pkg.manifest.icon?.startsWith('https:'), icon = !drawn && (!names.length || names.length > named.length);
  if (icon) { spend(pkg.recordings); out.live++; }
  const cases: Record<string, string> = { ...before?.cases };
  // (A record made before verdicts were kept with their time gives each its own.)
  const when: Record<string, string> = { ...Object.fromEntries(Object.keys(cases).map((name) => [name, before!.at])), ...before?.asked };
  const at = new Date().toISOString();
  const hosts = new Set<string>([...before?.hosts ?? [], ...out.hosts]);
  for (const ran of out.ran) {
    const c = asked.find((one) => one.name === ran.name)!;
    if (c.throws) cases[c.name] = ran.error?.code === c.throws ? 'same' : `must fail as "${c.throws}", and ${ran.error ? `failed as "${ran.error.code}"` : 'answered'}`;
    else if (ran.error) cases[c.name] = `failed as "${ran.error.code}": ${ran.error.message}`;
    else {
      const lost = c.gives ? lacks(readAnswer(join(pkg.dir, 'cases'), c.gives), ran.value) : ['no accepted answer to compare with'];
      cases[c.name] = lost.length ? `the site's answer now lacks ${lost.slice(0, 5).join(', ')}` : 'same';
    }
    when[c.name] = at;
  }
  const shown: Record<string, string> = { ...before?.lists };
  if (pages.length) {
    const seen = await lookAt(pkg, pages, (await lookScript(pkg))!, o);
    out.live += seen.length;
    for (const c of pages) {
      const against = (ran: Result['ran'], pages: typeof seen): string | undefined => {
        const value = ran.find((one) => one.name === caseOf(c)!.name)?.value, listed = pages.find((one) => one.name === c.name)?.seen?.listed;
        if (!value) return undefined;   // (its own case says why)
        const refs = (value as unknown as { items: { ref: string }[] }).items.map((item) => item.ref);
        return listed ? pageFault(refs, listed.map((one) => one.ref)) ?? 'same' : 'capture.ts lists nothing on the site\'s page of it';
      };
      let said = against(out.ran, seen);
      // (A list of what is read now moves by the minute, and a whole run asks for the two far apart: both once more, one after the other.)
      if (said && said !== 'same') {
        const again = await develop(pkg, 'live', [caseOf(c)!], o), page = await lookAt(pkg, [c], (await lookScript(pkg))!, o);
        out.live += again.live + page.length;
        said = against(again.ran, page) ?? said;
      }
      if (said) shown[c.name] = said;
    }
  }
  const verdict = Object.values(cases).every((one) => one === 'same') ? 'pass' as const : 'fail' as const;
  const reached = hosts.size > 0;
  // A site page's script is proved against the site only by a run whose cases asked one (S5.1, S5.4).
  const paged = out.ran.some((ran) => ran.pages > 0) || before?.points['S5.4'] !== undefined;
  const record = {
    at, sourceHash: sourceHash(pkg), requests: (before?.requests ?? 0) + out.live, hosts: [...hosts].sort(), cases, asked: when,
    ...(icon ? { icon: await iconFault(pkg.manifest.icon!) ?? 'same' } : before?.icon ? { icon: before.icon } : {}),
    ...(Object.keys(shown).length ? { lists: shown } : {}),
    // A site of a family passes against its own site by this run alone (S10.3).
    points: {
      'S3.15': verdict, ...(reached ? { 'S1.10': verdict, 'S4.3': verdict } : {}), ...(paged ? { 'S5.1': verdict, 'S5.4': verdict } : {}),
      ...(pkg.family ? { 'S10.3': verdict } : {}),
    },
  };
  write(liveFile(pkg), record);
  return { record, live: out.live, said: out.said, waiting: out.waiting ?? [], elsewhere: out.elsewhere ?? [] };
}

/** What `check` and the release job say of the cases that wait for a host Shiori Desktop's runner isn't. */
export const elsewhereSaid = (x: Pick<Examined, 'pkg' | 'elsewhere'>): string => {
  const needs = [...new Set(x.pkg.cases.filter((c) => x.elsewhere.includes(c.name)).flatMap((c) => neededElsewhere(c, givesHere(x.pkg.manifest))))];
  return `${x.elsewhere.join(', ')} ${x.elsewhere.length === 1 ? 'needs' : 'need'} a host Shiori Desktop's runner isn't, and ${hostWait(needs)}: not ready until ${x.elsewhere.length === 1 ? 'it is' : 'they are'} recorded and asked against the site in that host's runner`;
};
/** What a package that needs what Shiori Desktop can't give is there, once released (host.md, H6). Null where it runs there. */
export function inDesktop(m: Manifest): string | null {
  const lacks = (needsOf(m) as string[]).filter((need) => !GIVES.includes(need));
  if (!lacks.length) return null;
  return `once released, Shiori Desktop lists it as unavailable and never runs it, not even in part (it needs ${lacks.map((need) => `"${need}"`).join(', ')}: H6); it runs in a host that gives ${lacks.length === 1 ? 'it' : 'them'}`;
}

/** Why a package can't be released, in plain words. Empty where it can. */
export function stops(x: Examined): string[] {
  const owed = points().filter((p) => p.of === 'source');
  return [
    ...owed.filter((p) => x.all[p.id]?.is === 'fail').map((p) => `${p.id} fails (${p.words}): ${x.all[p.id]!.why}`),
    ...owed.filter((p) => x.all[p.id]?.is === 'untested').map((p) => `${p.id} is untested (${p.words}): ${x.all[p.id]!.why}`),
    ...x.waits.map((wait) => `waits for the owner: ${wait}`),
    ...(x.signedOut.length ? [`${signInWait(x.pkg.manifest)}: ${x.signedOut.join(', ')}`] : []),
    ...(x.elsewhere.length ? [elsewhereSaid(x)] : []),
    ...x.needless,
    ...(x.away.length ? [awaySaid(x)] : []),
    ...(existsSync(liveFile(x.pkg)) ? (x.liveIsCurrent ? [] : ['its live record is of older code: run it against the site again']) : ['it has no live record']),
  ];
}

/**
 * Packs one examined package into `dist` under its version, and puts it in the index. A package whose packed
 * files are the last version's keeps that version, and nothing is written.
 */
export async function pack(x: Examined, index: Index, dist: string): Promise<{ said: string; news: string[] }> {
  const id = x.pkg.id;
  const news: string[] = [];
  const last = index.packages.find((entry) => entry.id === id);
  const fixed: Omit<Published, 'version'> = { ...x.pkg.manifest, calls: x.evidence.out.calls as CallName[], needs: needsOf(x.pkg.manifest), sourceHash: x.hash };
  const source = await sourceScript(x.pkg.dir, x.pkg.family);
  // The page script, where a site page of it runs a function (package.md, What a package is).
  const page = x.pkg.manifest.pages?.some((p) => p.run) ? await pageScriptOf(x.pkg.dir, x.pkg.family) : null;
  const capture = await captureScriptOf(x.pkg.dir, x.pkg.family);
  const same = last !== undefined && last.files['capture.js'] === (capture === null ? undefined : sha(capture)) && last.files['source.js'] === sha(source) && last.files['page.js'] === (page === null ? undefined : sha(page))
    && stable(withoutVersion(json(join(dist, last.path, 'manifest.json')))) === stable(fixed);
  // (The first packages' index said a whole number.)
  const before = last && String(last.version);
  const version = same ? before! : nextVersion(before, x.pkg.manifest.spec);
  if (same) return { said: `${id} ${version} (unchanged)`, news };
  const path = `packages/${id}/${version}/`;
  mkdirSync(join(dist, path), { recursive: true });
  const files: Record<string, string> = {
    'manifest.json': `${JSON.stringify({ ...fixed, version }, null, 2)}\n`, 'source.js': source, ...(page !== null ? { 'page.js': page } : {}), ...(capture !== null ? { 'capture.js': capture } : {}),
    'report.json': `${JSON.stringify(reportOf(x, version), null, 2)}\n`,
  };
  for (const [name, text] of Object.entries(files)) writeFileSync(join(dist, path, name), text);
  const m: Manifest = x.pkg.manifest;
  const entry: IndexEntry = {
    id, version, spec: m.spec, name: m.name, ...(m.names ? { names: m.names } : {}), ...(m.icon ? { icon: m.icon } : {}), kind: m.kind, adult: m.adult, languages: m.languages,
    hosts: m.hosts.map((h) => (typeof h === 'string' ? h : h.host)), needs: needsOf(m), path,
    files: Object.fromEntries(Object.entries(files).map(([name, text]) => [name, sha(text)])),
  };
  // What's new for the owner: a host it didn't reach before, and each point newly marked not applicable.
  for (const host of entry.hosts) if (last && !last.hosts.includes(host)) news.push(`${id} now also reaches ${host}`);
  const said = last ? (json(join(dist, last.path, 'report.json')) as { points: Record<string, Verdict> }).points : {};
  for (const [point, verdict] of Object.entries(x.all)) if (verdict.is === 'n/a' && verdict.evidence !== undefined && said[point]?.is !== 'n/a') news.push(`${id}: ${point} is marked not applicable: ${verdict.why} (${verdict.evidence})`);
  index.packages = [...index.packages.filter((other) => other.id !== id), entry].sort((a, b) => (a.id < b.id ? -1 : 1));
  return { said: `${id} ${version}`, news };
}

/**
 * The release job, for the packages named or for all. Each one that passes is packed under its version, and
 * the index is written beside them.
 */
export async function release(ids: string[] = packageIds()): Promise<{ released: string[]; stopped: Record<string, string[]>; news: string[] }> {
  const index: Index = existsSync(join(DIST, 'index.json')) ? json(join(DIST, 'index.json')) as Index : { format: 1, spec: SPEC.split('.')[0]!, made: '', packages: [] };
  const released: string[] = [], stopped: Record<string, string[]> = {}, news: string[] = [];
  for (const id of ids) {
    const x = await examine(id);
    const why = stops(x);
    if (why.length) { stopped[id] = why; continue; }
    const packed = await pack(x, index, DIST);
    released.push(packed.said);
    news.push(...packed.news);
  }
  if (released.length) {
    mkdirSync(DIST, { recursive: true });
    write(join(DIST, 'index.json'), { ...index, made: new Date().toISOString() });
  }
  return { released, stopped, news };
}
const withoutVersion = (manifest: unknown) => { const { version: _version, ...rest } = manifest as Published; return rest; };
