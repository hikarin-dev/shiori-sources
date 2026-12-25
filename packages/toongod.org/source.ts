// toongod.org: ToonGod's webtoons (series of chapters), read from its pages (a WordPress site on the Madara theme): its
// search page, which is every list and order of the site's with each series' tags on it, a series' page with its whole
// chapter list, and a chapter's page with its pictures' addresses. The site shows Cloudflare's check first, which a real
// page of a browser passes by itself (the manifest's `site` page).
import {
  absolute, all, attr, chapterNumber, compact, count, defineSource, fail, filled, first, fromEnd, keptPage, listIn, mergePeople,
  parse, people, plain, seconds, status as statusOf, tag, tagsIn, text, type Category, type Chapter, type Derived,
  type How, type Item, type Json, type Part,
} from '../../lib/index.ts';

const HOME = 'https://www.toongod.org';
const SLUG = /^[a-z0-9][a-z0-9-]*$/;
// Its orders (`m_orderby`), by the ids of the lists and of the search's.
const ORDERS: Record<string, string> = { latest: 'latest', popular: 'views', trending: 'trending', new: 'new-manga', oldest: 'new-manga', rated: 'rating', title: 'alphabet' };
// Its `status[]`, by the filter's options.
const STATUSES: Record<string, string> = { ongoing: 'on-going', completed: 'end', hiatus: 'on-hold', cancelled: 'canceled', upcoming: 'upcoming' };
// The genres its search filters by: their slugs, which are their names in lower case, `-` for a space.
const GENRES = new Set(['action', 'adventure', 'bl', 'borderline-h', 'comedy', 'crime', 'drama', 'ecchi', 'explicit-sex', 'fantasy', 'full-color', 'ghosts', 'gl', 'harem',
  'historical', 'horror', 'incest', 'isekai', 'josei', 'magical', 'martial-arts', 'mature', 'mystery', 'psychological', 'romance', 'school-life', 'sci-fi', 'shoujo', 'shounen',
  'slice-of-life', 'smut', 'sport', 'supernatural', 'thriller', 'uncensored', 'vampire', 'yuri']);
const slugged = (genre: string) => genre.trim().toLowerCase().replace(/\s+/g, '-');
const CATEGORIES: Record<string, Category> = { manhwa: 'manhwa', manhua: 'manhua', manga: 'manga' };

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown): string | undefined => (typeof v === 'string' && v.trim() ? v.trim() : undefined);
const names = (v: unknown): string[] => (Array.isArray(v) ? v : []).map((n) => text(n)).filter((n): n is string => !!n);

// ── A series ──

/** What an item keeps of a series: today's galleries' own shape (`series` in what they keep), with its description and
 *  its year besides. */
interface Series {
  key?: string;            // its slug
  title?: string;
  alternative?: string;    // its other names, as the site writes them on one line
  authors?: string[];
  artists?: string[];
  genres?: string[];
  type?: string;
  status?: string;
  adult?: boolean;         // the site's own "18+" badge
  cover?: string;
  description?: string;
  year?: number;
  chapters?: number;       // how many chapters its page lists
  updated?: number;        // when its newest chapter came
  similar?: { key: string; title?: string }[];   // the series its page shows under "You may also like"
}

/** Its other names, from the one line the site writes them on: split at `/`, `;` and `|`, and at a comma where its title
 *  has none of its own. */
function alternatives(line: string | undefined, title: string | undefined): string[] {
  const plainly = (s: string) => s.replace(/[’‘`]/g, '\'').toLowerCase();
  if (!line || (title && plainly(line) === plainly(title))) return [];
  const parts = line.split(title?.includes(',') ? /\s+\/\s+|[;|]/ : /\s+\/\s+|[;|]|,\s/).map(text);
  return [...new Set(parts.filter((p): p is string => !!p && (!title || plainly(p) !== plainly(title))))];
}

/** What a kept series says, with no request: this source's and today's galleries' alike. */
function derivedOf(s: Series, key = str(s.key)): Derived {
  const title = text(s.title);
  const category = CATEGORIES[(text(s.type) ?? '').toLowerCase()];
  return compact<Derived>({
    ref: key && SLUG.test(key) ? key : undefined,
    title,
    altTitles: alternatives(text(s.alternative), title).map((alt) => ({ text: alt })),
    description: str(s.description),
    cover: str(s.cover),
    people: mergePeople(people(names(s.authors), ['author']), people(names(s.artists), ['art'])),
    tags: names(s.genres).map((g) => tag('genre', g)).filter((t) => t !== undefined),
    category,
    rating: s.adult === true ? 'pornographic' : undefined,
    direction: category === 'manhwa' || category === 'manhua' ? 'vertical' : undefined,
    status: statusOf(s.status),
    years: s.year ? { start: s.year } : undefined,
    updated: typeof s.updated === 'number' ? s.updated : undefined,
    counts: s.chapters ? { chapters: s.chapters } : undefined,
    related: (Array.isArray(s.similar) ? s.similar : []).filter((one) => isObj(one) && SLUG.test(String(one.key))).map((one) => compact({ ref: String(one.key), relation: 'similar' as const, title: text(one.title) })),
  });
}
const keptOf = (s: Series): Json => ({ kind: 'title', titleKey: s.key!, series: s as unknown as Json });

/** A page's facts of one series: what stands beside each heading ("Author(s)", "Genres"), by the heading's first word
 *  without its plural. */
function facts(root: ParentNode): Map<string, Element> {
  const rows = new Map<string, Element>();
  for (const row of all(root, '.post-content_item')) {
    const heading = text(first(row, '.summary-heading')?.textContent)?.toLowerCase().replace(/(?:\(s\)|(?<!u)s)$/, ''), said = first(row, '.summary-content');
    if (heading && said && !rows.has(heading)) rows.set(heading, said);
  }
  return rows;
}
const linked = (cell: Element | undefined): string[] => names(all(cell, 'a').map((a) => a.textContent));
/** A picture the page loads when it's scrolled to, at its full size: the site's smaller copies say theirs in their name. */
const pictureOf = (img: Element | null): string | undefined => absolute((attr(img, 'data-src') ?? attr(img, 'src'))?.trim().replace(/-\d+x\d+(?=\.\w+$)/, ''), HOME);

/** What a series' card and its own page both say, as kept. */
function seriesOf(root: ParentNode, key: string, title: string | undefined): Series {
  const rows = facts(root), own = (heading: string) => text(rows.get(heading)?.textContent);
  return compact<Series>({
    key, title,
    alternative: own('alternative'),
    authors: linked(rows.get('author')), artists: linked(rows.get('artist')), genres: linked(rows.get('genre')),
    type: own('type'), status: own('status'),
    adult: first(root, '.manga-title-badges.adult') ? true : undefined,
    year: Number(/\b(?:19|20)\d\d\b/.exec(own('release') ?? '')?.[0]) || undefined,
  });
}

/** Its summary alone: the site writes paragraphs of its own around it (a heading before, then a line that names the
 *  series again by its link, similar series and itself). */
function description(doc: Document, key: string): string | undefined {
  const said: Element[] = [];
  for (const el of first(doc, '.description-summary .summary__content')?.children ?? []) {
    if (/^H\d$/.test(el.tagName) && !said.length) continue;
    if (el.tagName !== 'P' || first(el, `a[href*="/webtoon/${key}/"]`)) break;
    said.push(el);
  }
  return said.map((p) => plain(p)).filter(Boolean).join('\n\n') || undefined;
}

/** The series its page shows under "You may also like", which share something with it. (The "Similar" ones beside the summary
 *  are the site's newest, the same on every series.) */
function similarOf(doc: Document, key: string): Series['similar'] {
  return all(doc, '.related-manga .widget-title a').flatMap((a) => {
    const at = slugsOf(attr(a, 'href'))?.series;
    return at && at !== key ? [compact({ key: at, title: text(a.textContent) })] : [];
  });
}

/** What its readers make of a series, from its own page: its score and votes, its views ("5.6M"), and who bookmarked it. */
function statsOf(doc: Document): Item['stats'] {
  return compact({
    score: Number(text(first(doc, '#averagerate')?.textContent)) || undefined, votes: count(text(first(doc, '#countrate')?.textContent)),
    views: count(/([\d.,]+[KMB]?) views/i.exec(text(first(doc, '.post-content')?.textContent) ?? '')?.[1]),
    favourites: count(/([\d.,]+[KMB]?) users? bookmarked/i.exec(text(first(doc, '.add-bookmark')?.textContent) ?? '')?.[1]),
  });
}

/** A date the site writes, or how long ago for a new one ("15 minutes ago"), counted back from the hour: it stays as it was when it's read again. */
const dated = (el: Element | null): number | undefined => seconds(attr(first(el, '[title]'), 'title') ?? text(el?.textContent), { now: Math.floor(Date.now() / 3_600_000) * 3600 });

function cardOf(el: Element): Item | undefined {
  const link = first(el, '.post-title a'), ref = slugsOf(attr(link, 'href'))?.series, title = text(link?.textContent);
  if (!ref || !title) return undefined;
  // (How many chapters it has a card doesn't say, only its newest: that one's number, whole.)
  const chapters = Math.floor(chapterNumber(text(first(el, '.latest-chap .chapter a')?.textContent)).number ?? 0) || undefined;
  return compact<Item>({ ...derivedOf({ ...seriesOf(el, ref, title), cover: pictureOf(first(el, 'img')), chapters, updated: dated(first(el, '.post-on')) }), stats: compact({ score: Number(text(first(el, '.total_votes')?.textContent)) || undefined }) } as Item);
}

// ── A chapter ──

/** A chapter from its row of the series' page, which is at the slug `at`; its ref is under `key`. */
function chapterOf(row: Element, at: string, key: string): Chapter | undefined {
  const link = first(row, 'a'), slugs = slugsOf(attr(link, 'href'));
  if (slugs?.series !== at || !slugs.chapter) return undefined;
  const name = text(link?.textContent), { number } = chapterNumber(name);
  return compact<Chapter>({
    ref: `${key}~${slugs.chapter}`,
    number,
    // What its name says beyond its number ("Chapter 80 - END": "END").
    title: number === undefined ? name : text(name?.replace(/^(?:chapter|ch\.?|episode|ep\.?)\s*[\d.]+\s*(?:[-–—:]\s*)?/i, '')),
    posted: dated(first(row, '.chapter-release-date')),
  });
}

// ── Refs ──

/** The slugs an address of the site's names: a series', and a chapter's of it. */
function slugsOf(address: string | undefined): { series: string; chapter?: string } | undefined {
  const m = /^https:\/\/www\.toongod\.org\/webtoons?\/([a-z0-9][a-z0-9-]*)(?:\/([a-z0-9][a-z0-9-]*))?\/?(?:[?#]|$)/.exec(address ?? '');
  return m ? compact({ series: m[1]!, chapter: m[2] }) : undefined;
}
/** The series a ref is of, a chapter's among them. */
const seriesIn = (ref: string): string => ref.split('~')[0]!;

export default defineSource((h) => {
  const page = async (url: string) => { const got = await h.fetch(url); return { at: slugsOf(got.url), doc: parse(got.text ?? '') }; };

  // The site gives a series another slug now and then ("secret-class" is "secret-class-manhwa-aa0bbc" since): its older
  // address, and each chapter's under it, leads to the series' page. Where it's now is kept a day.
  const nowAt = (key: string) => `at:${key}`;
  const slugNow = async (key: string): Promise<string> => { const at = await h.cache.get(nowAt(key)); return typeof at === 'string' ? at : key; };
  const movedTo = async (key: string, at: string | undefined) => { if (at && at !== key) await h.cache.set(nowAt(key), at, 86_400); };

  /** One part of the site's search page: the words, the filters, tags and people chosen, and an order. */
  const browse = async (query: string, how: How | undefined, order: string | undefined, next: Json): Promise<Part<Item>> => {
    if (how?.sort === 'oldest') return fromEnd(next, (n) => browsed(query, how, order, n));
    const { items, next: more } = await browsed(query, how, order, typeof next === 'number' ? next : 1);
    return { items, next: more };
  };
  const browsed = async (query: string, how: How | undefined, order: string | undefined, n: number): Promise<Part<Item> & { pages?: number }> => {
    const { filters = {}, tags = [], people: asked = [] } = how ?? {}, chosen = tagsIn(how);
    const genres = new Set([...chosen.in, ...tags.map((t) => slugged(t.name))]);
    // A tag the site doesn't filter by finds nothing.
    if ([...genres].some((g) => !GENRES.has(g))) return { items: [], next: null };
    const q = new URLSearchParams({ s: text(query) ?? '', post_type: 'wp-manga' });
    for (const g of genres) q.append('genre[]', g);
    // (Every one of them, not any.)
    const any = chosen.match === 'any', year = filters.year;
    if (genres.size > 1 && !any) q.set('op', '1');
    for (const { name, role } of asked) q.set(role === 'art' ? 'artist' : 'author', name);
    if (year) q.set('release', String(year));
    if (filters.rating === 'none') q.set('adult', '0'); else if (filters.rating === 'only') q.set('adult', '1');
    for (const s of listIn(how, 'status')) if (STATUSES[s]) q.append('status[]', STATUSES[s]);
    const by = ORDERS[how?.sort ?? order ?? ''];
    if (by) q.set('m_orderby', by);
    const { doc } = await page(`${HOME}/${n > 1 ? `page/${n}/` : ''}?${q}`);
    const cards = all(doc, '.c-tabs-item__content');
    // (Its page for nothing found is a page of its own.)
    if (!cards.length && !first(doc, '.search-wrap, .not-found-content, .no-results')) return fail('changed', 'a list isn\'t as expected');
    // The site answers what fits the genres, a person or the year where several are asked: what fits each is kept.
    const has = (item: Item, slug: string) => !!item.tags?.some((t) => slugged(t.name) === slug);
    const holds: ((item: Item) => boolean)[] = [
      ...(genres.size ? [(item: Item) => (any ? [...genres].some((g) => has(item, g)) : [...genres].every((g) => has(item, g)))] : []),
      ...asked.map(({ name }) => (item: Item) => !!item.people?.some((p) => p.name.toLowerCase().includes(name.trim().toLowerCase()))),
      ...(year ? [(item: Item) => item.years?.start === year] : []),
    ];
    const items = cards.map(cardOf).filter((c): c is Item => c !== undefined && (holds.length < 2 || holds.every((fits) => fits(c))));
    // (It links its last page while there are some more than this one.)
    const last = Math.max(n, ...all(doc, '.wp-pagenavi a').map((a) => Number(/\/page\/(\d+)\//.exec(attr(a, 'href') ?? '')?.[1] ?? 0)));
    return { items, next: cards.length && first(doc, 'a.nextpostslink') ? n + 1 : null, pages: last };
  };

  /** A series' page, at the slug the site has it at now, kept a while: its card, the series opened and a chapter's ask it once. */
  const opened = keptPage(h, 't', async (asked: string): Promise<{ series: Series; chapters: Chapter[]; stats: Item['stats'] }> => {
    const { at, doc } = await page(`${HOME}/webtoon/${await slugNow(asked)}/`), title = text(first(doc, '.post-title h1')?.textContent), slug = at?.series;
    await movedTo(asked, slug);
    if (!title || !slug) return fail('changed', 'a series has no title');
    // The site lists the newest first: the roster reads from the first.
    const chapters = all(doc, 'li.wp-manga-chapter').map((row) => chapterOf(row, slug, slug)).filter((c): c is Chapter => c !== undefined).reverse();
    const series = compact<Series>({
      ...seriesOf(first(doc, '.profile-manga') ?? doc, slug, title), cover: absolute(attr(first(doc, 'meta[property="og:image"]'), 'content'), HOME),
      description: description(doc, slug), chapters: chapters.length || undefined, updated: chapters.at(-1)?.posted, similar: similarOf(doc, slug),
    });
    return { series, chapters, stats: statsOf(doc) };
  });

  return {
    list: async (kind, next, how?: How) => (kind in ORDERS ? browse('', how, kind, next) : fail('changed', `there is no list "${kind}"`)),
    search: async (query, next, how?: How) => browse(query, how, undefined, next),

    item: async (ref, kept) => {
      const asked = seriesIn(ref), saved = isObj(kept) ? str(kept.titleKey) : undefined;
      if (!SLUG.test(asked)) return fail('not-found', 'not a series\' slug');
      const { series: said, chapters, stats } = await opened(asked);
      // Its ref is the slug the site has it at now; a saved one keeps the slug it was saved under, its chapters' too.
      const slug = said.key!, key = saved && SLUG.test(saved) ? saved : slug, series = { ...said, key };
      return compact<Item>({ ...derivedOf(series), stats, chapters: chapters.map((c) => ({ ...c, ref: `${key}${c.ref.slice(slug.length)}` })), extra: keptOf(series) } as Item);
    },

    // Its type (manhwa, manhua, manga), and how many chapters it really has, are on a series' own page alone.
    detailsOf: (cards) => filled(cards, async ({ ref }) => {
      const { category, direction, counts } = derivedOf((await opened(ref)).series);
      return compact({ category, direction, counts });
    }),

    pages: async (ref) => {
      const [series, chapter] = ref.split('~');
      if (!SLUG.test(series ?? '') || !SLUG.test(chapter ?? '')) return fail('not-found', 'not a chapter\'s ref');
      const slug = await slugNow(series!);
      let { at, doc } = await page(`${HOME}/webtoon/${slug}/${chapter}/`);
      if (at && at.series !== slug) {
        await movedTo(series!, at.series);
        ({ at, doc } = await page(`${HOME}/webtoon/${at.series}/${chapter}/`));
      }
      // (A chapter that isn't there leads to its series' page.)
      if (!at?.chapter) return fail('not-found', 'the site has no such chapter');
      const pages = all(doc, 'img.wp-manga-chapter-img').map((img) => {
        const picture = absolute((attr(img, 'data-src') ?? attr(img, 'src'))?.trim(), HOME);
        return picture ? { picture } : fail('changed', 'a page has no address');
      });
      return pages.length ? pages : fail('changed', 'the chapter has no pictures');
    },

    derive: (kept) => {
      if (!isObj(kept) || !isObj(kept.series)) return null;
      const s = kept.series as Series, key = str(s.key) ?? str(kept.titleKey), derived = derivedOf(s, key);
      return Object.keys(derived).length ? { ...derived, ...(key && SLUG.test(key) ? { extra: keptOf({ ...s, key }) } : {}) } : null;
    },

    // A slug that fits in 24 characters as it is, a longer one by its first 8. A chapter's is its series' first 8 and its own.
    shortId: (ref) => {
      const [series = '', chapter] = ref.split('~');
      return chapter ? `${series.slice(0, 8)}-${chapter}`.slice(0, 24) : series.length <= 24 ? series : series.slice(0, 8);
    },
  };
});
