// tools/checks.ts — one verdict per point of the spec for one source (tester.md). The list of points is the
// spec's, never the manifest's: a thing a source leaves out shows as untested until a proof passes or the
// manifest marks it not applicable, with a reason. The checks here run on every source alike, and no package
// can switch one off.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './build.ts';
import { caseFaults, stable } from './cases.ts';
import {
  CODES, bucketInterval, declaredHosts, givenBy, givenByChapter, manifestFaults, paceOf, pattern, refFault, shortIdFault,
  type Chapter, type Item, type Json, type Manifest,
} from './host.ts';
import { DECLARABLE } from '../lib/words.ts';
import type { Package } from './store.ts';
import type { Asked, Case, Loaded, Output, PictureSeen, Ran } from './replay/shapes.ts';

export interface Point { id: string; of: 'source' | 'library' | 'host'; owed?: 'required' | 'where' | 'series' | 'works' | 'existing' | 'family'; proof: string[]; words: string }
export interface Verdict { is: 'pass' | 'fail' | 'untested' | 'n/a'; why?: string; evidence?: string }
/** What a lint finding is, as far as a verdict needs it. */
export interface Linted { point: string; file: string; line?: number; says: string; review?: true }
/** The record of the last run against the real site, where it was made against this code. */
export interface LiveRecord { at: string; sourceHash: string; points: Record<string, 'pass' | 'fail'>; hosts: string[]; requests: number }

export interface Evidence {
  pkg: Package;
  out: Output & { said: string[] };
  /** Each case's accepted answer, by the case's name. */
  answers: Map<string, Json>;
  recordings: Loaded[];
  lint: Linted[];
  /** The other packages' manifests, for what sources share. */
  others: Manifest[];
  live?: LiveRecord;
  /** Points the owner has accepted for this source (`accepted.json`). */
  accepted: string[];
}

export const points = (): Point[] => (JSON.parse(readFileSync(join(ROOT, 'spec/points.json'), 'utf8')) as { points: Point[] }).points;

type Part = { ok: true } | { ok: false; why: string } | { none: string };
const pass: Part = { ok: true };
const failed = (why: string): Part => ({ ok: false, why });
const none = (why: string): Part => ({ none: why });
const sha256 = (base64: string) => createHash('sha256').update(Buffer.from(base64, 'base64')).digest('hex');
const sameRequest = (a: Asked) => `${a.method} ${a.url}\n${a.body ?? ''}`;

export function verdicts(e: Evidence): Record<string, Verdict> {
  const { pkg: { manifest, cases, family }, out } = e;
  const ran = new Map(out.ran.map((r) => [r.name, r]));
  const done = cases.flatMap((c) => { const r = ran.get(c.name); return r ? [{ c, r, faults: caseFaults(c, r, e.answers.get(c.name)) }] : []; });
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
  const existing = manifest.continuity !== undefined;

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
      const refused = done.find(({ r }) => r.error?.message.includes('a host the manifest declares'));
      if (refused) return failed(`${refused.c.name}: ${refused.r.error!.message}`);
      return each(done.flatMap(({ c, r }) => [...r.asked, ...r.again.asked].map((a) => ({ a, name: c.name }))), 'no case asks anything yet', ({ a, name }) => (hosts.fits(new URL(a.url)) ? null : `${name} reached ${new URL(a.url).host}`));
    },
    'S1.12': () => {
      const asked = of('item');
      if (!asked.length) return none('no case answers an item yet');
      const byLasting = asked.filter(({ c, r }) => (r.value as { ref: string }).ref === c.args[0]);
      if (!byLasting.length) return failed('no case asks an item by the ref it answers');
      const byAnother = asked.filter(({ c, r }) => (r.value as { ref: string }).ref !== c.args[0]);
      return !byAnother.length ? pass : each(byAnother, '', ({ c, r }) => {
        const lasting = byLasting.find((other) => other.c.args[0] === (r.value as { ref: string }).ref);
        return !lasting ? `${c.name} answers the ref ${(r.value as { ref: string }).ref}, which no case asks by` : lasting.r.asked.length > r.asked.length ? `by its lasting ref the item costs ${lasting.r.asked.length} requests, by another ${r.asked.length}` : null;
      });
    },
    'S1.13': () => (existing ? pass : each([...items.map((i) => i.ref), ...chapters.map((ch) => ch.ref)], 'no case answers a ref yet', (ref) => { const fault = refFault(ref); return fault ? `the ref "${ref}" ${fault}` : null; })),
    'S1.14': () => each(refs, 'no case answers a ref yet', (ref) => (ref.error ? `${ref.ref || 'a plain call'}: ${ref.error}` : ref.short === undefined || shortIdFault(ref.short) ? `the short id of "${ref.ref}" ${shortIdFault(ref.short ?? '')}` : null)),
    'S1.15': () => each(refs.filter((ref) => ref.link), 'no ref has a link', (ref) => {
      const read = ref.reads as { ref?: string; chapter?: string } | null;
      return (ref.of === 'item' ? read?.ref : read?.chapter) === ref.ref ? null : `the link of "${ref.ref}" (${ref.link}) reads back as ${JSON.stringify(read)}`;
    }),
    'S1.16': () => {
      const declared = [...(manifest.words?.category ?? []).map((w) => ({ w, list: DECLARABLE.category })), ...(manifest.words?.rating ?? []).map((w) => ({ w, list: DECLARABLE.rating }))];
      return each(declared, 'the manifest declares no word', ({ w, list }) => (list.some((known) => known.id === w.id && known.name === w.name) ? null : `"${w.id}" (${w.name}) isn't in the spec's list by that spelling and name`));
    },
    'S2.1': () => noted('S2.1'), 'S2.2': () => noted('S2.2'), 'S2.3': () => noted('S2.3'), 'S2.4': () => noted('S2.4'),
    'S2.5': () => each(rosters, 'no case answers a chapter list yet', ({ chapters: list, name }) => (new Set(list.map((ch) => ch.ref)).size === list.length ? null : `${name} gives a chapter's ref twice`)),
    'S2.7': () => each(rosters.filter(({ chapters: list }) => list.some((ch) => ch.kind === 'volume')), 'no case answers a volume', ({ chapters: list, name }) => {
      const first = list.findIndex((ch) => ch.kind === 'volume');
      return list.slice(first).every((ch) => ch.kind === 'volume') ? null : `${name} lists a chapter after a volume`;
    }),
    'S2.8': () => {
      const locked = new Set(chapters.filter((ch) => ch.lock).map((ch) => ch.ref));
      return each(done.filter(({ c }) => c.call === 'pages' && locked.has(String(c.args[0]))), 'no case asks a locked chapter\'s pages', ({ c, r }) => (r.asked.length ? `${c.name} made ${r.asked.length} request(s) for a locked chapter` : null));
    },
    'S2.10': () => each(of('item'), 'no case answers an item yet', ({ c, r }) => (r.findings.some((f) => f.point === 'L3.4' && f.at.endsWith('extra')) ? `${c.name}: \`extra\` is over its size` : null)),
    'S2.11': () => each(of('item'), 'no case answers an item yet', ({ c, r }) => {
      const { stats: _stats, ...item } = r.value as unknown as Item;
      if (!r.derived) return `${c.name} answers no \`extra\`, so nothing can be derived`;
      if (r.derived.error) return `${c.name}: derive failed as "${r.derived.error.code}": ${r.derived.error.message}`;
      const { stats: _derived, ...again } = r.derived.value as unknown as Item;
      return stable(again) === stable(item) ? null : `${c.name}: derive(extra) isn't the item, field for field`;
    }),
    'S3.1': () => {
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
      const opened = done.filter(({ c }) => c.call === 'item' && listed.has(String(c.args[0])));
      return each(opened, 'no case opens a ref a list gave', ({ c, r }) => (r.error ? `${c.name}: a ref a list gave fails as "${r.error.code}"` : null));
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
    'S3.12': () => each(out.ran, 'no case yet', (r) => (r.derived?.asked.length ? `${r.name}: derive made ${r.derived.asked.length} request(s)` : r.refs.find((ref) => !ref.ref && ref.error)?.error)),
    'S3.13': () => each(done, 'no case yet', ({ c, faults }) => { const fault = faults.find((f) => f.includes('recorded') || f.includes('recording(s)')); return fault ? `${c.name}: ${fault}` : null; }),
    'S3.14': () => each(done.filter(({ r }) => r.error), 'no case fails', ({ c, r }) => (!(CODES as readonly string[]).includes(r.error!.code) ? `${c.name} fails with no code` : c.throws !== r.error!.code ? `${c.name} fails as "${r.error!.code}", which its case doesn't expect: ${r.error!.message}` : null)),
    'S4.1': () => {
      const reached = /\b(fetch|XMLHttpRequest|WebSocket|EventSource|setTimeout|setInterval|localStorage|sessionStorage|indexedDB|Worker|importScripts|sendBeacon)\b/;
      const said = out.said.find((line) => /Content Security Policy|Refused to/i.test(line));
      if (said) return failed(`the frame's policy stopped something: ${said}`);
      return each(done, 'no case yet', ({ c, r }) => (r.error && reached.test(r.error.message) ? `${c.name} reached for what the frame doesn't offer: ${r.error.message}` : null));
    },
    'S4.3': () => {
      const byName = new Map(e.recordings.map((r) => [r.name, r]));
      return each(done.flatMap(({ c, r }) => r.asked.map((a) => ({ a, name: c.name }))).filter(({ a }) => a.recording), 'no case asks anything yet', ({ a, name }) => {
        const recorded = byName.get(a.recording!)?.request.headers ?? {};
        const now = { ...a.headers, ...(a.referer ? { referer: a.referer } : {}), ...(a.origin ? { origin: a.origin } : {}) };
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
      return each(of('page', 'cover'), 'no case answers a picture yet', ({ c, r }) => {
        const picture = r.value as unknown as PictureSeen;
        const from = [...r.asked].reverse().find((a) => a.picture && a.recording);
        return !from ? `${c.name} answered a picture it never fetched` : picture.sha256 !== sha256(byName.get(from.recording!)!.bytes) ? `${c.name}: the picture isn't the one served, byte for byte` : null;
      });
    },
    'S6.3': () => each(of('page', 'cover'), 'no case answers a picture yet', ({ c, r }) => ((r.value as unknown as PictureSeen).type === 'image/jxl' ? `${c.name} answers a JXL` : null)),
    'S8.2': () => {
      const pace = paceOf(manifest.pace);
      const buckets = (manifest.buckets ?? []).map((bucket) => { const cut = bucket.match.indexOf('/'); return { host: pattern(cut < 0 ? bucket.match : bucket.match.slice(0, cut)), path: cut < 0 ? '/' : bucket.match.slice(cut), interval: bucketInterval(bucket), match: bucket.match }; });
      return each(done.filter(({ r }) => r.asked.length), 'no case asks anything yet', ({ c, r }) => {
        const texts = r.asked.filter((a) => !a.picture);
        for (let i = 1; i < texts.length; i++) if (texts[i]!.at - texts[i - 1]!.at < pace.interval) return `${c.name}: two requests ${texts[i]!.at - texts[i - 1]!.at} ms apart, where the pace says ${pace.interval}`;
        for (const bucket of buckets) {
          const fits = r.asked.filter((a) => { const url = new URL(a.url); return bucket.host.fits(url.hostname, url.port) && url.pathname.startsWith(bucket.path); });
          for (let i = 1; i < fits.length; i++) if (fits[i]!.at - fits[i - 1]!.at < bucket.interval) return `${c.name}: two requests to ${bucket.match} ${fits[i]!.at - fits[i - 1]!.at} ms apart, where its bucket says ${bucket.interval}`;
        }
        return null;
      });
    },
    'S8.4': () => {
      const mine = manifest.hosts.map((h) => (typeof h === 'string' ? h : h.host));
      const fault = e.others.find((other) => other.id !== manifest.id && other.hosts.some((h) => mine.includes(typeof h === 'string' ? h : h.host)) && (!manifest.shares || other.shares !== manifest.shares));
      return fault ? failed(`it reaches a host "${fault.id}" also reaches, and they don't name the same \`shares\``) : pass;
    },
  };
  const notBuilt = (what: string) => () => none(`this tester doesn't check ${what} yet`);
  tester['S5.3'] = notBuilt('site pages');
  tester['S6.2'] = notBuilt('arranged pictures');
  tester['S10.1'] = notBuilt('families');
  tester['S10.2'] = notBuilt('families');

  // ── Each kind of proof, then each point ──
  const schema = manifestFaults(manifest);
  const proofs: Record<string, (id: string) => Part> = {
    schema: (id) => { const found = schema.filter((f) => f.point === id); return found.length ? failed(found.slice(0, 3).map((f) => `${f.at} ${f.says}`).join('; ')) : pass; },
    lint: (id) => { const found = e.lint.filter((f) => f.point === id && !f.review); return found.length ? failed(found.slice(0, 3).map((f) => `${f.file}${f.line ? `:${f.line}` : ''} ${f.says}`).join('; ')) : pass; },
    // A manifest that doesn't fit yet can't be read by a check: the point stays unproved, and the schema says why.
    tester: (id) => { try { return tester[id]?.() ?? none('the tester has no check for it'); } catch (thrown) { return none(`it couldn't be checked: ${thrown instanceof Error ? thrown.message : String(thrown)}`); } },
    case: (id) => {
      const offered = done.filter(({ c }) => c.proves?.includes(id));
      if (!offered.length) return none('no case is offered as its proof (`proves`)');
      const broken = offered.find(({ faults }) => faults.length);
      return broken ? failed(`${broken.c.name}: ${broken.faults[0]}`) : pass;
    },
    live: (id) => (!e.live ? none('no run against the site yet') : e.live.points[id] === 'pass' ? pass : e.live.points[id] === 'fail' ? failed('it failed against the site') : none('the run against the site didn\'t reach it')),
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
    if (na) { all[point.id] = { is: 'n/a', why: na.reason, evidence: na.evidence }; continue; }
    const parts = point.proof.map((proof) => proofs[proof]?.(point.id) ?? none(`nothing here proves by "${proof}"`));
    const broken = parts.find((part): part is { ok: false; why: string } => 'ok' in part && !part.ok);
    const lacking = parts.find((part): part is { none: string } => 'none' in part);
    all[point.id] = broken ? { is: 'fail', why: broken.why } : lacking ? { is: 'untested', why: lacking.none } : { is: 'pass' };
  }
  return all;
}

/** What waits for the owner before a release (tester.md, Verdicts): each needs their word in `accepted.json`. */
export function waiting(e: Evidence, all: Record<string, Verdict>): string[] {
  const list = points();
  const required = list.filter((p) => p.owed === 'required' && all[p.id]?.is === 'n/a' && !e.accepted.includes(p.id)).map((p) => `${p.id} is required and marked not applicable: ${all[p.id]!.why}`);
  const copies = e.lint.filter((f) => f.review && !e.accepted.includes(f.point)).map((f) => `${f.file}${f.line ? `:${f.line}` : ''} may be a copy of the site's own client (${f.point}): ${f.says}`);
  return [...required, ...copies];
}

export type { Case, Ran };
