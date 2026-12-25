// tools/offered.ts — what a site offers against what its source gives, as `options.json` says it (package.md): the
// details its pages tell of a title (S2.13), its lists (S3.1), what its search box understands (S3.4), and the ways its
// reader shows a chapter (S11.1). A checker can't open the site: it holds the author to an answer for each, so that what
// is left out is left out in words, never by oversight.
import type { Manifest } from './host.ts';

export type Left = { left: string };

/**
 * A search's filters in the order every source gives them (package.md, Filters): what a person decides first comes first, a
 * filter that leaves out right after the one that chooses the same. One the table doesn't name stands where `OTHERS` is.
 */
export const FILTER_ORDER = [
  'rating', 'type', 'category',
  'language', 'original',
  'genre', 'not-genre', 'theme', 'not-theme', 'any', 'demographic', 'not-demographic', 'exclude',
  'status', 'year', 'year-to', 'before',
  'chapters', 'chapters-most', 'pages', 'pages-most',
  'stars', 'hot',
  'collection', 'uploader',
  'only', 'hide',
  'lift',
] as const;
const OTHERS = FILTER_ORDER.indexOf('lift') - .5;
const placeOf = (id: string) => { const at = (FILTER_ORDER as readonly string[]).indexOf(id); return at < 0 ? OTHERS : at; };
/** `filters` as they belong. */
export const inOrder = (filters: string[]): string[] => filters.toSorted((a, b) => placeOf(a) - placeOf(b));
/**
 * S3.4: several filters that are each only on or off. What a site asks as a row of boxes under one name is one filter (`many`),
 * its boxes the options; `any` alone is of another kind (how the genres chosen combine), and one box by itself is a `toggle`.
 */
export function togglesFault(filters: NonNullable<Manifest['filters']>): string | null {
  const alone = filters.filter((f) => f.kind === 'toggle' && f.id !== 'any').map((f) => f.id);
  return alone.length > 1 ? `the filters ${alone.map((id) => `"${id}"`).join(', ')} are each a \`toggle\`: boxes to tick are options of one filter of the kind \`many\`, under the question they answer (package.md, Filters: \`only\`, \`hide\`, \`lift\`)` : null;
}
export interface OfferedMore {
  /** Each detail of the model the source doesn't give, by its name in `gives` (several, by commas), with what was opened to know the site doesn't say it. */
  fields?: Record<string, string>;
  /** Every list and ranking the site shows a visitor, by its name there: the manifest's list or the search's order that is it. */
  listings?: Record<string, string | Left>;
  /** What the site's search box understands beside plain words, as it is typed there: what of the source says it, or `typed`. */
  words?: Left | Record<string, string | Left>;
  /** Languages the site names on a title with no chapter in them to be had: what showed that (S2.5). */
  languages?: Left;
  /** Each way the site's reader shows pages, by its name there: the case of `capture.ts` that shows it. */
  reader?: Record<string, string | Left>;
}

const BOTH = ['altTitles', 'description', 'cover', 'people', 'tags', 'category', 'rating', 'original', 'updated', 'direction', 'links', 'related',
  'stats.score', 'stats.votes', 'stats.favourites', 'stats.views'];
const WORKS = ['language', 'posted', 'uploader', 'counts.pages', 'pageHints'];
const SERIES = ['languages', 'status', 'years', 'schedule', 'counts.chapters', 'chapter.number', 'chapter.title', 'chapter.posted', 'chapter.groups',
  'chapter.language', 'chapter.volume', 'chapter.pages', 'chapter.thumbnail'];
/** The details of the model a source answers for: given, or said why not. (Volumes, locks and thumbnails have points of their own.) */
export const owedFields = (kind: Manifest['kind']): string[] => [...BOTH, ...(kind === 'series' ? [] : WORKS), ...(kind === 'works' ? [] : SERIES)];

/** The details the manifest's `defaults` says for every title of the site, so no answer needs to. */
const byDefault = ({ defaults }: Manifest): string[] => [
  ...(defaults?.language ? ['language', 'languages', 'chapter.language'] : []), ...(defaults?.rating ? ['rating'] : []), ...(defaults?.direction ? ['direction'] : [])];

/** Whether something is left out in words. */
export const why = (said: unknown): boolean => typeof said === 'object' && said !== null && !Array.isArray(said) && typeof (said as Left).left === 'string' && !!(said as Left).left.trim();
const entries = (of: unknown): [string, unknown][] => (typeof of === 'object' && of !== null && !Array.isArray(of) ? Object.entries(of) : []);
const idOf = (one: string | { id: string }) => (typeof one === 'string' ? one : one.id);

/** S2.13: a detail the source neither gives nor explains; or one explained and given. Null where all hold. */
export function fieldsFault(offered: OfferedMore | undefined, m: Manifest): string | null {
  const said = new Map(entries(offered?.fields).flatMap(([names, reason]) => names.split(',').map((name) => [name.trim(), reason] as const)));
  const owed = owedFields(m.kind);
  const strange = [...said.keys()].find((name) => !owed.includes(name));
  if (strange !== undefined) return `options.json: \`fields\` names "${strange}", which is none of the details a source answers for (${owed.join(', ')})`;
  const both = [...said.keys()].find((name) => m.gives.includes(name));
  if (both) return `options.json: \`fields\` says why "${both}" is left out, and the source gives it`;
  const bare = [...said].find(([, reason]) => typeof reason !== 'string' || !reason.trim());
  if (bare) return `options.json: \`fields\` leaves "${bare[0]}" out with no reason (a text: what was opened to know the site doesn't say it)`;
  const lost = owed.filter((name) => !m.gives.includes(name) && !said.has(name) && !byDefault(m).includes(name));
  return lost.length ? `the source gives no ${lost.join(', ')}, and options.json (\`fields\`) doesn't say why: open a title's page and the API's answer whole, and give each the site says` : null;
}

/** S3.1: a list the site shows that no list or order of the source is, or a list of the source the site isn't said to have. */
export function listingsFault(offered: OfferedMore | undefined, m: Manifest): string | null {
  const said = entries(offered?.listings);
  if (!said.length) return 'options.json has no `listings`: every list and ranking the site shows a visitor (its front page\'s, its menus\', a "top" page\'s, each window of time), by its name there';
  const lists = m.lists.map(idOf), orders = (m.search?.sorts ?? []).map(idOf);
  const lost = said.find(([, as]) => (typeof as === 'string' ? !lists.includes(as) && !orders.includes(as) : !why(as)));
  if (lost) return `options.json: the site's list "${lost[0]}" ${typeof lost[1] === 'string' ? `is "${lost[1]}", which is no list and no order of the manifest` : 'is left out with no reason'}`;
  const unsaid = lists.find((id) => !said.some(([, as]) => as === id));
  return unsaid ? `options.json: the manifest's list "${unsaid}" is none of the site's \`listings\`` : null;
}

/** S3.4: something the search box understands that the source neither offers nor explains. */
export function wordsFault(offered: OfferedMore | undefined, m: Manifest): string | null {
  if (!m.search) return null;
  const of = offered?.words;
  if (why(of)) return null;
  const said = entries(of);
  if (!said.length || 'left' in (of as object)) return 'options.json has no `words`: what the site\'s search box understands beside plain words (a word left out, a phrase, an uploader, a field by its name), from its help page, or { "left": what was read to know it takes plain words alone }';
  const has = ['typed', ...(m.filters ?? []).map((f) => f.id), ...(['tags', 'people', 'languages'] as const).filter((k) => m.search?.[k]?.length)];
  const lost = said.find(([, as]) => (typeof as === 'string' ? !has.includes(as) : !why(as)));
  return lost ? `options.json: \`words\`: "${lost[0]}" ${typeof lost[1] === 'string' ? `is "${lost[1]}", which is no filter of the manifest, nor its \`tags\`, \`people\` or \`languages\`, nor \`typed\`` : 'is left out with no reason'}` : null;
}

/** S11.1: a way of reading no case of `capture.ts` shows. `cases`: the names of the cases that show a reader. */
export function readerFault(offered: OfferedMore | undefined, cases: string[]): string | null {
  const said = entries(offered?.reader);
  if (!said.length) return 'options.json has no `reader`: each way the site\'s reader shows pages (a strip, page by page, a volume), by its name there, with the case in cases/pages/ that shows it';
  const menu = said.find(([, as]) => typeof as !== 'string' && /\bmenu\b|same address/i.test((as as { left?: string }).left ?? ''));
  if (menu) return `options.json: the reader's "${menu[0]}" is left out because a menu turns it on: a case turns it on with \`press\` (capture.md)`;
  const lost = said.find(([, as]) => (typeof as === 'string' ? !cases.includes(as) : !why(as)));
  return lost ? `options.json: the reader's "${lost[0]}" ${typeof lost[1] === 'string' ? `is the case "${lost[1]}", which shows no page of a reader` : 'is left out with no reason'}` : null;
}
