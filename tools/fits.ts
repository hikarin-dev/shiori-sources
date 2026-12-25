// tools/fits.ts — whether what a search answered is what it was asked for (calls.md, S3.4, S3.5): each title is held against
// every filter, tag, person and language of the case, where the card says the detail. A site may take a filter and ignore
// it, or join several by "or", and answer all the same.
import type { How, Item, Manifest } from './host.ts';
import { languageCode, status } from '../lib/index.ts';
import { TAGGED, chosenParts, lists, realOf } from './offered.ts';

/** This part of the titles has to fit: a site's own index runs a little behind its titles' pages. */
const FITS = .8;
const plain = (word: string) => word.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

/** Whether a title is what was asked for, or null where its card doesn't say. */
type Holds = (item: Item) => boolean | null;
/** What a filter of numbers or days is held against, by its id. */
const MEASURES: Record<string, (item: Item) => number | undefined> = {
  year: (item) => item.years?.start, posted: (item) => item.posted, chapters: (item) => item.counts?.chapters, pages: (item) => item.counts?.pages, favourites: (item) => item.stats?.favourites,
};
const known = <T>(value: T | undefined, holds: (value: T) => boolean): boolean | null => (value === undefined ? null : holds(value));

/**
 * What each thing the case asks for means of a title: the filter's part (`offered.ts` `partsOf`; or `tags`, `people`, `language`), and
 * what is asked in words.
 */
function asked(how: How, manifest: Manifest): { id: string; what: string; holds: Holds }[] {
  const filters = how.filters ?? {}, all: { id: string; what: string; holds: Holds }[] = [], options = lists(manifest);
  // ("None" and "all" are of the site's own choosing, and no word of a title.)
  const real = realOf;
  const given = (id: string) => real(typeof filters[id] === 'object' && !Array.isArray(filters[id]) ? undefined : filters[id]);
  // What is chosen, each by its id and by its name on the control.
  const wordsOf = (list: string, chosen: string[]) => chosen.map((one) => {
    const option = options.find((l) => l.id === list)?.options.find((o) => (typeof o === 'string' ? o : o.id) === one);
    return [...new Set([one, typeof option === 'object' ? option.name ?? one : one])];
  });
  const words = (id: string) => wordsOf(id, given(id));
  const add = (id: string, holds: Holds, what = `${id} ${given(id).join(', ')}`) => { all.push({ id, what, holds }); };
  const has = (item: Item, names: string[]) => item.tags!.some((tag) => names.some((name) => plain(name) === plain(tag.name)));

  for (const f of manifest.filters ?? []) {
    if (f.kind === 'range') {
      const { from, to } = (filters[f.id] ?? {}) as { from?: number | string; to?: number | string };
      const of = MEASURES[f.id];
      // (A day either way: a site's own day is of its own zone.)
      const least = typeof from === 'string' ? Date.parse(from) / 1000 - 86_400 : from, most = typeof to === 'string' ? Date.parse(to) / 1000 + 2 * 86_400 : to;
      if (of && least !== undefined) add(`${f.id}.from`, (item) => known(of(item), (is) => is >= least), `${f.id} from ${from}`);
      if (of && most !== undefined) add(`${f.id}.to`, (item) => known(of(item), (is) => is <= most), `${f.id} to ${to}`);
    }
    if (f.kind === 'tags') {
      const value = (filters[f.id] ?? {}) as { in?: string[]; out?: string[]; match?: string; matchOut?: string };
      const chosen = (f.groups ?? []).map((g) => { const ids = g.options.map((o) => (typeof o === 'string' ? o : o.id)); const of = (from?: string[]) => wordsOf(g.id, real(from).filter((id) => ids.includes(id))); return { id: g.id, within: of(value.in), out: of(value.out) }; });
      const within = chosen.flatMap((g) => g.within), out = chosen.flatMap((g) => g.out), said = (names: string[][]) => names.map((one) => one[0]).join(', ');
      // All of those chosen, in whichever group, or any one; and none of those left out, or not every one.
      const any = (value.match ?? f.match?.[0] ?? 'all') === 'any', every = (value.matchOut ?? f.matchOut?.[0] ?? 'any') === 'all';
      const holds: Holds = (item) => known(item.tags, () => (any ? within.some((names) => has(item, names)) : within.every((names) => has(item, names))));
      const lacks: Holds = (item) => known(item.tags, () => (every ? !out.every((names) => has(item, names)) : !out.some((names) => has(item, names))));
      for (const g of chosen) {
        if (g.within.length) add(`${f.id}.${g.id}`, holds, `${any ? 'any' : 'all'} of ${said(within)}`);
        if (g.out.length) add(`${f.id}.not.${g.id}`, lacks, `none with ${every ? 'all' : 'any'} of ${said(out)}`);
      }
    }
  }
  // (Words: "female:glasses", "full color", each with its namespace or without.)
  const typed = given('exclude').map((word) => word.trim().replace(/^-/, '').split(':')).filter((parts) => parts.at(-1));
  if (typed.length) add('exclude', (item) => known(item.tags, (tags) => !tags.some((tag) => typed.some((parts) => plain(parts.at(-1)!) === plain(tag.name) && (parts.length < 2 || tag.kind.endsWith(parts[0]!))))));
  if (given('demographic').length) add('demographic', (item) => known(item.tags, () => words('demographic').some((names) => has(item, names))));
  for (const id of ['type', 'category']) if (given(id).length) add(id, (item) => known(item.category, (is) => words(id).flat().some((word) => plain(word) === plain(is))));
  const ranks = words('rating').flat().filter((word) => ['safe', 'suggestive', 'erotica', 'pornographic'].includes(word));
  if (ranks.length) add('rating', (item) => known(item.rating, (is) => ranks.includes(is)));
  const statuses = words('status').map((names) => names.map(status).find(Boolean));
  if (statuses.length && statuses.every(Boolean)) add('status', (item) => known(item.status, (is) => statuses.includes(is)));
  const made = words('original').map((names) => names.map(languageCode).find(Boolean));
  if (made.length && made.every(Boolean)) add('original', (item) => known(item.original, (is) => made.includes(is)));
  // A number alone: that year, else at least so many.
  const year = Number(given('year')[0]);
  if (year) add('year', (item) => known(item.years?.start, (is) => is === year));
  for (const id of ['chapters', 'pages', 'favourites']) { const least = Number(given(id)[0]); if (least) add(id, (item) => known(MEASURES[id]!(item), (is) => is >= least)); }
  if (given('uploader').length) add('uploader', (item) => known(item.uploader, (is) => given('uploader').some((name) => plain(name) === plain(is))));
  const spoken = [...words('language').map((names) => names.map(languageCode).find(Boolean)), ...(how.language ? [languageCode(how.language)] : [])];
  if (spoken.length && spoken.every(Boolean)) all.push({ id: 'language', what: `language ${spoken.join(', ')}`, holds: (item) => (item.languages ? spoken.some((one) => item.languages!.some((is) => is.toLowerCase() === one!.toLowerCase())) : known(item.language, (is) => spoken.includes(is))) });
  for (const { name, kind } of how.tags ?? []) all.push({ id: 'tags', what: `tag ${name}`, holds: (item) => known(item.tags, (tags) => tags.some((tag) => plain(tag.name) === plain(name) && (!kind || kind === 'tag' || tag.kind === kind || tag.kind === 'tag'))) });
  for (const { name } of how.people ?? []) all.push({ id: 'people', what: `person ${name}`, holds: (item) => known(item.people, (people) => people.some((one) => plain(one.name).includes(plain(name)))) });
  return all;
}

/**
 * The filters a card itself shows the truth of, for the one case that asks for all of them at once (S3.4): a site that
 * ignores one, or joins them by "or", is seen there and nowhere else. Fewer than two have nothing to join.
 */
export function joined({ filters = [], search }: Manifest): string[] {
  const has = (id: string) => filters.some((f) => f.id === id), group = filters.find((f) => f.id === 'tags')?.groups?.find((g) => TAGGED.includes(g.id));
  const ids = [group && `tags.${group.id}`, ['type', 'category'].find(has), ['language', 'status'].filter(has), filters.find((f) => f.id === 'year' && f.kind === 'range') ? 'year.from' : has('year') && 'year'].flat().filter((id): id is string => !!id);
  return search && ids.length > 1 ? ids : [];
}

/**
 * The ways of joining several tags that `items` show nothing of (`offered.ts` `partsOf`): "any" is only seen by a title that has one of them
 * and lacks another, chosen from two groups where the filter has two; "all" of those left out, by a title that has one of them.
 */
function unjoined(items: Item[], how: How, manifest: Manifest): Map<string, string> {
  const out = new Map<string, string>();
  for (const f of manifest.filters ?? []) {
    if (f.kind !== 'tags') continue;
    const value = (how.filters?.[f.id] ?? {}) as { in?: string[]; out?: string[]; match?: string; matchOut?: string };
    const named = (ids: string[] = []) => (f.groups ?? []).flatMap((g) => g.options.filter((o) => ids.includes(typeof o === 'string' ? o : o.id)).map((o) => ({ group: g.id, names: typeof o === 'string' ? [o] : [o.id, o.name] })));
    const has = (item: Item, one: { names: string[] }) => !!item.tags?.some((tag) => one.names.some((name) => plain(name) === plain(tag.name)));
    const within = named(value.in), without = named(value.out), told = items.filter((item) => item.tags);
    const apart = within.some((a) => within.some((b) => (f.groups!.length < 2 || a.group !== b.group) && told.some((item) => has(item, a) && !has(item, b))));
    if (value.match === 'any' && !apart) out.set(`${f.id}.match.any`, `any of ${value.in?.join(', ')}, chosen from two groups of tags where there are two: a title with one and not the other shows it`);
    if (value.matchOut === 'all' && !told.some((item) => without.some((one) => has(item, one)))) out.set(`${f.id}.matchOut.all`, `none with all of ${value.out?.join(', ')}: a title with one of them shows it`);
  }
  return out;
}

/**
 * The filters asked for several choices at once of which `items` don't show each, by a title that is that one and none of the others:
 * a site may answer the first or the last alone, or (a title in several languages) those that have them all.
 */
function unsplit(items: Item[], how: How, manifest: Manifest): Map<string, string> {
  const out = new Map<string, string>();
  for (const f of manifest.filters ?? []) {
    const chosen = how.filters?.[f.id], several = `${f.id}.several`;
    if (!chosenParts(f, chosen).includes(several)) continue;
    const each = realOf(chosen).map((one) => ({ one, holds: asked({ filters: { [f.id]: [one] } }, manifest)[0]?.holds }));
    const lost = each.filter(({ one, holds }) => holds && !items.some((item) => holds(item) && !each.some((other) => other.one !== one && other.holds?.(item)))).map(({ one }) => one);
    if (lost.length) out.set(several, `any of ${realOf(chosen).join(', ')}, and no title is said to be ${lost.join(', nor one ')} alone of them`);
  }
  return out;
}

/** What is asked of `items` that none of them says, so nothing shows whether it holds: each by its id, with its words. */
export const untold = (items: Item[], how: How, manifest: Manifest): Map<string, string> => new Map([...unjoined(items, how, manifest), ...unsplit(items, how, manifest), ...asked(how, manifest).filter(({ holds }) => items.every((item) => holds(item) === null)).map(({ id, what }): [string, string] => [id, what])]);

/** What `items`, the answer to a search or a list asked `how`, doesn't fit of it; null where all it can tell holds. */
export function misfit(items: Item[], how: How, manifest: Manifest): string | null {
  for (const { what, holds } of asked(how, manifest)) {
    const said = items.map((item) => ({ item, fits: holds(item) })).filter(({ fits }) => fits !== null), wrong = said.filter(({ fits }) => !fits);
    if (said.length - wrong.length < said.length * FITS) return `it asks for ${what}, and ${wrong.length} of the ${said.length} titles that say aren't so (${JSON.stringify(wrong[0]!.item.title).slice(0, 80)}): the site ignores it, or joins what is asked by "or"`;
  }
  return null;
}

/** S2.13: what two titles say word for word is what the site writes on every page. Titles the other names as related (its versions, its series) may well agree. */
export function sameOfAll(items: Item[]): string | null {
  const said = (item: Item): [string, string | undefined][] => [
    ['description', item.description === undefined ? undefined : JSON.stringify(item.description)],
    ['related titles', (item.related?.length ?? 0) > 1 ? item.related!.map((one) => one.ref).join(' ') : undefined]];
  for (const [i, one] of items.entries()) for (const other of items.slice(i + 1)) {
    if (one.ref === other.ref || JSON.stringify(one.title) === JSON.stringify(other.title) || one.related?.some((r) => r.ref === other.ref) || other.related?.some((r) => r.ref === one.ref)) continue;
    const same = said(one).find(([, words], at) => words !== undefined && words === said(other)[at]![1]);
    if (same) return `"${one.ref}" and "${other.ref}" have the same ${same[0]}: what the site writes on every title's page says nothing of one`;
  }
  return null;
}
