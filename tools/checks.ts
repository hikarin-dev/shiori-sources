// tools/checks.ts — one verdict per point of the spec for one source (tester.md). The list of points is the
// spec's, never the manifest's: a thing a source leaves out shows as untested until a proof passes or the
// manifest marks it not applicable, with a reason. The checks here run on every source alike, and no package
// can switch one off.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './build.ts';
import { caseFaults, differs, stable } from './cases.ts';
import {
  CODES, bucketFits, bucketInterval, declaredHosts, givenBy, givenByChapter, manifestFaults, matchMoved, paceOf, pageKey, refFault, shortIdFault,
  type Chapter, type How, type Item, type Json, type Manifest, type Moved,
} from './host.ts';
import { DECLARABLE } from '../lib/words.ts';
import { siteReplaces } from './lint.ts';
import { choicesFault, chosenParts, fieldsFault, frontUnproven, kindsFault, kindUnsaid, languagesFault, layoutFault, leftInFault, listingsFault, ordersFault, partsOf, readerFault, realOf, singleFault, tagsFault, uncounted, unproven, why, wordsFault, type OfferedMore } from './offered.ts';
import { joined, misfit, sameOfAll, untold } from './fits.ts';
import { needsSignIn, type Package } from './store.ts';
import type { Asked, Case, Loaded, Output, PageCase, PageSeen, PictureSeen, Ran } from './replay/shapes.ts';
import { givesHere } from './runner/browser.ts';
import { PICTURE_AWAY, declaredHeaders, hostWait, neededElsewhere, picturesAway, requestKey, waitsForHost, waitsForOwner } from './replay/shapes.ts';

export interface Point { id: string; of: 'source' | 'library' | 'host'; owed?: 'required' | 'where' | 'series' | 'works' | 'existing' | 'family'; proof: string[]; words: string }
export interface Verdict { is: 'pass' | 'fail' | 'untested' | 'n/a'; why?: string; evidence?: string }
/** An option's id that names a window of time up to now. */
const SPANS = /^(?:to)?(?:day|week|month|half-?year|year)s?$/;

/** The failures that are the site turning the source away: what a case met there proves nothing of the source. */
export const REFUSED = ['check', 'throttled', 'banned', 'quota', 'unavailable'];

/** Thumbnails in one part past which a work is long enough to show the site doesn't split them. */
const LONG = 60;

/** What a lint finding is, as far as a verdict needs it. */
export interface Linted { point: string; file: string; line?: number; says: string; review?: true }
/**
 * The record of the last run against the real site, where it was made against this code: each case's verdict
 * (`cases`: 'same', or what differs), and when it was given (`asked`; a record made before that was kept gives each
 * its `at`).
 */
export interface LiveRecord {
  at: string; sourceHash: string; points: Record<string, 'pass' | 'fail'>; hosts: string[]; requests: number;
  cases?: Record<string, string>; asked?: Record<string, string>;
  /** What its icon's address answered: 'same', or what is wrong with it. */
  icon?: string;
  /** Its lists against the site's own page of each, by the page case: 'same', or how they differ (offered.ts pageFault). */
  lists?: Record<string, string>;
}

export interface Evidence {
  /** Its cases of `capture.ts`, each with what it says of its snapshot. Left out: the package has none. */
  pages?: { case: PageCase; seen?: PageSeen }[];
  pkg: Package;
  out: Output & { said: string[] };
  /** Each case's accepted answer, by the case's name. */
  answers: Map<string, Json>;
  recordings: Loaded[];
  /** The exchanges with site pages recorded, by name and when (`at`). */
  exchanges?: { name: string; at: string }[];
  lint: Linted[];
  /** What the site offers, each by what the source has of it (`options.json`: calls.md, S3.4). Left out: there is none. */
  offered?: Offered;
  /** The other packages' manifests, for what sources share. */
  others: Manifest[];
  live?: LiveRecord;
  /** Points the owner has accepted for this source (`accepted.json`). */
  accepted: string[];
  /** What people's galleries carry today (`today.json`). */
  today: Record<string, Today>;
  /** The records people's galleries of this site keep, one of each shape (`kept/<id>/`). Left out: none is known. */
  kept?: { name: string; record: Json }[];
  /** What the owner has seen of this site by hand (`seen.json`). */
  seen?: Seen;
}

/**
 * What only a person can see of a site, tried by the owner by hand and written down for whoever builds its source
 * (`seen.json`, by the source's id): `signIn`, the kind its sign-in has to be, its own page failing in Shiori Desktop's
 * window; `check`, that its check never clears in that window, so its pages need a browser (requests.md).
 */
export interface Seen { on: string; saw: string; signIn?: 'cookies'; check?: 'browser' }
export const seenByOwner = (): Record<string, Seen> => (existsSync(join(ROOT, 'seen.json')) ? JSON.parse(readFileSync(join(ROOT, 'seen.json'), 'utf8')) as Record<string, Seen> : {});
/** One record of each shape people's galleries of `id` keep (`kept/<id>/<shape>.json`), as today's code or an older one's wrote it. */
export const keptRecords = (id: string): { name: string; record: Json }[] => {
  const dir = join(ROOT, 'kept', id);
  return existsSync(dir) ? readdirSync(dir).filter((file) => file.endsWith('.json')).sort().map((file) => ({ name: file.slice(0, -5), record: JSON.parse(readFileSync(join(dir, file), 'utf8')) as Json })) : [];
};

/**
 * What people's galleries carry today, by the key they carry (`today.json`): the site's home, one stored page's key
 * with the ref and the page it is of (and the values its gallery keeps that the key holds, by their names in `extra`),
 * and the form of a stored chapter's ref (a regular expression a ref fits whole). Read from today's code, never
 * written by a source's author.
 */
export interface Today {
  home: string;
  page?: { of: 'item' | 'chapter'; ref: string; n: number; ext: string; key: string; extra?: Record<string, Json> };
  chapter?: string;
}
export const todays = (): Record<string, Today> => (existsSync(join(ROOT, 'today.json')) ? JSON.parse(readFileSync(join(ROOT, 'today.json'), 'utf8')) as Record<string, Today> : {});
const homeOf = (address: unknown) => (typeof address === 'string' ? URL.parse(address)?.hostname.replace(/^www\./, '') : undefined);

/**
 * `options.json`: every order and filter the site's own search and lists offer, by its name there. Each is a sort or a
 * filter of the manifest by its id (a filter may instead be the search's `tags`, `people` or `languages`, or a setting,
 * `setting:languages`), or says why it is left out. `lists`: why a list isn't an order of the search too.
 */
export interface Offered extends OfferedMore {
  seen: string[];
  orders: Record<string, string | { left: string }>;
  filters: Record<string, string | { left: string }>;
  lists?: Record<string, string>;
  /** The call that tells a title's other versions (model.md, S2.12), or why there is none. */
  versions?: 'item' | 'chapters' | { left: string };
  /** Each quality the site gives its pictures in, by its name there (requests.md, S6.4), or why there is one alone. */
  quality?: { left: string } | Record<string, string | { left: string }>;
  api?: Api;
}
/**
 * `options.json`'s `api`: what the site's API can do for a source, its documentation read whole (calls.md, S3.16). `docs`:
 * the documentation's addresses, or where it was looked for; `client`, where there is none: the site's own scripts the requests were read in. `requests`: every request it has that reads something, by its
 * name there, each with the source's call that makes it or why it is left out. Then the three things that are missed:
 * `several`, the request that answers several items at once; `file`, the one that gives a whole work as one file (both by
 * their names in `requests`); `key`, what a key or a sign-in adds. Each says why not where there is none.
 */
export interface Api {
  docs: string[] | { left: string };
  client?: string[] | { left: string };
  requests: Record<string, string | { left: string }>;
  several: string | { left: string };
  file: string | { left: string };
  key: string | { left: string };
}
/** What of `options.json`'s `api` doesn't hold against the source, or null. `has`: whether the source has a call. */
function apiFault(api: Api | undefined, manifest: Manifest, has: (call: string) => unknown): string | null {
  if (!api) return 'options.json has no `api`: whether the site documents an API, every request of it, and what it has for several items at once, for a whole work as one file, and for a key (calls.md, S3.16)';
  const why = (said: unknown) => typeof said === 'object' && said !== null && !!(said as { left?: string }).left?.trim();
  if (Array.isArray(api.docs) ? !api.docs.length || !api.docs.every((at) => URL.parse(at)?.protocol === 'https:') : !why(api.docs)) return 'options.json: `api.docs` names neither the API\'s documentation nor where it was looked for';
  if (!Array.isArray(api.docs) && (Array.isArray(api.client) ? !api.client.length || !api.client.every((at) => URL.parse(at)?.protocol === 'https:') : !why(api.client))) return 'options.json: the site documents no API, and `api.client` doesn\'t name the scripts of its own that were read for its requests: a site\'s client names every one it makes, and more than its pages show';
  const requests = Object.entries(api.requests ?? {});
  if (!requests.length) return 'options.json: `api.requests` lists no request';
  const lost = requests.find(([, as]) => (typeof as === 'string' ? !has(as) : !why(as)));
  if (lost) return `options.json: the API's "${lost[0]}" ${typeof lost[1] === 'string' ? `is \`${lost[1]}\`, a call the source doesn't have` : 'is left out with no reason'}`;
  for (const [name, what] of [['several', 'answers several items at once'], ['file', 'gives a whole work as one file']] as const) {
    const said = api[name];
    if (typeof said === 'string' ? typeof api.requests[said] !== 'string' : !why(said)) return `options.json: \`api.${name}\` names neither the request of \`api.requests\` a call makes that ${what}, nor why there is none`;
  }
  if (typeof api.key === 'string' ? !api.key.trim() : !why(api.key)) return 'options.json: `api.key` says neither what a key or a sign-in adds nor why the source has none';
  if (typeof api.several === 'string' && manifest.details === 'each') return `"${api.several}" answers several items at once, and \`details\` is \`each\`: ask a part's cards together (\`apart\`)`;
  if (typeof api.file === 'string' ? api.requests[api.file] !== 'archive' : has('archive')) return typeof api.file === 'string' ? `"${api.file}" gives a whole work as one file, and \`archive\` doesn't make it` : 'options.json: `api.file` says there is no whole-work file, and the source has `archive`';
  if ((typeof api.key === 'string') !== !!manifest.auth) return manifest.auth ? 'options.json: `api.key` says the source has none, and the manifest declares `auth`' : 'options.json: `api.key` says what a key adds, and the manifest declares no `auth`: declare it, or say why it is left out';
  return null;
}
/** What of `options.json` doesn't hold against the manifest, or null. */
function optionsFault(offered: Offered | undefined, manifest: Manifest): string | null {
  if (!offered) return 'there is no options.json: it lists every order and filter the site\'s own search and lists offer (calls.md, S3.4)';
  const idOf = (one: string | { id: string }) => (typeof one === 'string' ? one : one.id);
  const lists = manifest.lists.map(idOf), sorts = (manifest.search?.sorts ?? []).map(idOf), filters = (manifest.filters ?? []).map((f) => f.id);
  const elsewhere = [...(['tags', 'people', 'languages'] as const).filter((k) => manifest.search?.[k]?.length), ...(manifest.settings ?? []).map((s) => `setting:${s.id}`)];
  if (!offered.seen?.length || !offered.seen.every((at) => URL.parse(at)?.protocol === 'https:')) return 'options.json: `seen` names no page of the site it was read from';
  for (const [kind, has] of [['orders', sorts.length ? sorts : lists], ['filters', [...filters, ...elsewhere]]] as const) {
    const said = offered[kind];
    if (!said) return `options.json has no \`${kind}\``;
    const lost = Object.entries(said).find(([, as]) => (typeof as === 'string' ? !has.includes(as) : !as.left?.trim()));
    if (lost) return `options.json: the site's ${kind === 'orders' ? 'order' : 'filter'} "${lost[0]}" ${typeof lost[1] === 'string' ? `is "${lost[1]}", which the manifest doesn't have` : 'is left out with no reason'}`;
    const unsaid = (kind === 'orders' ? sorts : filters).find((id) => !Object.values(said).includes(id));
    if (unsaid) return `options.json: the manifest's "${unsaid}" is none of the site's ${kind} it names`;
  }
  const made = kindsFault(manifest.filters ?? []) ?? tagsFault(offered, manifest) ?? singleFault(offered, manifest) ?? ordersFault(offered, manifest) ?? layoutFault(manifest);
  if (made) return made;
  const apart = manifest.search && lists.find((id) => !sorts.includes(id) && !(typeof offered.lists?.[id] === 'string' && offered.lists[id].trim()));
  return apart ? `the list "${apart}" isn't an order of the search: make it one, or say in options.json (\`lists\`) why the site's search can't be in that order` : null;
}

export const points = (): Point[] => (JSON.parse(readFileSync(join(ROOT, 'spec/points.json'), 'utf8')) as { points: Point[] }).points;

type Part = { ok: true } | { ok: false; why: string } | { none: string };
const pass: Part = { ok: true };
const failed = (why: string): Part => ({ ok: false, why });
const none = (why: string): Part => ({ none: why });
const sha256 = (base64: string) => createHash('sha256').update(Buffer.from(base64, 'base64')).digest('hex');
const sameRequest = (a: Asked) => requestKey(a);

export function verdicts(e: Evidence): Record<string, Verdict> {
  const { pkg: { manifest, cases, family }, out } = e;
  const ran = new Map(out.ran.map((r) => [r.name, r]));
  // (A case that waits for the owner to sign in was never recorded, and proves nothing yet. One that asks for a recorded
  // picture that isn't on this computer proves nothing here until it's recorded again.)
  const away = picturesAway(cases, e.recordings);
  const awayOf = (ids: string[]) => (ids.length ? `${PICTURE_AWAY}: ${ids.join(', ')} ${ids.length === 1 ? 'asks' : 'ask'} for it, and ${ids.length === 1 ? 'runs' : 'run'} once recorded again` : null);
  // (Nor one that needs a host Shiori Desktop's runner isn't, until that host's runner has recorded it.)
  const done = cases.filter((c) => !waitsForOwner(c) && !waitsForHost(c, givesHere(e.pkg.manifest)) && !away.includes(c.name)).flatMap((c) => { const r = ran.get(c.name); return r ? [{ c, r, faults: caseFaults(c, r, e.answers.get(c.name)) }] : []; });
  const answered = done.filter(({ r }) => !r.error);
  const of = (...calls: string[]) => answered.filter(({ c }) => calls.includes(c.call));
  // Every item and card an answer held, and every chapter.
  const items = answered.flatMap(({ c, r }) => (c.call === 'item' ? [r.value as unknown as Item] : c.call === 'list' || c.call === 'search' ? (r.value as unknown as { items: Item[] }).items : c.call === 'detailsOf' ? r.value as unknown as Item[] : []));
  const rosters = answered.flatMap(({ c, r }): { chapters: Chapter[]; asked: number; name: string }[] => {
    const chapters = c.call === 'chapters' ? (r.value as unknown as { items: Chapter[] }).items : c.call === 'item' ? (r.value as unknown as Item).chapters : undefined;
    return chapters ? [{ chapters, asked: r.asked.length, name: c.name }] : [];
  });
  const chapters = rosters.flatMap((roster) => roster.chapters);
  const refs = out.ran.flatMap((r) => r.refs);
  const findings = out.ran.flatMap((r) => r.findings.map((f) => ({ ...f, name: r.name })));
  const noted = (point: string): Part => {
    const found = findings.filter((f) => f.point === point);
    if (found.length) return failed(found.slice(0, 3).map((f) => `${f.name}: ${f.at} ${f.says}`).join('; '));
    return answered.length ? pass : none('no case answers yet');
  };
  const each = <T>(list: T[], nothing: string, fault: (entry: T) => string | null | undefined): Part => {
    if (!list.length) return none(nothing);
    const faults = list.map(fault).filter((f): f is string => !!f);
    return faults.length ? failed(faults.slice(0, 3).join('; ')) : pass;
  };
  // A site people already have galleries from: by its key, or by its home, so a new id for it is caught (S9.1).
  const noPicture = awayOf(cases.filter((c) => away.includes(c.name) && (c.call === 'page' || c.call === 'cover')).map((c) => c.name)) ?? 'no case answers a picture yet';
  const was = Object.entries(e.today).find(([key, today]) => key === manifest.id || today.home === homeOf(manifest.home));
  const existing = was !== undefined;

  // The cases of `capture.ts` (pages.ts): each as its snapshot must read, and at least one that `shows` the thing.
  const ofPages = (nothing: string, shows: (seen: PageSeen) => string | null): Part => {
    if (!e.pages) return none('the package has no capture.ts');
    let proved = false;
    for (const { case: c, seen } of e.pages) {
      if (!seen || !c.gives) return none(`${c.name} has no snapshot of its page yet (npm run sources -- look ${e.pkg.id} ${c.name})`);
      if (seen.changed) return failed(`${c.name}: the page isn't as it was before it was asked`);
      if (stable(seen) !== stable(c.gives)) return failed(`${c.name}: it now says ${JSON.stringify(seen).slice(0, 300)}, and must say ${JSON.stringify(c.gives).slice(0, 300)}`);
      const said = shows(seen);
      if (said !== null && said !== 'proves') return failed(`${c.name}: ${said}`);
      proved ||= said === 'proves';
    }
    return proved ? pass : none(nothing);
  };

  // What an item says that Browse shows on a card, and no card says.
  const ON_CARDS = ['tags', 'people', 'category', 'language', 'original', 'updated', 'counts.pages', 'counts.chapters'];
  const saidBy = (...calls: string[]) => new Set(of(...calls).flatMap(({ c, r }) => (c.call === 'item' ? [r.value] : c.call === 'detailsOf' ? r.value as Json[] : (r.value as { items: Json[] }).items)).flatMap((one) => [...givenBy(one as unknown as Item)]));
  const bareCards = () => { const cards = saidBy('list', 'search', 'detailsOf'), own = saidBy('item'); return ON_CARDS.filter((name) => own.has(name) && !cards.has(name)); };
  // A point marked not applicable that the package itself shows the site has: what says so.
  const has = (...calls: string[]) => calls.find((call) => out.calls.includes(call));
  const shown: Record<string, () => string | false | undefined> = {
    'S3.3': () => manifest.search && 'the manifest declares `search`',
    'S3.6': () => (manifest.details || ON_CARDS.some((name) => saidBy('list', 'search', 'detailsOf').has(name))) && 'the manifest declares `details` or a card carries them',
    'S9.6': () => !!e.kept?.length && `people's galleries keep records (kept/${manifest.id}/)`,
    'S3.10': () => has('thumbs') && 'the source has `thumbs`', 'S3.11': () => has('archive') && 'the source has `archive`', 'S7.2': () => has('account') && 'the source has `account`',
    'S11.1': () => !!e.pages?.some(({ seen }) => seen?.open && seen.pages.length) && 'capture.ts reads its reader', 'S11.2': () => !!e.pages?.some(({ seen }) => seen?.listed?.length) && 'capture.ts reads its lists',
  };

  // ── The checks the tester owns, by point ──
  const tester: Record<string, () => Part> = {
    'S1.4': () => each(done, 'no case yet', ({ c, r }) => (stable(r.again.value) !== stable(r.value) || r.again.error?.code !== r.error?.code ? `${c.name} answers otherwise in a used frame` : null)),
    'S1.8': () => {
      if (!items.length) return none('no case answers an item or a list yet');
      const filled = new Set([...items.flatMap((item) => [...givenBy(item)]), ...chapters.flatMap((ch) => [...givenByChapter(ch)])]);
      const declared = new Set(manifest.gives);
      const more = [...filled].filter((name) => !declared.has(name)), less = [...declared].filter((name) => !filled.has(name));
      return more.length || less.length ? failed(`${more.length ? `filled and not in \`gives\`: ${more.join(', ')}. ` : ''}${less.length ? `in \`gives\` and filled by no case: ${less.join(', ')}` : ''}`) : pass;
    },
    'S1.10': () => {
      const hosts = declaredHosts(manifest.hosts);
      const refused = done.find(({ r }) => r.error?.message.includes('a host the manifest doesn\'t declare'));
      if (refused) return failed(`${refused.c.name}: ${refused.r.error!.message}`);
      return each(done.flatMap(({ c, r }) => [...r.asked, ...r.again.asked].map((a) => ({ a, name: c.name }))), 'no case asks anything yet', ({ a, name }) => (hosts.fits(new URL(a.url)) ? null : `${name} reached ${new URL(a.url).host}`));
    },
    'S1.12': () => {
      // (Asked with what a gallery kept, an item may answer the ref that gallery is kept under: S9.2.)
      const asked = of('item').filter(({ c, r }) => (c.args[1] as { titleKey?: unknown } | null | undefined)?.titleKey !== (r.value as { ref: string }).ref || (r.value as { ref: string }).ref === c.args[0]);
      if (!asked.length) return none('no case answers an item yet');
      const byLasting = asked.filter(({ c, r }) => (r.value as { ref: string }).ref === c.args[0]);
      if (!byLasting.length) return failed('no case asks an item by the ref it answers');
      const byAnother = asked.filter(({ c, r }) => (r.value as { ref: string }).ref !== c.args[0]);
      return !byAnother.length ? pass : each(byAnother, '', ({ c, r }) => (byLasting.some((other) => other.c.args[0] === (r.value as { ref: string }).ref) ? null : `${c.name} answers the ref ${(r.value as { ref: string }).ref}, which no case asks by`));
    },
    'S3.7': () => {
      const asked = of('item');
      const byLasting = asked.filter(({ c, r }) => (r.value as { ref: string }).ref === c.args[0]);
      if (!byLasting.length) return none('no case asks an item by the ref it answers');
      return each(byLasting, '', (lasting) => {
        const cheaper = asked.find(({ c, r }) => (r.value as { ref: string }).ref === lasting.c.args[0] && c.args[0] !== lasting.c.args[0] && r.asked.length < lasting.r.asked.length);
        return cheaper ? `by its lasting ref (${lasting.c.name}) the item costs ${lasting.r.asked.length} requests, and by another (${cheaper.c.name}) ${cheaper.r.asked.length}` : null;
      });
    },
    'S1.13': () => (existing ? pass : each([...items.map((i) => i.ref), ...chapters.map((ch) => ch.ref)], 'no case answers a ref yet', (ref) => { const fault = refFault(ref); return fault ? `the ref "${ref}" ${fault}` : null; })),
    'S1.14': () => each(refs, 'no case answers a ref yet', (ref) => (ref.error ? `${ref.ref || 'a plain call'}: ${ref.error}` : ref.short === undefined || shortIdFault(ref.short) ? `the short id of "${ref.ref}" ${shortIdFault(ref.short ?? '')}` : null)),
    'S1.15': () => (has('link') && (['item', ...(manifest.kind === 'works' ? [] : ['chapter'])] as const).every((of) => manifest.refs[of as 'item' | 'chapter']?.link) ? failed('the manifest\'s `refs` has a `link` for every ref, and the source has a `link` too, which nothing calls: a template is used first. Leave the template out where code says more') : each(refs.filter((ref) => ref.link), 'no ref has a link', (ref) => {
      const read = ref.reads as { ref?: string; chapter?: string } | null;
      return (ref.of === 'item' ? read?.ref : read?.chapter) === ref.ref ? null : `the link of "${ref.ref}" (${ref.link}) reads back as ${JSON.stringify(read)}`;
    })),
    'S1.16': () => {
      const declared = [...(manifest.words?.category ?? []).map((w) => ({ w, list: DECLARABLE.category })), ...(manifest.words?.rating ?? []).map((w) => ({ w, list: DECLARABLE.rating }))];
      return each(declared, 'the manifest declares no word', ({ w, list }) => (list.some((known) => known.id === w.id && known.name === w.name) ? null : `"${w.id}" (${w.name}) isn't in the spec's list by that spelling and name`));
    },
    'S1.9': () => {
      const lost = Object.entries(manifest.na ?? {}).flatMap(([id, { evidence }]) => { const file = lostFile(evidence); return file ? [`${id}'s evidence is ${file}, which isn't in this repository`] : []; });
      return lost.length ? failed(`${lost.join('; ')}: name what a reader can open, an address, a case or a file that is here`) : pass;
    },
    'S1.17': () => (manifest.icon ? iconAsked(manifest, e.live) : failed('the manifest names no `icon`: the site\'s own at a lasting address, or a small mark drawn for the package where it has none')),
    'S2.1': () => noted('S2.1'), 'S2.2': () => noted('S2.2'), 'S2.3': () => noted('S2.3'), 'S2.4': () => noted('S2.4'),
    'S2.5': () => {
      const twice = each(rosters, 'no case answers a chapter list yet', ({ chapters: list, name }) => (new Set(list.map((ch) => ch.ref)).size === list.length ? null : `${name} gives a chapter's ref twice`));
      // In the order they're read: numbers that fall more often than they rise start from the last. (Some fall: releases of
      // a number, a season that counts again.)
      const turned = each(rosters, '', ({ chapters: list, name }) => {
        const runs = new Map<string, number[]>();
        for (const ch of list) if (ch.number !== undefined) { const key = `${ch.language ?? ''} ${ch.kind ?? ''}`; runs.set(key, [...(runs.get(key) ?? []), ch.number]); }
        const last = [...runs.values()].some((run) => run.reduce((sum, n, i) => (i ? sum + Math.sign(n - run[i - 1]!) : 0), 0) < 0);
        return last ? `${name} lists the last chapter first: a series' chapters come in the order they're read` : null;
      });
      if (rosters.length && !('ok' in turned && turned.ok)) return turned;
      // With none chosen, a whole roster has every language its series says it has: a site may answer one alone unless asked.
      const spoken = new Map(items.flatMap((i) => (i.languages?.length ? [[i.ref, i.languages] as const] : [])));
      for (const { c, r } of of('chapters').filter(({ c }) => c.args[1] == null && !(c.settings?.languages as string[] | undefined)?.length)) {
        const { items: list, next } = r.value as unknown as { items: Chapter[]; next: Json }, says = spoken.get(String(c.args[0]));
        const known = why(e.offered?.languages) && e.offered!.languages!.titles?.includes(String(c.args[0]));
        const missing = next === null && !known ? (says ?? []).filter((lang) => !list.some((ch) => ch.language?.toLowerCase() === lang.toLowerCase())) : [];
        if (missing.length) return failed(`${c.name} lists the whole of "${String(c.args[0])}" with no chapter in ${missing.join(', ')}, which the series says it has: ask the site for every language where none is chosen, or say in options.json (\`languages\`) what showed the site has none to be had, and name the title in its \`titles\``);
      }
      if (!('ok' in twice && twice.ok) || !manifest.settings?.some((s) => s.id === 'languages' && s.kind === 'many')) return twice;
      const setting = manifest.settings.find((s) => s.id === 'languages')!, options = new Set((setting.options ?? []).map((o) => (typeof o === 'string' ? o : o.id).toLowerCase()));
      if (Array.isArray(setting.default) && setting.default.length) return failed('its setting `languages` has a default: none chosen, which is every language, is where it stands');
      const said = each(answered.filter(({ c }) => c.call === 'item' && !('throws' in c && c.throws)), '', ({ c, r }) => ((r.value as unknown as Item).languages?.length ? null : `${c.name} doesn't say the \`languages\` the series has`));
      if (!('ok' in said && said.ok) && !('none' in said)) return said;
      const unnamed = each(chapters.filter((ch) => ch.language !== undefined), '', (ch) => (options.has(ch.language!.toLowerCase()) ? null : `a chapter's language "${ch.language}" is no option of \`languages\``));
      if (!('ok' in unnamed && unnamed.ok) && !('none' in unnamed)) return unnamed;
      // The languages are chosen: a series with no chapter in them lists those it has, at once or in the part after.
      let proved = false;
      for (const { c, r } of of('chapters')) {
        const chosen = c.settings?.languages as string[] | undefined, { items: list, next } = r.value as unknown as { items: Chapter[]; next: Json };
        if (!chosen?.length) continue;
        const rest = list.length || next === null ? list : of('chapters').filter((o) => o.c.args[0] === c.args[0] && stable(o.c.args[1] ?? null) === stable(next)).flatMap((o) => (o.r.value as unknown as { items: Chapter[] }).items);
        if (!list.length && next === null && c.args[1] == null) return failed(`${c.name} lists nothing in the languages chosen (${chosen.join(', ')}): a series with no chapter in them lists those it has`);
        proved ||= rest.length > 0 && rest.every((ch) => ch.language !== undefined && !chosen.includes(ch.language));
      }
      return proved ? pass : none('no case chooses `languages` a series has no chapter in: it lists those it has (a `chapters` case with `settings`)');
    },
    'S2.7': () => each(rosters.filter(({ chapters: list }) => list.some((ch) => ch.kind === 'volume')), 'no case answers a volume', ({ chapters: list, name }) => {
      const first = list.findIndex((ch) => ch.kind === 'volume');
      return list.slice(first).every((ch) => ch.kind === 'volume') ? null : `${name} lists a chapter after a volume`;
    }),
    'S2.10': () => each(of('item'), 'no case answers an item yet', ({ c, r }) => (r.findings.some((f) => f.point === 'L3.4' && f.at.endsWith('extra')) ? `${c.name}: \`extra\` is over its size` : null)),
    'S2.11': () => {
      // derive answers what a kept record holds, or null: it never fails, whatever a record people keep lacks (model.md).
      const refused = cases.find((c) => c.call === 'derive' && c.throws);
      if (refused) return failed(`${refused.name} expects derive to fail as "${refused.throws}": derive answers what a kept record holds, or null, and never fails`);
      return each(of('item'), 'no case answers an item yet', ({ c, r }) => {
        const { stats: _stats, chapters: _chapters, ...item } = r.value as unknown as Item;
        if (!r.derived) return `${c.name} answers no \`extra\`, so nothing can be derived`;
        if (r.derived.error) return `${c.name}: derive failed as "${r.derived.error.code}": ${r.derived.error.message}`;
        if (r.derived.value === null) return `${c.name}: derive(extra) answers null, and \`extra\` is the item's own`;
        const { stats: _derived, ...again } = r.derived.value as unknown as Item;
        return stable(again) === stable(item) ? null : `${c.name}: derive(extra) isn't the item, field for field: ${differs(again as unknown as Json, item as unknown as Json)}`;
      });
    },
    'S3.1': () => {
      const unlisted = listingsFault(e.offered, manifest);
      if (unlisted) return failed(unlisted);
      const idOf = (one: string | { id: string }) => (typeof one === 'string' ? one : one.id), sorts = (manifest.search?.sorts ?? []).map(idOf);
      const front = e.pages ? frontUnproven(e.offered, manifest.home, e.pages.map((p) => p.case), e.live?.lists) : null;
      if (front) return front.fault ? failed(front.fault) : none(`the site's front page: ${front.none!}`);
      const apart = e.pages && manifest.search ? unproven(manifest.lists.map(idOf).filter((id) => !sorts.includes(id) && !e.offered?.unshown?.[id]?.trim()), e.pages.map((p) => p.case), e.live?.lists) : null;
      if (apart) return apart.fault ? failed(apart.fault) : none(apart.none!);
      const parts = of('list', 'search');
      const lists = new Map<string, typeof parts>();
      for (const part of parts) { const key = stable([part.c.call, part.c.args[0], part.c.args[2] ?? null]); lists.set(key, [...(lists.get(key) ?? []), part]); }
      const moving = [...lists.values()].filter((list) => list.length > 1);
      if (!moving.length) return none('no list has two parts among the cases');
      for (const list of moving) {
        const seen = new Set<string>();
        for (const { c, r } of list) for (const item of (r.value as unknown as { items: Item[] }).items) { if (seen.has(item.ref)) return failed(`${c.name} repeats "${item.ref}" of an earlier part`); seen.add(item.ref); }
      }
      return parts.some(({ r }) => (r.value as { next: Json }).next === null) ? pass : none('no case reaches a list\'s last part (`next: null`)');
    },
    'S3.2': () => {
      const listed = new Set(of('list', 'search').flatMap(({ r }) => (r.value as unknown as { items: Item[] }).items.map((item) => item.ref)));
      // (A case that must fail with what it's given beside the ref, a wrong token, is no ref a list gave.)
      const opened = done.filter(({ c }) => c.call === 'item' && listed.has(String(c.args[0])) && !(c.throws && c.args[1] != null));
      return each(opened, 'no case opens a ref a list gave', ({ c, r }) => (r.error ? `${c.name}: a ref a list gave fails as "${r.error.code}"` : null));
    },
    'S3.4': () => {
      const spans = (f: { options?: (string | { id: string })[] }) => (f.options ?? []).map((o) => (typeof o === 'string' ? o : o.id)).filter((id) => SPANS.test(id));
      const window = manifest.filters?.find((f) => spans(f).length > 1);
      if (window) return failed(`the filter "${window.id}" is a window of time (${spans(window).join(', ')}): each is a list of its own, and an order of the search where that takes it`);
      const fault = optionsFault(e.offered, manifest) ?? languagesFault(manifest) ?? choicesFault(e.offered, manifest) ?? uncounted(items, e.offered, manifest) ?? leftInFault(items, manifest) ?? wordsFault(e.offered, manifest);
      if (fault) return failed(fault);
      // What each filter answers is what was asked for, and is something: an empty answer shows nothing of a filter.
      // (What a card leaves out, the title opened or its details say.)
      const told = new Map<string, Item>();
      for (const item of of('item', 'detailsOf').flatMap(({ c, r }) => (c.call === 'item' ? [r.value as unknown as Item] : r.value as unknown as Item[]))) told.set(item.ref, { ...told.get(item.ref), ...item });
      const asks = of('list', 'search').map(({ c, r }) => ({ c, how: (c.args[2] ?? {}) as How, items: (r.value as unknown as { items: Item[] }).items.map((item) => ({ ...told.get(item.ref), ...item })) }));
      for (const { c, how, items: got } of asks) { const wrong = misfit(got, how, manifest); if (wrong) return failed(`${c.name}: ${wrong}`); }
      const chose = (how: How, id: string) => how.filters?.[id] !== undefined;
      const strange = (manifest.filters ?? []).flatMap((f) => (f.options ? asks.flatMap(({ c, how }) => realOf(how.filters?.[f.id]).filter((id) => !f.options!.some((o) => (typeof o === 'string' ? o : o.id) === id)).map((id) => ({ c, f, id }))) : []))[0];
      if (strange) return failed(`${strange.c.name} chooses "${strange.id}" of the filter "${strange.f.id}", which has no such option: no person can choose it`);
      const shut = (manifest.filters ?? []).flatMap((f) => asks.filter(({ how, items: got }) => !got.length && chosenParts(f, how.filters?.[f.id]).includes(`${f.id}.narrow`)).map(({ c }) => ({ c, f })))[0];
      if (shut) return failed(`${shut.c.name} asks for a narrow range of "${shut.f.id}" and finds nothing: a site may refuse one so close. Ask it for wider and leave out what doesn't fit, or choose ends that some titles stand between`);
      const bare = (manifest.filters ?? []).find(({ id }) => asks.some(({ how }) => chose(how, id)) && !asks.some(({ how, items: got }) => chose(how, id) && got.length));
      if (bare) return none(`every case that chooses the filter "${bare.id}" finds nothing, which shows nothing of it: choose what a recorded title has`);
      // Each filter whose meaning the model has a word for is seen to hold on one title at least.
      const partsIn = (how: How) => (manifest.filters ?? []).flatMap((f) => chosenParts(f, how.filters?.[f.id]));
      const shows = new Set(asks.flatMap(({ how, items: got }) => { const mute = untold(got, how, manifest); return got.length ? partsIn(how).filter((part) => !mute.has(part)) : []; }));
      const unseen = asks.flatMap(({ c, how, items: got }) => (got.length ? [...untold(got, how, manifest)].filter(([part]) => partsIn(how).includes(part) && !shows.has(part)).map(([, what]) => ({ c, what, ref: got[0]!.ref })) : []))[0];
      if (unseen) return none(/ alone of them$/.test(unseen.what) ? `${unseen.c.name} asks for ${unseen.what}: choose two the site has a title of each on the part it answers, or open one of each in an \`item\` case where no card says it`
        : `${unseen.c.name} asks for ${unseen.what}, and no title it answers says whether it is: open one of them in an \`item\` case ("${unseen.ref}"), so it can be held against the filter`);
      const at = joined(manifest);
      return !at.length || asks.some(({ how, items: got }) => got.length && at.every((id) => chose(how, id) || partsIn(how).includes(id))) ? pass
        : none(`no case asks for ${at.join(', ')} at once and finds something (a site may join them by "or"): choose what one recorded title has of each`);
    },
    'S2.13': () => {
      if (manifest.adult && !manifest.gives.includes('rating') && !manifest.defaults?.rating) return failed('the site is for adults (`adult`), and nothing says its titles\' rating: `rating` where a title\'s page says it, or `defaults.rating` for the whole site (model.md, Categories and ratings)');
      const fault = fieldsFault(e.offered, manifest) ?? kindUnsaid(of('item').map(({ r }) => r.value as unknown as Item), manifest) ?? sameOfAll(of('item').map(({ r }) => r.value as unknown as Item));
      return fault ? failed(fault) : pass;
    },
    'S2.12': () => {
      const by = e.offered?.versions, told = items.flatMap((i) => (i.related ?? []).filter((r) => r.relation === 'translation'));
      if (by !== 'item' && by !== 'chapters' && !by?.left?.trim()) return failed('options.json has no `versions`: the call that tells a title\'s other versions (`item`, `chapters`), or what was opened to know the site links none');
      const mute = told.find((r) => !r.language);
      if (mute) return failed(`the version "${mute.ref}" of a title doesn't say its \`language\``);
      if (by === 'item') return told.length ? pass : none('no `item` case answers a title with another version (`related`, a `translation`)');
      if (told.length) return failed(`options.json: \`versions\` is ${by === 'chapters' ? '`chapters`' : 'left out'}, and an item answers "${told[0]!.ref}" as its translation`);
      if (by === 'chapters') return chapters.some((ch) => ch.language) ? pass : none('no case answers a chapter with its `language`');
      return pass;
    },
    'S6.4': () => {
      const by = e.offered?.quality, setting = manifest.settings?.find((s) => s.id === 'quality');
      const alone = typeof by?.left === 'string';
      if (!by || !Object.keys(by).length || (alone && !(by.left as string).trim())) return failed('options.json has no `quality`: each quality the site gives its pictures in, by its name there, or what was opened to know there is one alone');
      if (alone) return setting ? failed('options.json: `quality` is left out, and the manifest has the setting') : pass;
      const said = Object.entries(by), unsaid = said.find(([, to]) => (typeof to === 'string' ? !to : !to?.left?.trim()));
      if (unsaid) return failed(`options.json: the quality "${unsaid[0]}" is neither an option of the setting \`quality\` nor left out for a reason`);
      const named = said.flatMap(([, to]) => (typeof to === 'string' ? [to] : []));
      if (!setting) return !named.length ? pass : failed(`the site gives ${named.join(', ')}, and the manifest has no setting \`quality\``);
      const ids = (setting.options ?? []).map((o) => (typeof o === 'string' ? o : o.id));
      if (setting.kind !== 'one' || ids.length < 2 || !ids.includes(setting.default as string)) return failed('the setting `quality` is of the kind `one`, with two options or more, its default the one the site\'s reader shows');
      const odd = [...named.filter((id) => !ids.includes(id)), ...ids.filter((id) => !named.includes(id))][0];
      if (odd) return failed(`"${odd}" is ${ids.includes(odd) ? 'an option of `quality` options.json doesn\'t name' : 'no option of the setting `quality`'}`);
      // Each chosen answers other pictures than the reader's, of the same work.
      const listed = done.filter(({ c, r }) => c.call === 'pages' && !r.error).map(({ c, r }) => ({ c, of: JSON.stringify(c.args[0]), chosen: String(c.settings?.quality ?? setting.default), pages: r.value as unknown as Json[] }));
      for (const id of ids.filter((i) => i !== setting.default)) {
        const its = listed.find((l) => l.chosen === id && listed.some((d) => d.chosen === setting.default && d.of === l.of));
        if (!its) return none(`no \`pages\` case chooses the quality "${id}" of a work another case lists as it stands (\`settings\`)`);
        const plain = listed.find((d) => d.chosen === setting.default && d.of === its.of)!;
        if (plain.pages.length !== its.pages.length) return failed(`${its.c.name} lists ${its.pages.length} pages, and ${plain.c.name} ${plain.pages.length} of the same work`);
        const same = its.pages.findIndex((p, i) => JSON.stringify(p) === JSON.stringify(plain.pages[i]));
        if (same >= 0) return failed(`${its.c.name} answers page ${same + 1} as ${plain.c.name} does: the quality "${id}" is the same picture`);
      }
      return pass;
    },
    'S3.16': () => ((fault) => (fault ? failed(fault) : pass))(apiFault(e.offered?.api, manifest, has)),
    'S3.6': () => {
      const bare = bareCards();
      if (bare.length) return failed(`an item says ${bare.join(', ')}, and no card does: a card gives them in the list's own answer (\`details: inline\`), or by \`detailsOf\` (\`apart\`, \`each\`)`);
      // (How many requests the cards of one call cost says which of the two words is the manifest's.)
      const several = of('detailsOf').filter(({ c }) => c.asks && (c.args[0] as unknown as Item[]).length > 1);
      if (manifest.details === 'apart' || manifest.details === 'each') {
        if (!several.length) return failed('no case asks `detailsOf` of two cards or more: what they cost says whether `details` is `apart` or `each`');
        const cardsOf = (c: Case) => (c.args[0] as unknown as Item[]).length;
        const dear = several.find(({ c }) => c.asks!.length >= cardsOf(c));
        if (dear && manifest.details === 'apart') return failed(`${dear.c.name}: \`detailsOf\` took ${dear.c.asks!.length} requests for ${cardsOf(dear.c)} cards, so \`details\` is \`each\``);
        // (A request for several items takes so many and no more: a part of a list's or a search's own length says it is enough.)
        const longest = Math.max(0, ...of('list', 'search').map(({ r }) => (r.value as unknown as { items: Item[] }).items.length)), most = Math.max(...several.map(({ c }) => cardsOf(c)));
        if (manifest.details === 'apart' && most < longest) return failed(`a part has up to ${longest} cards, and no case asks \`detailsOf\` of more than ${most}: a case asks it of a whole part's`);
        if (!dear && manifest.details === 'each') return failed('`detailsOf` takes fewer requests than it has cards, so `details` is `apart`');
      }
      // The library judges a title by its tags before it is opened: a card that says some says every one.
      const named = (item: Item) => (item.tags ?? []).map((t) => `${t.kind}:${t.name}`);
      const whole = new Map(of('item').map(({ r }) => [(r.value as { ref: string }).ref, r.value as unknown as Item]));
      const both = of('list', 'search', 'detailsOf').flatMap(({ c, r }) => (c.call === 'detailsOf' ? r.value as unknown as Item[] : (r.value as unknown as { items: Item[] }).items).filter((card) => card.tags?.length && whole.has(card.ref)).map((card) => ({ c, card })));
      return !both.length ? pass : each(both, '', ({ c, card }) => {
        const less = named(whole.get(card.ref)!).filter((one) => !named(card).includes(one));
        return less.length ? `${c.name}: the card of "${card.ref}" lacks ${less.length} of its tags (${less.slice(0, 3).join(', ')}): a list that names only some leaves them out, and \`detailsOf\` gives them all` : null;
      });
    },
    'S3.8': () => each(rosters.filter(({ chapters: list }) => list.length >= 3), 'no case answers a list of three chapters or more', ({ chapters: list, asked, name }) => (asked >= list.length ? `${name} took ${asked} requests for ${list.length} chapters` : null)),
    'S3.9': () => {
      const said = new Map<string, number>();
      for (const item of items) if (item.counts?.pages !== undefined) said.set(item.ref, item.counts.pages);
      for (const ch of chapters) if (ch.pages !== undefined) said.set(ch.ref, ch.pages);
      const paged = of('pages');
      if (!paged.length) return none('no case answers a page list yet');
      return each(paged, '', ({ c, r }) => { const count = said.get(String(c.args[0])); return count !== undefined && count !== (r.value as unknown[]).length ? `${c.name} gives ${(r.value as unknown[]).length} pages where the item says ${count}` : null; });
    },
    'S3.10': () => {
      const said = new Map<string, number>();
      for (const item of items) if (item.counts?.pages !== undefined) said.set(item.ref, item.counts.pages);
      for (const ch of chapters) if (ch.pages !== undefined) said.set(ch.ref, ch.pages);
      const parts = of('thumbs').map(({ c, r }) => ({ c, ...(r.value as unknown as { items: { page: number }[]; next: Json }) }));
      if (!parts.length) return none('no case answers thumbnails yet');
      for (const { c, items: got, next } of parts) {
        const count = said.get(String(c.args[0])), last = Math.max(0, ...got.map((t) => t.page));
        if (next === null && count !== undefined && last < count) return failed(`${c.name} ends at page ${last} of ${count}: \`thumbs\` goes on by \`next\` to the last page's`);
      }
      // (A site shows the first of a long work's thumbnails and the rest on further pages: a short one can't tell.)
      return parts.some(({ c, items: got }) => (c.args[1] ?? null) !== null || got.length > LONG) ? pass
        : none(`no case shows a long work's thumbnails to the end: two parts of one, or more than ${LONG} in one part`);
    },
    'S3.12': () => each(out.ran, 'no case yet', (r) => (r.derived?.asked.length ? `${r.name}: derive made ${r.derived.asked.length} request(s)` : r.refs.find((ref) => !ref.ref && ref.error)?.error)),
    'S3.13': () => each(done, 'no case yet', ({ c, faults }) => { const fault = faults.find((f) => f.includes('recorded') || f.includes('recording(s)')); return fault ? `${c.name}: ${fault}` : null; }),
    // (A refusal met while recording is no answer: the case would pass with the source never having read what it asks.)
    'S3.14': () => each(done.filter(({ r }) => r.error), 'no case fails', ({ c, r }) => (c.throws && REFUSED.includes(c.throws) ? `${c.name} expects "${c.throws}", the site turning the source away: it proves nothing. Record it again once the site answers`
      : c.throws === 'sign-in' && c.signedIn ? `${c.name} runs signed in and expects "sign-in": the sign-in isn't kept, or isn't the kind the site takes`
      : !(CODES as readonly string[]).includes(r.error!.code) ? `${c.name} fails with no code` : c.throws !== r.error!.code ? `${c.name} fails as "${r.error!.code}", which its case doesn't expect: ${r.error!.message}` : null)),
    'S4.1': () => {
      const reached = /\b(fetch|XMLHttpRequest|WebSocket|EventSource|setTimeout|setInterval|localStorage|sessionStorage|indexedDB|Worker|importScripts|sendBeacon)\b/;
      const said = out.said.find((line) => /Content Security Policy|Refused to/i.test(line));
      if (said) return failed(`the frame's policy stopped something: ${said}`);
      return each(done, 'no case yet', ({ c, r }) => (r.error && reached.test(r.error.message) ? `${c.name} reached for what the frame doesn't offer: ${r.error.message}` : null));
    },
    'S4.3': () => {
      const byName = new Map(e.recordings.map((r) => [r.name, r]));
      return each(done.flatMap(({ c, r }) => r.asked.map((a) => ({ a, name: c.name }))).filter(({ a }) => a.recording), 'no case asks anything yet', ({ a, name }) => {
        const recorded = declaredHeaders(byName.get(a.recording!)?.request.headers ?? {}, manifest);
        const now = declaredHeaders({ ...a.headers, ...(a.referer ? { referer: a.referer } : {}), ...(a.origin ? { origin: a.origin } : {}) }, manifest);
        return stable(recorded) === stable(now) ? null : `${name}: ${new URL(a.url).host} is now sent ${JSON.stringify(now)}, and was recorded with ${JSON.stringify(recorded)}. Record it again`;
      });
    },
    'S4.4': () => each(done, 'no case yet', ({ c, r }) => {
      const counts = new Map<string, number>();
      // The library's own tries after a failure aren't the source's.
      for (const a of r.asked) if (a.status !== undefined && a.status < 500) counts.set(sameRequest(a), (counts.get(sameRequest(a)) ?? 0) + 1);
      const most = [...counts.entries()].find(([, n]) => n > 2);
      return most ? `${c.name} asked for the same thing ${most[1]} times: ${most[0].split('\n')[0]}` : null;
    }),
    'S6.1': () => {
      const byName = new Map(e.recordings.map((r) => [r.name, r]));
      return each(of('page', 'cover'), noPicture, ({ c, r }) => {
        const picture = r.value as unknown as PictureSeen;
        const from = [...r.asked].reverse().find((a) => a.picture && a.recording);
        return !from ? `${c.name} answered a picture it never fetched` : picture.sha256 !== sha256(byName.get(from.recording!)!.bytes) ? `${c.name}: the picture isn't the one served, byte for byte` : null;
      });
    },
    'S6.3': () => each(of('page', 'cover'), noPicture, ({ c, r }) => ((r.value as unknown as PictureSeen).type === 'image/jxl' ? `${c.name} answers a JXL` : null)),
    'S11.1': () => {
      const shown = ofPages('no case shows a page of a reader yet', ({ open, pages }) => (!open || !pages.length ? null
        : manifest.kind === 'series' && !open.chapter ? 'names no chapter of what is read' : 'proves'));
      const fault = readerFault(e.offered, (e.pages ?? []).filter(({ seen }) => seen?.open && seen.pages.length).map(({ case: c }) => c.name));
      return 'ok' in shown && shown.ok && fault ? failed(fault) : shown;
    },
    // What the owner has seen by hand stands: a sign-in in a window that never lets anyone in, a page behind a check no
    // window of Shiori Desktop's passes.
    'S7.1': () => (e.seen?.signIn && manifest.auth && manifest.auth.kind !== e.seen.signIn ? failed(`its sign-in is of the kind "${manifest.auth.kind}", and the owner has seen that only "${e.seen.signIn}" works (seen.json: ${e.seen.saw})`) : pass),
    'S4.7': () => (e.seen?.check === 'browser' && !manifest.pages?.some((p) => p.check) ? failed(`the owner has seen its check never clear in Shiori Desktop's window (seen.json: ${e.seen.saw}), and no site page of the manifest says \`check\``) : pass),
    'S9.6': () => {
      if (!e.kept?.length) return none(`no record people's galleries of it keep is in kept/${manifest.id}/: ask the owner for one of each shape, never write one`);
      const unread = e.kept.filter(({ record }) => !cases.some((c) => c.call === 'derive' && stable(c.args[0] ?? null) === stable(record)));
      return unread.length ? failed(`no \`derive\` case is asked with the record people keep in kept/${manifest.id}/: ${unread.map((k) => k.name).join(', ')}`) : pass;
    },
    'S11.2': () => ofPages('no case shows a page that lists anything yet', ({ listed }) => {
      const bad = listed?.find((card) => refFault(card.ref) || !card.title);
      return !listed?.length ? null : bad ? (refFault(bad.ref) ? `lists the ref "${bad.ref}", which ${refFault(bad.ref)}` : `lists "${bad.ref}" with no title`) : 'proves';
    }),
    'S8.2': () => {
      const pace = paceOf(manifest.pace);
      // A request is held by the first bucket it fits, as the library holds it.
      const buckets = (manifest.buckets ?? []).map((bucket) => ({
        fits: bucketFits(bucket), interval: bucketInterval(bucket), name: [bucket.method, bucket.match, bucket.path && `(${bucket.path})`].filter(Boolean).join(' '),
      }));
      const bucketOf = (a: Asked) => buckets.findIndex((bucket) => bucket.fits(new URL(a.url), a.method));
      // A step of a redirect is followed at once, within the turn of the request the site led there: a chain is timed
      // by its first request (traffic.md, L2.2). A step is a request to where the answer just before it led.
      const byName = new Map(e.recordings.map((one) => [one.name, one]));
      const led = (before: Asked | undefined, a: Asked) => {
        const answer = before?.recording ? byName.get(before.recording)?.answer : undefined;
        const to = answer && answer.status >= 300 && answer.status < 400 && answer.headers.location;
        return !!to && URL.parse(to, answer.url)?.href === a.url;
      };
      return each(done.filter(({ r }) => r.asked.length), 'no case asks anything yet', ({ c, r }) => {
        const asked = r.asked.filter((a, i) => !led(r.asked[i - 1], a));
        const texts = asked.filter((a) => !a.picture);
        for (let i = 1; i < texts.length; i++) if (texts[i]!.at - texts[i - 1]!.at < pace.interval) return `${c.name}: two requests ${texts[i]!.at - texts[i - 1]!.at} ms apart, where the pace says ${pace.interval}`;
        for (const [at, bucket] of buckets.entries()) {
          const fits = asked.filter((a) => bucketOf(a) === at);
          for (let i = 1; i < fits.length; i++) if (fits[i]!.at - fits[i - 1]!.at < bucket.interval) return `${c.name}: two requests to ${bucket.name} ${fits[i]!.at - fits[i - 1]!.at} ms apart, where its bucket says ${bucket.interval}`;
        }
        return null;
      });
    },
    'S9.1': () => (was![0] === manifest.id ? pass : failed(`people's galleries from ${was![1].home} carry the key "${was![0]}", and this package's id is "${manifest.id}"`)),
    // Every chapter ref an answer gives is of the form today's chapters are kept under (`today.json`).
    'S9.2': () => {
      if (!chapters.length) return manifest.kind === 'works' ? pass : none('no case answers a chapter yet');
      const form = was![1].chapter;
      if (!form) return none('`today.json` has no form of a stored chapter\'s ref for it yet');
      const fits = new RegExp(`^(?:${form})$`);
      return each(chapters, '', (ch) => (fits.test(ch.ref) ? null : `the chapter ref "${ch.ref}" isn't of the form today's chapters are kept under (${form})`));
    },
    // A match moved answers is found in its series' chapter list, as the cases that list that series recorded it.
    // `null` is for a ref that is today's already: one the cases' answers give. An older form always moves.
    'S9.3': () => each(of('moved'), 'no case asks moved yet', ({ c, r }) => {
      const to = r.value as Moved | null;
      if (to === null) return items.some((i) => i.ref === c.args[0]) || chapters.some((ch) => ch.ref === c.args[0]) ? null : `${c.name} answers \`null\` for "${String(c.args[0])}", a ref no case's answer gives`;
      if (typeof to === 'string') return null;
      const listed = answered.flatMap(({ c: other, r: got }): Chapter[] => (other.call === 'chapters' && other.args[0] === to.series ? (got.value as unknown as { items: Chapter[] }).items
        : other.call === 'item' && (got.value as unknown as Item).ref === to.series ? (got.value as unknown as Item).chapters ?? [] : []));
      if (!listed.length) return `${c.name} answers a match in "${to.series}", and no case lists that series' chapters`;
      return matchMoved(to.match, listed) ? null : `${c.name}'s match finds no chapter in "${to.series}" as its cases recorded it`;
    }),
    'S9.4': () => {
      const page = was![1].page;
      if (!page) return none('`today.json` has no stored page\'s key for it yet');
      const rule = page.of === 'chapter' ? manifest.refs.chapter : manifest.refs.item;
      if (!rule) return failed(`today's pages are a ${page.of}'s, and the manifest has no ref rule for one`);
      const named = (manifest.continuity?.pageKey ?? '').match(/\{extra\.[^}:]+/g)?.map((hole) => hole.slice(7)) ?? [];
      const lacking = named.filter((name) => page.extra?.[name] === undefined);
      if (lacking.length) return none(`the key names what the gallery keeps (${lacking.map((name) => `extra.${name}`).join(', ')}), and \`today.json\`'s stored page gives no such value yet`);
      const key = pageKey(manifest, rule, page.ref, page.n, page.ext, page.extra);
      return key === page.key ? pass : failed(`page ${page.n} of "${page.ref}" is stored today as ${page.key}, and this package would look for ${key}`);
    },
    'S8.4': () => {
      const mine = manifest.hosts.map((h) => (typeof h === 'string' ? h : h.host));
      const fault = e.others.find((other) => other.id !== manifest.id && other.hosts.some((h) => mine.includes(typeof h === 'string' ? h : h.host)) && (!manifest.shares || other.shares !== manifest.shares));
      return fault ? failed(`it reaches a host "${fault.id}" also reaches, and they don't name the same \`shares\``) : pass;
    },
  };
  const notBuilt = (what: string) => () => none(`this tester doesn't check ${what} yet`);
  tester['S5.3'] = () => each(done.filter(({ r }) => r.exchanged.length), 'no case asks a site page yet', ({ c, faults }) => {
    const fault = faults.find((f) => f.includes('site page') || f.includes('recording(s)'));
    return fault ? `${c.name}: ${fault}` : null;
  });
  tester['S6.2'] = notBuilt('arranged pictures');
  // A site of a family is its manifest, and a site.ts only for the calls its values can't say: a site that replaces every
  // call is a source of its own. The report counts the calls it replaces (`replaces`).
  tester['S10.1'] = () => {
    if (existsSync(join(e.pkg.dir, 'source.ts'))) return failed('it has a source.ts of its own: a site of a family is its manifest, with a site.ts for what its values can\'t say');
    const replaced = siteReplaces(e.pkg.dir);
    if (replaced === null) return none('the calls its site.ts replaces can\'t be read from it: its defineSite function answers an object written out, key by key');
    return replaced.length && out.calls.length && out.calls.every((call) => replaced.includes(call)) ? failed(`its site.ts replaces every call the source has (${replaced.join(', ')}): it is a source of its own, not a site of its family`) : pass;
  };
  // Every case of the family is recorded for the site, asks what the family's asks with the site's values, and passes.
  tester['S10.2'] = () => {
    const shared = e.pkg.familyCases ?? [];
    if (!shared.length) return none(`its family has no cases yet (families/${family}/cases/)`);
    const unrecorded = e.pkg.unrecorded ?? [];
    const otherwise = shared.filter((f) => { const c = cases.find((one) => one.name === f.name); return c && !unrecorded.includes(f.name) && (c.call !== f.call || stable(c.args) !== stable(f.args)); }).map((f) => f.name);
    if (otherwise.length) return failed(`${otherwise.join(', ')}: the site's record asks otherwise than its family's case, with the site's values put in. Record ${otherwise.length === 1 ? 'it' : 'them'} again`);
    const broken = done.find(({ c, faults }) => shared.some((f) => f.name === c.name) && faults.length);
    if (broken) return failed(`${broken.c.name}: ${broken.faults[0]}`);
    if (unrecorded.length) return none(`${unrecorded.join(', ')} ${unrecorded.length === 1 ? 'is a case' : 'are cases'} of its family not yet recorded for this site (npm run sources -- record ${e.pkg.id} ${unrecorded.join(' ')})`);
    const waits = shared.filter((f) => waitsForOwner(cases.find((c) => c.name === f.name)!)).map((f) => f.name);
    if (waits.length) return none(`${signInWait(manifest)}: ${waits.join(', ')} ${waits.length === 1 ? 'runs' : 'run'} signed in, and ${waits.length === 1 ? 'is' : 'are'} recorded once they have`);
    const lost = awayOf(shared.filter((f) => away.includes(f.name)).map((f) => f.name));
    return lost ? none(lost) : pass;
  };

  // ── Each kind of proof, then each point ──
  const schema = manifestFaults(manifest);
  const proofs: Record<string, (id: string) => Part> = {
    schema: (id) => { const found = schema.filter((f) => f.point === id); return found.length ? failed(found.slice(0, 3).map((f) => `${f.at} ${f.says}`).join('; ')) : pass; },
    lint: (id) => { const found = e.lint.filter((f) => f.point === id && !f.review); return found.length ? failed(found.slice(0, 3).map((f) => `${f.file}${f.line ? `:${f.line}` : ''} ${f.says}`).join('; ')) : pass; },
    // A manifest that doesn't fit yet can't be read by a check: the point stays unproved, and the schema says why. With one
    // that fits, what broke the check is something the package holds.
    tester: (id) => { try { return tester[id]?.() ?? none('the tester has no check for it'); } catch (thrown) { return (schema.length ? none : failed)(`it couldn't be checked: ${thrown instanceof Error ? thrown.message : String(thrown)}`); } },
    case: (id) => {
      const offered = done.filter(({ c }) => c.proves?.includes(id));
      const waits = cases.filter((c) => waitsForOwner(c) && c.proves?.includes(id)).map((c) => c.name);
      if (!offered.length && waits.length) return none(`${signInWait(manifest)}: ${waits.join(', ')} ${waits.length === 1 ? 'runs' : 'run'} signed in, and ${waits.length === 1 ? 'is' : 'are'} recorded once they have`);
      const elsewhere = cases.filter((c) => waitsForHost(c, givesHere(e.pkg.manifest)) && c.proves?.includes(id));
      if (!offered.length && elsewhere.length) return none(`${hostWait(elsewhere.flatMap((c) => neededElsewhere(c, givesHere(e.pkg.manifest))))}: ${elsewhere.map((c) => c.name).join(', ')} ${elsewhere.length === 1 ? 'is' : 'are'} recorded in its runner`);
      const lost = awayOf(cases.filter((c) => away.includes(c.name) && c.proves?.includes(id)).map((c) => c.name));
      if (!offered.length && lost) return none(lost);
      const unrecorded = cases.filter((c) => e.pkg.unrecorded?.includes(c.name) && c.proves?.includes(id)).map((c) => c.name);
      if (!offered.length && unrecorded.length) return none(`${unrecorded.join(', ')}, of its family, ${unrecorded.length === 1 ? 'is' : 'are'} not yet recorded for this site`);
      if (!offered.length) return none('no case is offered as its proof (`proves`)');
      const broken = offered.find(({ faults }) => faults.length);
      return broken ? failed(`${broken.c.name}: ${broken.faults[0]}`) : pass;
    },
    live: (id) => (!e.live ? none('no run against the site yet') : id === 'S3.15' ? worksLive(e)
      : e.live.points[id] === 'pass' ? pass : e.live.points[id] === 'fail' ? failed('it failed against the site') : none('the run against the site didn\'t reach it')),
    review: (id) => (e.accepted.includes(id) ? pass : none('it waits for the owner\'s look')),
  };

  const kind = (point: Point): string | null => (point.owed === 'series' && manifest.kind === 'works' ? 'not a source of series'
    : point.owed === 'works' && manifest.kind === 'series' ? 'not a source of works'
      : point.owed === 'existing' && !existing ? 'no one has galleries from it yet'
        : point.owed === 'family' && !family ? 'not a site of a family' : null);
  const all: Record<string, Verdict> = {};
  for (const point of points().filter((p) => p.of === 'source')) {
    const na = manifest.na?.[point.id];
    const notOwed = kind(point);
    if (notOwed) { all[point.id] = { is: 'n/a', why: notOwed }; continue; }
    if (na) {
      const bare = point.id === 'S3.6' ? tester['S3.6']!() : pass, said = shown[point.id]?.();
      all[point.id] = 'ok' in bare && !bare.ok ? { is: 'fail', why: bare.why } : said ? { is: 'fail', why: `it is marked not applicable, and ${said}` } : { is: 'n/a', why: na.reason, evidence: na.evidence };
      continue;
    }
    const parts = point.proof.map((proof) => proofs[proof]?.(point.id) ?? none(`nothing here proves by "${proof}"`));
    const broken = parts.find((part): part is { ok: false; why: string } => 'ok' in part && !part.ok);
    const lacking = parts.find((part): part is { none: string } => 'none' in part);
    // (Looked for among what the build had, and none found: said so, and not called absent. The site may have one.)
    const unfound = point.owed === 'where' && !shown[point.id]?.() && e.offered?.unfound?.[point.id]?.trim();
    all[point.id] = broken ? { is: 'fail', why: broken.why } : lacking && unfound ? { is: 'n/a', why: `no example was found, though the site may have one: ${unfound}` } : lacking ? { is: 'untested', why: lacking.none } : { is: 'pass' };
  }
  return all;
}

/** The cases that run signed out and have to run signed in (needsSignIn): each records the site's refusal in place of its answer. */
export const signedOutCases = (manifest: Manifest, cases: Case[]): string[] => cases.filter((c) => !c.signedIn && needsSignIn(manifest, c)).map((c) => c.name);

/**
 * The cases that ask the site and have no verdict against it of their own since they were recorded: not asked in the
 * live run (a case added after it, or one that runs signed in left out while the owner wasn't), or recorded again after
 * their verdict. A case asks the site where it lists what it asks (`asks`); one that asks nothing (derive) needs no run.
 */
export function owedLive(e: Pick<Evidence, 'pkg' | 'recordings' | 'exchanges' | 'live'>): string[] {
  const when = new Map<string, number>([...e.recordings, ...e.exchanges ?? []].map((r) => [r.name, Date.parse(r.at)]));
  const verdicts = e.live?.cases ?? {};
  return e.pkg.cases.filter((c) => c.asks.length).filter((c) => {
    if (verdicts[c.name] === undefined) return true;
    const recorded = Math.max(...c.asks.map((name) => when.get(name) ?? 0));
    return recorded > Date.parse(e.live?.asked?.[c.name] ?? e.live!.at);
  }).map((c) => c.name);
}
// S3.15: every case that asks the site answers there as its recordings showed, each by a verdict of its own. A failing
// verdict stands until the case is asked again; one given before the case was recorded again proves nothing.
function worksLive(e: Evidence): Part {
  const owed = owedLive(e);
  const failing = Object.entries(e.live?.cases ?? {}).filter(([name, verdict]) => verdict !== 'same' && !owed.includes(name) && e.pkg.cases.some((c) => c.name === name));
  if (failing.length) return failed(failing.slice(0, 3).map(([name, verdict]) => `${name}: ${verdict}`).join('; '));
  if (owed.length) return none(`${owed.join(', ')} ${owed.length === 1 ? 'asks the site and has' : 'ask the site and have'} no verdict against it since recorded`);
  return pass;
}

// S1.17: a drawn icon stands; the site's own is asked for as the app asks (release.ts iconFault).
function iconAsked(m: Manifest, live: LiveRecord | undefined): Part {
  if (!m.icon!.startsWith('https:')) return pass;
  return live?.icon === 'same' ? pass : live?.icon ? failed(`${live.icon}: give an address that answers it, or a small mark drawn for the package`) : none(`its icon hasn't been asked for as the app asks (npm run sources -- live ${m.id} icon)`);
}
// The first file an `evidence` names that isn't here: one in a folder of this repository that has none by that name, or one
// of the working notes (`.work/`), which no one else has.
function lostFile(evidence: string): string | undefined {
  const folders = readdirSync(ROOT);
  return evidence.replace(/https?:\S+/g, '').match(/[\w.-]+\/[\w./<>-]*/g)?.map((path) => path.replace(/\.$/, ''))
    .find((path) => path.startsWith('.work/') || (folders.includes(path.split('/')[0]!) && !existsSync(join(ROOT, path))));
}

/** What a case that runs signed in waits for: the owner's key, or their sign-in in the site's window. */
export const signInWait = (m: Pick<Manifest, 'auth'>): string => (m.auth?.kind === 'key' ? 'waits for the owner\'s key' : 'waits for the owner to sign in');

/** What waits for the owner before a release (tester.md, Verdicts): each needs their word in `accepted.json`. What looks carried from a site's client is listed by `check`, and waits for no one (S5.2). */
export function waiting(e: Evidence, all: Record<string, Verdict>): string[] {
  const list = points();
  const { manifest } = e.pkg;
  const required = list.filter((p) => p.owed === 'required' && all[p.id]?.is === 'n/a' && !e.accepted.includes(p.id)).map((p) => `${p.id} is required and marked not applicable: ${all[p.id]!.why}`);
  const proved = e.pkg.cases;
  const args = (c: { args?: unknown[] }, at: number) => (Array.isArray(c.args) ? c.args[at] : undefined);
  // Each keyed as accepted.json names it ("list:popular", "search", "filter:period").
  const unproved: [string, string][] = [
    ...(manifest.lists ?? []).map((list) => (typeof list === 'string' ? list : (list as { id: string }).id))
      .filter((id) => !proved.some((c) => c.call === 'list' && args(c, 0) === id)).map((id): [string, string] => [`list:${id}`, `the list "${id}" is declared and no case asks it`]),
    ...(manifest.search && !proved.some((c) => c.call === 'search') ? [['search', 'search is declared and no case asks it'] as [string, string]] : []),
    ...(manifest.filters ?? []).flatMap((f) => {
      const shown = new Set(proved.filter((c) => c.call === 'list' || c.call === 'search').flatMap((c) => chosenParts(f, (args(c, 2) as How | undefined)?.filters?.[f.id])));
      return partsOf(f).filter((part) => !shown.has(part)).map((part): [string, string] => [`filter:${part}`, `the filter "${part}" is declared and no case chooses it${part.endsWith('.narrow') ? ' (both ends, at most 20 apart)' : part.endsWith('.several') ? ' (two of its options at once, a title of each coming back)' : ''}`]);
    }),
    ...(manifest.search?.people ?? []).filter((role) => !proved.some((c) => c.call === 'search' && (args(c, 2) as How | undefined)?.people?.some((p) => p.role === role)))
      .map((role): [string, string] => [`person:${role}`, `a search by a person in the role "${role}" is declared and no case asks it`]),
    ...(manifest.search?.languages?.length && !proved.some((c) => c.call === 'search' && (args(c, 2) as How | undefined)?.language !== undefined)
      ? [['language', 'a search by a language is declared and no case asks it'] as [string, string]] : []),
    ...(manifest.search?.sorts ?? []).slice(1).map((sort) => (typeof sort === 'string' ? sort : (sort as { id: string }).id))
      .filter((id) => !proved.some((c) => (c.call === 'search' || c.call === 'list') && (args(c, 2) as { sort?: unknown } | undefined)?.sort === id))
      .map((id): [string, string] => [`sort:${id}`, `the order "${id}" is declared and no case asks it`]),
  ];
  // (What a sign-in opens: `all` is every case, a site's limits are numbers.)
  const opens: Record<string, string[]> = { adult: ['list', 'search', 'item', 'chapters', 'pages'], bought: ['chapters', 'pages'], original: ['pages', 'page'], archive: ['archive'] };
  for (const what of manifest.auth?.unlocks ?? []) {
    if (opens[what] && !proved.some((c) => c.signedIn && opens[what]!.includes(c.call))) unproved.push([`unlocks:${what}`, `the sign-in is said to unlock "${what}", and no case that runs signed in shows it (${opens[what]!.map((call) => `\`${call}\``).join(', ')})`]);
  }
  return [...required, ...unproved.filter(([key]) => !e.accepted.includes(key)).map(([, why]) => why)];
}

export type { Case, Ran };
