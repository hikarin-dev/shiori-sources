// tools/fits.ts — whether what a search answered is what it was asked for (calls.md, S3.4, S3.5): each title is held against
// every filter, tag, person and language of the case, where the card says the detail. A site may take a filter and ignore
// it, or join several by "or", and answer all the same.
import type { How, Item, Manifest } from './host.ts';
import { languageCode, status } from '../lib/index.ts';

/** This part of the titles has to fit: a site's own index runs a little behind its titles' pages. */
const FITS = .8;
const plain = (word: string) => word.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
const TAGGED = ['genre', 'theme', 'format', 'warning', 'demographic'];

/** Whether a title is what was asked for, or null where its card doesn't say. */
type Holds = (item: Item) => boolean | null;
const known = <T>(value: T | undefined, holds: (value: T) => boolean): boolean | null => (value === undefined ? null : holds(value));

/** What each thing the case asks for means of a title: the filter's id (or `tags`, `people`, `language`), and what is asked in words. */
function asked(how: How, manifest: Manifest): { id: string; what: string; holds: Holds }[] {
  const filters = how.filters ?? {}, all: { id: string; what: string; holds: Holds }[] = [];
  // ("None" and "all" are of the site's own choosing, and no word of a title.)
  const given = (id: string) => [filters[id] ?? []].flat().map(String).filter((one) => one && one !== 'none' && one !== 'all');
  // What is chosen, each by its id and by its name on the control.
  const words = (id: string) => given(id).map((one) => {
    const option = manifest.filters?.find((f) => f.id === id)?.options?.find((o) => (typeof o === 'string' ? o : o.id) === one);
    return [...new Set([one, typeof option === 'object' ? option.name : one])];
  });
  const add = (id: string, holds: Holds) => { if (given(id).length) all.push({ id, what: `${id} ${given(id).join(', ')}`, holds }); };
  const has = (item: Item, names: string[]) => item.tags!.some((tag) => names.some((name) => plain(name) === plain(tag.name)));

  for (const id of TAGGED) {
    const chosen = words(id), out = words(`not-${id}`);
    // (Whether every one is asked for or any, a title has one of them.)
    add(id, (item) => known(item.tags, () => chosen.some((names) => has(item, names))));
    add(`not-${id}`, (item) => known(item.tags, () => (filters['not-all'] ? !out.every((names) => has(item, names)) : !out.some((names) => has(item, names)))));
  }
  // (Typed: "female:glasses, full color", each with its namespace or without.)
  const typed = String(filters.exclude ?? '').split(',').map((word) => word.trim().replace(/^-/, '').split(':')).filter((parts) => parts.at(-1));
  add('exclude', (item) => known(item.tags, (tags) => !tags.some((tag) => typed.some((parts) => plain(parts.at(-1)!) === plain(tag.name) && (parts.length < 2 || tag.kind.endsWith(parts[0]!))))));
  for (const id of ['type', 'category']) add(id, (item) => known(item.category, (is) => words(id).flat().some((word) => plain(word) === plain(is))));
  const ranks = words('rating').flat().filter((word) => ['safe', 'suggestive', 'erotica', 'pornographic'].includes(word));
  if (ranks.length) add('rating', (item) => known(item.rating, (is) => ranks.includes(is)));
  const statuses = words('status').map((names) => names.map(status).find(Boolean));
  if (statuses.length && statuses.every(Boolean)) add('status', (item) => known(item.status, (is) => statuses.includes(is)));
  const year = Number(given('year')[0]), to = Number(given('year-to')[0]), span = manifest.filters?.some((f) => f.id === 'year-to');
  if (year) add('year', (item) => known(item.years?.start, (is) => (span ? is >= year : is === year)));
  if (to) add('year-to', (item) => known(item.years?.start, (is) => is <= to));
  for (const [id, of] of [['pages', 'pages'], ['chapters', 'chapters']] as const) {
    const least = Number(/\d+/.exec(given(id)[0] ?? '')?.[0]), most = Number(/\d+/.exec(given(`${id}-most`)[0] ?? '')?.[0]);
    if (least) add(id, (item) => known(item.counts?.[of], (is) => is >= least));
    if (most) add(`${id}-most`, (item) => known(item.counts?.[of], (is) => is <= most));
  }
  const day = (id: string, end: number) => { const at = Date.parse(given(id)[0] ?? ''); return Number.isNaN(at) ? null : at / 1000 + end; };
  // (A day either way: a site's own day is of its own zone.)
  const after = day('after', -86_400), before = day('before', 2 * 86_400);
  if (after !== null) add('after', (item) => known(item.posted, (is) => is >= after));
  if (before !== null) add('before', (item) => known(item.posted, (is) => is <= before));
  const liked = Number(/\d+/.exec(given('favourites')[0] ?? '')?.[0]);
  if (liked) add('favourites', (item) => known(item.stats?.favourites, (is) => is >= liked));
  add('uploader', (item) => known(item.uploader, (is) => given('uploader').some((name) => plain(name) === plain(is))));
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
  const has = (id: string) => filters.some((f) => f.id === id);
  const ids = [TAGGED.find(has), ['type', 'category'].find(has), ...['language', 'status', 'year'].filter(has)].filter((id): id is string => !!id);
  return search && ids.length > 1 ? ids : [];
}

/** What is asked of `items` that none of them says, so nothing shows whether it holds: each by its id, with its words. */
export const untold = (items: Item[], how: How, manifest: Manifest): Map<string, string> => new Map(asked(how, manifest).filter(({ holds }) => items.every((item) => holds(item) === null)).map(({ id, what }) => [id, what]));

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
