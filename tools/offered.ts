// tools/offered.ts — what a site offers against what its source gives, as `options.json` says it (package.md): the
// details its pages tell of a title (S2.13), its lists (S3.1), what its search box understands (S3.4), and the ways its
// reader shows a chapter (S11.1). A checker can't open the site: it holds the author to an answer for each, so that what
// is left out is left out in words, never by oversight.
import type { Item, Manifest } from './host.ts';

export type Left = { left: string };

type Filter = NonNullable<Manifest['filters']>[number];
/**
 * A search's filters in the order every source gives them, each with the kinds it may be (package.md, Filters): what a person
 * decides first comes first. One the table doesn't name stands where `OTHERS` is, of any kind.
 */
export const FILTERS: Record<string, Filter['kind'][]> = {
  rating: ['one', 'many'], type: ['one', 'many'], category: ['one', 'many'], collection: ['one', 'many'],
  language: ['one', 'many'], original: ['one', 'many'],
  tags: ['tags'], demographic: ['one', 'many'], exclude: ['words'],
  status: ['one', 'many'], year: ['range', 'number'], posted: ['range'],
  chapters: ['range', 'number'], pages: ['range', 'number'],
  stars: ['one'], favourites: ['range', 'number'], hot: ['toggle'],
  uploader: ['text'],
  only: ['many', 'toggle'], hide: ['many', 'toggle'],
  lift: ['many', 'toggle'],
};
const ORDER = Object.keys(FILTERS), OTHERS = ORDER.indexOf('lift') - .5;
const placeOf = (id: string) => { const at = ORDER.indexOf(id); return at < 0 ? OTHERS : at; };
/** What a filter of another name than the table's is there. */
const NAMED: Record<string, string> = {
  genre: 'a group of the filter `tags`', theme: 'a group of the filter `tags`', format: 'a group of the filter `tags`', warning: 'a group of the filter `tags`',
  before: 'an end of the range `posted`', after: 'an end of the range `posted`',
  any: 'the way `match: ["all", "any"]` of the filter `tags`', 'not-all': 'the way `matchOut: ["any", "all"]` of the filter `tags`',
};
/** S3.4: a filter named or made as no other source's is: the same question has the same id and the same kind everywhere. */
export function kindsFault(filters: Filter[]): string | null {
  for (const { id, kind } of filters) {
    const left = /^not-(.+)$/.exec(id)?.[1], end = /^(.+)-(?:most|least|to|from)$/.exec(id)?.[1];
    const is = left ? '`exclude: true` of the filter `tags`' : end && FILTERS[end]?.includes('range') ? `an end of the range \`${end}\`` : NAMED[id];
    if (is) return `the filter "${id}" is ${is} (package.md, Filters)`;
    if (FILTERS[id] && !FILTERS[id].includes(kind)) return `the filter "${id}" is of the kind "${kind}", and is ${FILTERS[id].map((k) => `"${k}"`).join(' or ')} in every source (package.md, Filters)`;
  }
  const alone = filters.filter((f) => f.kind === 'toggle').map((f) => f.id);
  return alone.length > 1 ? `the filters ${alone.map((id) => `"${id}"`).join(', ')} are each a \`toggle\`: boxes to tick are options of one filter of the kind \`many\`, under the question they answer (package.md, Filters: \`only\`, \`hide\`, \`lift\`)` : null;
}
/** This many names or more are found in a box, not passed by one at a time; this many options at most share a row with another filter. */
const SEARCHED = 20, BESIDE = 4;
/** S3.4: how the filters' window is laid out: by the manifest, in the order every source has, and nothing in it too long to use. */
export function layoutFault({ filters = [], layout }: Pick<Manifest, 'filters' | 'layout'>): string | null {
  if (filters.length < 2) return null;
  if (!layout) return 'the manifest has no `layout`: which filters stand together, a row each or two side by side (package.md, Filters)';
  const firsts = layout.map((row) => row[0]!), order = firsts.toSorted((a, b) => placeOf(a) - placeOf(b)), moved = firsts.findIndex((id, i) => id !== order[i]);
  if (moved >= 0) return `the rows of \`layout\` aren't in the library's order (package.md, Filters): the one of "${firsts[moved]}" stands where that of "${order[moved]}" belongs. In order: ${order.join(', ')}`;
  for (const f of filters) {
    const names = (f.options ?? []).slice(0, 4).map((o) => (typeof o === 'string' ? o : o.name));
    if (['language', 'original'].includes(f.id) && f.options!.length > 6 && !names.some((name) => /^(English|en|Japanese|ja)$/.test(name))) return `the filter "${f.id}" starts with ${names.join(', ')}: languages come the most common first (package.md, Filters)`;
    const many = f.options?.length ?? 0, beside = layout.some((row) => row.length > 1 && row.includes(f.id));
    if (many > SEARCHED && f.look !== 'search') return `the filter "${f.id}" has ${many} options: a list of names that long is found by typing, \`look: "search"\` (package.md, Filters)`;
    if (beside && (f.kind === 'tags' || (f.kind === 'many' && !f.look && many > BESIDE))) return `the filter "${f.id}" has too many options to stand beside another: a row of its own in \`layout\``;
  }
  return null;
}
/** S3.4: a search that takes a language as a tag's page does, and gives the person no filter to choose one by. */
export const languagesFault = ({ filters = [], search }: Pick<Manifest, 'filters' | 'search'>): string | null =>
  ((search?.languages?.length ?? 0) > 1 && !filters.some((f) => f.id === 'language') ? `the search takes ${search!.languages!.length} languages (\`search.languages\`), and no filter \`language\` lets the person choose one (package.md, Filters)` : null);
/** What a person may choose that no answer shows the truth of, and the refusals no case has met: listed by `check` for the author to hold by hand, and to say. */
const UNSEEN = ['collection', 'stars', 'hot', 'only', 'hide', 'lift'];
export function byHand(m: Pick<Manifest, 'filters' | 'signs'>, met: string[]): string[] {
  const filters = (m.filters ?? []).map((f) => f.id).filter((id) => UNSEEN.includes(id)), signs = [...new Set((m.signs ?? []).map((s) => s.is))].filter((is) => !met.includes(is));
  return [...(filters.length ? [`S3.4  the filters ${filters.join(', ')}: no title says whether it fits. Hold each against the site's own page of the same search`] : []),
    ...(signs.length ? [`S4.7  the signs ${signs.join(', ')}: no case has met them, so they stand on their references alone. Say so in the report`] : [])];
}
/** The lists of options a source's filters have: a filter's own, and each group of its tags by the kind of tag it is. */
export const lists = (m: Pick<Manifest, 'filters'>): { id: string; kind: string; options: (string | { id: string; name?: string; names?: Record<string, string> })[] }[] =>
  (m.filters ?? []).flatMap((f) => (f.groups ? f.groups.map((g) => ({ id: g.id, kind: 'tags', options: g.options })) : f.options ? [{ id: f.id, kind: f.kind, options: f.options }] : []));
/** Two ends of a range this far apart or less are a narrow one. */
const NARROW = 20;
/** S3.4: what is one of a title alone, so several chosen under it ask for any of them, and a title's card says which it is. */
const EITHER = ['rating', 'type', 'category', 'language', 'original', 'demographic', 'status'];
/** What a filter chooses, but for the site's own words for "any" and "none". */
export const realOf = (chosen: unknown): string[] => [chosen ?? []].flat().map(String).filter((one) => one && one !== 'none' && one !== 'all' && one !== 'any');
/**
 * S3.4: the parts a filter's value has, each asked of the site in a way of its own, so each shown by a case: a range's ends,
 * a tags filter's groups, those left out, and each way of combining but its usual one. A filter of one part: its id.
 * A range of numbers has one more, `narrow`: both ends, close together, as a person asks and a site may refuse. What is
 * one of a title alone has `several`: two chosen, of which a site may answer the last alone.
 */
export function partsOf(f: Filter): string[] {
  if (f.kind === 'range') return [`${f.id}.from`, `${f.id}.to`, ...(f.of === 'number' ? [`${f.id}.narrow`] : [])];
  if (f.kind === 'many' && EITHER.includes(f.id)) return [f.id, `${f.id}.several`];
  if (f.kind !== 'tags') return [f.id];
  const groups = (f.groups ?? []).map((g) => g.id);
  return [...groups.map((g) => `${f.id}.${g}`), ...(f.exclude ? groups.map((g) => `${f.id}.not.${g}`) : []), ...(f.match ?? []).slice(1).map((way) => `${f.id}.match.${way}`), ...(f.matchOut ?? []).slice(1).map((way) => `${f.id}.matchOut.${way}`)];
}
/** Those of `f` that `value` chooses. */
export function chosenParts(f: Filter, value: unknown): string[] {
  if (value === undefined || value === null) return [];
  const of = value as { from?: unknown; to?: unknown; in?: string[]; out?: string[]; match?: string; matchOut?: string };
  if (f.kind === 'range') {
    const close = f.of === 'number' && of.from !== undefined && of.to !== undefined && Number(of.to) - Number(of.from) <= NARROW;
    return [...(['from', 'to'] as const).filter((end) => of[end] !== undefined).map((end) => `${f.id}.${end}`), ...(close ? [`${f.id}.narrow`] : [])];
  }
  if (f.kind === 'many' && EITHER.includes(f.id)) return [f.id, ...(realOf(value).length > 1 ? [`${f.id}.several`] : [])];
  if (f.kind !== 'tags') return [f.id];
  const groups = (ids: string[] = []) => (f.groups ?? []).filter((g) => g.options.some((o) => ids.includes(typeof o === 'string' ? o : o.id))).map((g) => g.id);
  return [...groups(of.in).map((g) => `${f.id}.${g}`), ...groups(of.out).map((g) => `${f.id}.not.${g}`), ...(of.match ? [`${f.id}.match.${of.match}`] : []), ...(of.matchOut ? [`${f.id}.matchOut.${of.matchOut}`] : [])];
}
/** Why a list the site shows is none of the source's (S3.1): these reasons, and no other. One that fits none is owed. */
export const LISTS_LEFT = {
  own: 'a list of an account\'s own, that members make, or that is made for each visitor of what they read',
  other: 'it lists no title whose pages are pictures (people, names of tags, files, novels)',
  chance: 'titles by chance',
  unnamed: 'covers the site picks itself, under no heading and with no page of their own',
  filter: 'a filter of the source gives the same',
} as const;
/** S3.4: this many tags or fewer are options to tick, never typed. */
export const TICKED = 200;
export interface OfferedMore {
  /** Each detail of the model the source doesn't give, by its name in `gives` (several, by commas), with what was opened to know the site doesn't say it. */
  fields?: Record<string, string>;
  /** Every list and ranking the site shows a visitor, by its name there: the manifest's list or the search's order that is it. */
  listings?: Record<string, string | (Left & { because: keyof typeof LISTS_LEFT })>;
  /** A list no page of the source's own site shows, so nothing can be held against it (S3.1): where it's shown instead, or what was opened. */
  unshown?: Record<string, string>;
  /** How many tags the site has, and the address that lists them: for a source whose `exclude` is typed (S3.4). */
  tags?: { count: number; at: string };
  /**
   * How many choices the site itself has of each filter that is a list of its words (its genres, its languages): counted where it
   * shows them all (`at`), with those the source leaves out by name (S3.4).
   */
  choices?: Record<string, { count: number; at: string; left?: Record<string, string> }>;
  /** A filter that takes one choice of what a title is one of (its type, its language): what showed that the site can't be asked for several (S3.4). */
  single?: Record<string, string>;
  /** What the site's search box understands beside plain words, as it is typed there: what of the source says it, or `typed`. */
  words?: Left | Record<string, string | Left>;
  /** Languages the site names on a title with no chapter in them to be had: what showed that, and the titles (their refs) it was seen on (S2.5). */
  languages?: Left & { titles: string[] };
  /** Points a site may well have an example of, and none was found: what was looked through, by the point's id (tester.md, Verdicts). */
  unfound?: Record<string, string>;
  /** Each way the site's reader shows pages, by its name there: the case of `capture.ts` that shows it. */
  reader?: Record<string, string | Left>;
}

/** S3.4: the filters whose options are the site's own words. How many it has of them is counted, so that none is missed. */
const COUNTED = ['type', 'category', 'language', 'original', 'genre', 'theme', 'format', 'warning', 'demographic', 'status'];
/** An option that is no word of the site's: the control's own "any". */
const ANY = ['any', 'all'];
/** S3.4: a filter with fewer of the site's choices than it has, or whose choices nobody counted. */
export function choicesFault(offered: OfferedMore | undefined, m: Manifest): string | null {
  for (const f of lists(m)) {
    if (!COUNTED.includes(f.id)) continue;
    const said = offered?.choices?.[f.id], has = f.options.map(idOf).filter((id) => !ANY.includes(id)).length;
    if (!said || !Number.isInteger(said.count) || !URL.canParse(said.at ?? '')) return `options.json: \`choices\` doesn't say how many the site has of "${f.id}": counted (\`count\`) where it lists them all (\`at\`)`;
    const left = entries(said.left), bare = left.find(([, reason]) => typeof reason !== 'string' || !reason.trim());
    if (bare) return `options.json: \`choices\`: "${bare[0]}" of "${f.id}" is left out with no reason`;
    if (said.count !== has + left.length) return `options.json: \`choices\`: the site has ${said.count} of "${f.id}", and the filter has ${has}${left.length ? `, with ${left.length} left out by name` : ''}: each is an option, or in \`left\` with its reason`;
  }
  return null;
}
/** The lists whose options are tags, by the tag's own kind: a group of the filter `tags`, or a filter of its own. */
export const TAGGED = ['genre', 'theme', 'format', 'warning', 'demographic'];
const plain = (word: string) => word.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
/**
 * S3.4: a tag one of the site's own titles has, of the kind a filter lists, that is neither an option nor left out by name: the
 * site has more of them than were counted (its control may show a few of a list its API gives whole).
 */
export function uncounted(items: Pick<Item, 'title' | 'tags'>[], offered: OfferedMore | undefined, m: Manifest): string | null {
  for (const f of lists(m)) {
    if (!TAGGED.includes(f.id)) continue;
    const known = new Set([...f.options.flatMap((o) => (typeof o === 'string' ? [o] : [o.id, ...(o.name ? [o.name] : []), ...Object.values(o.names ?? {})])), ...Object.keys(offered?.choices?.[f.id]?.left ?? {})].map((word) => plain(String(word))));
    for (const item of items) {
      const more = item.tags?.find((tag) => tag.kind === f.id && !known.has(plain(tag.name)));
      if (more) return `${JSON.stringify(item.title).slice(0, 80)} has the ${f.id} "${more.name}", which the filters' "${f.id}" neither offers nor leaves out by name (\`choices\`): the site has more than were counted. Count them where it gives them all (an address of its API, its own scripts), not where its control shows some`;
    }
  }
  return null;
}
/** A field of a search box that is a number or a day. */
const MEASURED = /\b(?:pages|favou?rites|follows|rating|stars|score|views|chapters|uploaded|posted|created|updated|date|year)\s*:/i;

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
  const weak = said.find(([, as]) => typeof as !== 'string' && !Object.hasOwn(LISTS_LEFT, String((as as { because?: string }).because)));
  if (weak) return `options.json: the site's list "${weak[0]}" is left out with no \`because\` that holds: ${Object.entries(LISTS_LEFT).map(([id, says]) => `\`${id}\` (${says})`).join(', ')}. One that is none of these is owed`;
  if (!said.some(([name]) => FRONT.test(name))) return 'options.json: `listings` names nothing of the site\'s front page: each list it shows, as "Front page: Latest", or "Front page" left out with what it holds';
  const unsaid = lists.find((id) => !said.some(([, as]) => as === id));
  return unsaid ? `options.json: the manifest's list "${unsaid}" is none of the site's \`listings\`` : null;
}

/** A list as `listings` names it that stands on the site's front page. */
const FRONT = /^front page\b/i;
/**
 * S3.1: a front page's list is easily taken for one of the source's by its name alone ("Popular Now" for what's popular today), so
 * each is held against the page. One that shows a part of a page of its own, in an order of its own, says that page's path
 * ("Front page: Recommended (/titles/recommended)") and is held against it. `pages`, `live`: as for `unproven`, each page with its address.
 */
export function frontUnproven(offered: OfferedMore | undefined, home: string, pages: { name: string; list?: string; address: string }[], live: Record<string, string> | undefined): { fault?: string; none?: string } | null {
  const front = URL.parse(home), bare = (path: string) => path.replace(/\/$/, '');
  const faults = entries(offered?.listings).filter(([name, as]) => FRONT.test(name) && typeof as === 'string').map(([name, as]) => {
    const path = /\((\/[^()]*)\)$/.exec(name)?.[1] ?? front?.pathname ?? '/';
    return unproven([String(as)], pages.filter((c) => { const at = URL.parse(c.address); return at?.hostname === front?.hostname && !!at && bare(at.pathname + at.search) === bare(path); }), live);
  }).filter((one) => one !== null);
  return faults.find((one) => one.fault) ?? faults[0] ?? null;
}

/** Of a list's first titles, this many are held against the site's page, and this part of them has to agree. */
const FIRST = 10, AGREE = .7;
/**
 * S3.1: a list the source gives, against what the site's own page of it shows (the refs each names, in their order), asked
 * at one time: null where they agree. The page may show other lists beside it, and a title may have moved since.
 */
export function pageFault(list: string[], page: string[]): string | null {
  const first = list.slice(0, FIRST), at = first.map((ref) => page.indexOf(ref)).filter((i) => i >= 0);
  if (!first.length) return 'the source\'s list is empty';
  if (at.length < first.length * AGREE) return `${first.length - at.length} of its first ${first.length} titles aren't on the site's page of it`;
  // The longest run of them that is in the page's order.
  const runs: number[] = [];
  for (const [i, place] of at.entries()) runs.push(1 + Math.max(0, ...at.slice(0, i).flatMap((before, j) => (before < place ? [runs[j]!] : []))));
  return Math.max(...runs) < at.length * AGREE ? 'its first titles come in another order than on the site\'s page of it' : null;
}
/** S3.1: a list the search has no order for (`apart`) that nothing holds against the site's own page. `pages`: the page cases, each with the list it shows; `live`: what the last run against the site said of each. */
export function unproven(apart: string[], pages: { name: string; list?: string }[], live: Record<string, string> | undefined): { fault?: string; none?: string } | null {
  for (const id of apart) {
    const shows = pages.filter((c) => c.list === id);
    if (!shows.length) return { none: `no page case shows the list "${id}" as the site does: one with "list": "${id}" (cases/pages/, capture.md) has \`live\` hold the source's list against it` };
    const wrong = shows.find((c) => live?.[c.name] !== undefined && live[c.name] !== 'same');
    if (wrong) return { fault: `the list "${id}": ${live![wrong.name]} (${wrong.name})` };
    if (!shows.some((c) => live?.[c.name] === 'same')) return { none: `the list "${id}" hasn't been held against the site's page of it (npm run sources -- live <id> ${shows[0]!.name})` };
  }
  return null;
}
/** S3.4: tags left out by typing them, where the site's are few enough to tick. */
export function tagsFault(offered: OfferedMore | undefined, m: Manifest): string | null {
  if (!m.filters?.some((f) => f.id === 'exclude')) return null;
  const { count, at } = offered?.tags ?? {};
  if (!Number.isInteger(count) || !URL.canParse(at ?? '')) return 'its filter `exclude` is typed, and options.json has no `tags`: how many tags the site has (`count`), and the address that lists them (`at`)';
  return count! <= TICKED ? `the site has ${count} tags, few enough to tick: the filter \`tags\`, its groups by the site's own (\`genre\`, \`theme\`, \`format\`…), with \`exclude: true\` where one can be left out` : null;
}

/** S3.4: a filter a person can choose one of alone, or give one end of, where nothing says the site can't be asked for more. */
export function singleFault(offered: OfferedMore | undefined, { filters = [] }: Pick<Manifest, 'filters'>): string | null {
  const ones = filters.filter((f) => (f.kind === 'one' && EITHER.includes(f.id)) || (f.kind === 'number' && FILTERS[f.id]?.includes('range'))).map((f) => f.id), said = new Map(entries(offered?.single));
  const strange = [...said.keys()].find((id) => !ones.includes(id));
  if (strange !== undefined) return `options.json: \`single\` names "${strange}", which is no filter of the kind \`one\` that a title has one of, nor a \`number\` that could be a \`range\``;
  const bare = ones.find((id) => { const reason = said.get(id); return typeof reason !== 'string' || !reason.trim(); });
  if (bare && filters.some((f) => f.id === bare && f.kind === 'number')) return `the filter "${bare}" takes one number alone: a \`range\`, from and to, wherever the site can be asked for both ends (\`${bare}:>=20 ${bare}:<=25\`), or options.json (\`single\`) says what showed it can't`;
  return bare ? `the filter "${bare}" takes one choice alone: \`many\`, any of those chosen, wherever the site can be asked for several (two in one request, or two of its lists put together), or options.json (\`single\`) says what showed it can't` : null;
}

/** The orders that give the newest first, and those that give the same turned round. */
const NEWEST = ['latest', 'new'], OLDEST = ['oldest', 'latest-last', 'new-last'];
/** S3.4: a search with the newest first and no oldest; and a list and an order that are one thing by two ids, or two things by one. */
export function ordersFault(offered: { orders?: Record<string, unknown> } | undefined, m: Pick<Manifest, 'lists' | 'search'>): string | null {
  const sorts = m.search?.sorts ?? [], ids = sorts.map(idOf), nameOf = (one: string | { name?: string }) => (typeof one === 'string' ? undefined : one.name);
  if (ids.some((id) => NEWEST.includes(id)) && !ids.some((id) => OLDEST.includes(id)) && !entries(offered?.orders).some(([name, as]) => /^oldest/i.test(name) && why(as))) return 'the search has the newest first and no `oldest`: the site\'s own order, or its results read from their last page back (`fromEnd`), or options.json (`orders`) leaves "Oldest" out with what showed that its last page can\'t be asked for';
  for (const list of m.lists) for (const sort of sorts) {
    const [a, b] = [nameOf(list), nameOf(sort)];
    if (idOf(list) === idOf(sort) ? a && b && a !== b : a && a === b) return `the list "${idOf(list)}"${a ? ` (${a})` : ''} and the order "${idOf(sort)}"${b ? ` (${b})` : ''}: what is one thing has one id and one name, and two things have two`;
  }
  return null;
}
/** S3.4: tags of the site's that no option names, where the options can be left out and these can't. `items`: the titles its cases recorded. */
export function leftInFault(items: Item[], m: Pick<Manifest, 'filters' | 'search'>): string | null {
  const tags = m.filters?.find((f) => f.id === 'tags');
  if (!tags?.exclude || m.filters!.some((f) => f.id === 'exclude')) return null;
  const word = (name: string) => name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-'), has = new Set((tags.groups ?? []).flatMap((g) => g.options.flatMap((o) => (typeof o === 'string' ? [word(o)] : [word(o.id), word(o.name)]))));
  const kinds = (m.search?.tags ?? []).filter((kind) => !m.filters!.some((f) => f.id === kind));
  const lost = items.flatMap((item) => item.tags ?? []).find((t) => (kinds as string[]).includes(t.kind) && !has.has(word(t.name)));
  return lost ? `a title has the tag "${lost.name}" (${lost.kind}), which the search finds titles by and no option of the filter \`tags\` names: a person leaves such tags out by typing them, the filter \`exclude\` (package.md, Filters)` : null;
}
/** S2.13: a kind of work that only the site's tags say. `items`: the titles its cases recorded. */
const KINDS = ['manga', 'doujinshi', 'doujin', 'manhwa', 'manhua', 'novel', 'light novel', 'artist cg', 'game cg', 'western'];
export function kindUnsaid(items: Item[], m: Pick<Manifest, 'gives'>): string | null {
  if (m.gives.includes('category')) return null;
  const tag = items.flatMap((item) => item.tags ?? []).find((t) => KINDS.includes(t.name.toLowerCase()));
  return tag ? `a title has the tag "${tag.name}", which says what kind of work it is, and the source gives no \`category\`: fill it from the site's tags that are such words` : null;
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
  const measured = said.find(([word, as]) => as === 'typed' && MEASURED.test(word));
  if (measured) return `options.json: \`words\`: "${measured[0]}" has a number or a day a person would choose, and is \`typed\`: each such field is a filter (\`pages\`, \`favourites\`, \`posted\`…), or left out with a reason`;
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
