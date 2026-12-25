// omegascans.org: Omega Scans' comics (series of chapters), through the site's public JSON API
// (api.omegascans.org): its lists and search, a series, its chapters (paid and early-access ones listed locked) and a
// free chapter's pages, which are plain pictures on the site's media server.
import {
  absolute, chapterNumber, compact, defineSource, fail, filled, people, plain, seconds, status as statusOf, tag, text,
  type Chapter, type Derived, type How, type Item, type Json, type Part, type Weekday,
} from '../../lib/index.ts';

const API = 'https://api.omegascans.org';
const LIST_SIZE = 12;        // series a list's part, as the reference asks
const SLUG = /^[a-z0-9][a-z0-9-]*$/;
// The orders of a list or a search: the site's `orderBy` and its direction.
const ORDERS: Record<string, [string, 'asc' | 'desc']> = {
  popular: ['total_views', 'desc'], latest: ['latest', 'desc'], new: ['created_at', 'desc'], title: ['title', 'asc'], updated: ['updated_at', 'desc'],
  'popular-last': ['total_views', 'asc'], 'latest-last': ['latest', 'asc'], 'new-last': ['created_at', 'asc'], 'title-desc': ['title', 'desc'], 'updated-last': ['updated_at', 'asc'],
};
const LISTS = new Set(['latest', 'popular', 'new', 'official']);
// The front page's trending series, by the lists' ids: the API's `type`.
const TRENDING: Record<string, string> = { trending: 'daily', 'trending-week': 'weekly' };
// The `status` filter's options, as the site's own values.
const STATUSES: Record<string, string> = { ongoing: 'Ongoing', hiatus: 'Hiatus', dropped: 'Dropped', completed: 'Completed' };
// Every tag its comics have (`/tags?all=true`: `/tags` and the comics page say five of them), by the manifest's id for each.
const GENRES: Record<string, number> = {
  ability: 29, action: 24, adventure: 35, bdsm: 38, breeding: 45, campus: 20, cohabitation: 27, comedy: 19,
  countryside: 47, crime: 21, cult: 48, drama: 2, ecchi: 37, fantasy: 3, friendsmom: 44, 'group-sex': 51,
  hardcore: 4, harem: 8, humiliation: 40, hypnosis: 9, isekai: 13, magicalgirl: 41, 'married-woman': 49, milf: 16,
  military: 25, modernfantasy: 46, netorare: 12, netori: 11, 'novel-adaptation': 10, ntl: 34, ntr: 33, office: 17,
  possession: 42, revenge: 22, romance: 1, seinen: 32, 'slice-of-life': 36, sm: 5, 'special-ability': 53, sports: 52,
  stepmom: 43, supernatural: 23, teacher: 39, training: 28, yuri: 14,
};
/** A tag's option in the `genre` filter. */
const optionId = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const WEEKDAYS: Weekday[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
// A name written in Korean letters, or in Japanese kana: the work's own title in its first language.
const HANGUL = /[ᄀ-ᇿ㄰-㆏가-힯]/u;
const KANA = /[぀-ヿ]/u;

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const asList = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const str = (v: unknown): string | undefined => (typeof v === 'string' && v.trim() ? v.trim() : undefined);
const num = (v: unknown): number | undefined => {
  const n = typeof v === 'string' && v.trim() ? Number(v) : v;
  return typeof n === 'number' && Number.isFinite(n) ? n : undefined;
};
/** An address the API gives, absolute: a relative one is a file of the API's own storage. */
const address = (v: unknown): string | undefined => {
  const s = str(v);
  return s ? absolute(/^https?:\/\//i.test(s) ? s : `${API}/${s.replace(/^\/+/, '')}`, API) : undefined;
};
/** The language a name is written in, where its letters say: Korean or Japanese. */
const scriptOf = (s: string): string | undefined => (HANGUL.test(s) ? 'ko' : KANA.test(s) ? 'ja' : undefined);

// ── A series ──

/**
 * What an item keeps of a series: today's galleries' own shape (`series` in what they keep), with more of the
 * API's answer. Built from the API's series, or read back from what a gallery kept.
 */
interface Series {
  key?: string;            // the series' slug
  id?: number;             // the API's id, which its chapter list is asked by
  title?: string;
  alternative?: string;    // the other names, as the site writes them: '|' between them
  author?: string;
  studio?: string;
  tags?: string[];
  thumbnail?: string;
  status?: string;
  year?: number;
  description?: string;
  schedule?: string[];     // the weekdays it updates on, by the site's keys ('mon' …)
  chapters?: number;       // the site's count of its chapters
  link?: string;           // its page on Novel Updates, where the site gives one
}

/** A series as the API gives it (`/series/{slug}`, or a list's entry), as kept. */
function seriesOf(s: unknown): Series {
  if (!isObj(s)) return fail('changed', 'a series isn\'t as expected');
  const schedule = isObj(s.release_schedule) ? Object.entries(s.release_schedule).filter(([, on]) => on === true).map(([day]) => day) : [];
  return compact<Series>({
    key: str(s.series_slug),
    id: num(s.id),
    title: str(s.title),
    alternative: str(s.alternative_names),
    author: str(s.author),
    studio: str(s.studio),
    tags: asList(s.tags).map((t) => (isObj(t) ? str(t.name) : str(t))).filter((t): t is string => !!t),
    thumbnail: address(s.thumbnail),
    status: str(s.status),
    year: num(s.release_year),
    description: str(s.description),
    schedule,
    chapters: isObj(s.meta) ? num(s.meta.chapters_count) : undefined,
    link: str(s.nu_link),
  });
}

/** What a kept series says, with no request: an item's own `extra.series` and today's galleries' alike. A field it
 *  lacks is left out, its slug and its title among them. */
function derivedOf(s: Series, key = str(s.key)): Derived {
  const title = text(s.title);
  const alternatives = [...new Set((str(s.alternative)?.split('|') ?? []).map(text))]
    .filter((alt): alt is string => !!alt && alt !== title);
  // The work's first language, where one of its names is written in that language's letters.
  const original = alternatives.map(scriptOf).find(Boolean);
  // The site publishes Korean webtoons: a work is a manhwa unless a name in kana says it's Japanese, as today's
  // galleries are kept (every one a manhwa).
  const category = original === 'ja' ? 'manga' : 'manhwa';
  const state = statusOf(s.status);
  const schedule = asList(s.schedule).filter((d): d is Weekday => WEEKDAYS.includes(d as Weekday));
  const link = str(s.link);
  return compact<Derived>({
    ref: key && SLUG.test(key) ? key : undefined,
    title,
    altTitles: alternatives.map((alt) => { const lang = scriptOf(alt); return lang ? { lang, text: alt } : { text: alt }; }),
    description: plain(str(s.description)),
    cover: str(s.thumbnail),
    people: people(s.author, ['author']),
    tags: [...asList(s.tags).map((t) => tag('genre', t)), tag('publisher', s.studio)].filter((t) => t !== undefined),
    category,
    original,
    direction: category === 'manhwa' ? 'vertical' : undefined,
    status: state,
    years: s.year && Number.isInteger(s.year) && s.year > 0 ? { start: s.year } : undefined,
    // The weekdays it updates on, while it does.
    schedule: state === 'ongoing' ? schedule : undefined,
    counts: s.chapters ? { chapters: s.chapters } : undefined,
    links: link?.startsWith('https://') ? [{ site: 'Novel Updates', url: link }] : undefined,
  });
}

const keptOf = (s: Series): Json => ({ kind: 'title', titleKey: s.key!, series: s as unknown as Json });

/** The item a series read from the API says, with what it keeps. */
function itemOf(s: Series): Item {
  const item = derivedOf(s);
  return item.ref && item.title ? { ...item, extra: keptOf(s) } as Item : fail('changed', 'a series has no slug or no title');
}

/** What its readers make of a series: the API's own numbers, a list's entry saying fewer. */
function statsOf(s: unknown): Item['stats'] {
  const { rating, ratings_count: votes, total_views: views, meta } = isObj(s) ? s : {};
  return compact({ score: num(rating) || undefined, votes: num(votes) || undefined, views: num(views) || undefined, favourites: isObj(meta) ? num(meta.who_bookmarked_count) || undefined : undefined });
}

/** A card, from what a list gives of a series, its newest chapters among it: the last of them is when it was updated
 *  (the series' own `updated_at` is its record's). */
function cardOf(s: unknown): Item {
  if (!isObj(s)) return fail('changed', 'a series isn\'t as expected');
  const { extra: _, ...item } = itemOf(seriesOf(s));
  const released = [...asList(s.free_chapters), ...asList(s.paid_chapters)].map((c) => (isObj(c) ? seconds(str(c.created_at)) : undefined) ?? 0);
  return compact<Item>({ ...item, updated: Math.max(0, ...released) || undefined, stats: statsOf(s) });
}

// ── A chapter ──

/** A chapter of the series `slug`, as the chapter list gives it; `undefined` for one the site lists before it's out. */
function chapterOf(slug: string, c: unknown, now: number): Chapter | undefined {
  if (!isObj(c)) return fail('changed', 'a chapter isn\'t as expected');
  const own = str(c.chapter_slug);
  if (!own || !SLUG.test(own)) return fail('changed', 'a chapter has no slug');
  const posted = seconds(str(c.created_at));
  if (posted !== undefined && posted > now) return undefined;
  const name = text(c.chapter_name);
  const { number } = chapterNumber(name);
  // The chapter's title is what its name says beyond its number ("Chapter 80 - END": "END"; "Chapter 22.5 [Hiatus]":
  // "Hiatus"; "Chapter 12": nothing), and its own title (`chapter_title`) after that.
  const rest = number === undefined ? name : text(name?.replace(/^(?:chapter|ch\.?|episode|ep\.?)\s*[\d.]+\s*(?:[-–—:]\s*)?/i, '').replace(/^\[(.*)\]$/, '$1'));
  const title = [rest, text(c.chapter_title)].filter(Boolean).join(' - ');
  // A chapter sold for coins: free from `free_at` where that is still to come (early access), else paid.
  const price = num(c.price) ?? 0;
  const freeAt = seconds(str(c.free_at));
  return compact<Chapter>({
    ref: `${slug}~${own}`,
    number,
    title,
    posted,
    lock: price > 0 ? (freeAt !== undefined && freeAt > now ? { kind: 'early', freeAt } : { kind: 'paid' }) : undefined,
    thumbnail: address(c.chapter_thumbnail),
  });
}

// ── Refs ──

/** A ref's parts: the series' slug and, for a chapter's, the chapter's. */
function partsOf(ref: string): { series: string; chapter?: string } {
  const [series, chapter] = ref.split('~');
  return chapter ? { series: series!, chapter } : { series: series! };
}

/** A ref's short id: a slug that fits in 24 characters as it is, a longer one by its first 8. A chapter's is its
 *  series' first 8 characters and its own slug, joined by '-'. */
function shortIdOf(ref: string): string {
  const { series, chapter } = partsOf(ref);
  if (!chapter) return series.length <= 24 ? series : series.slice(0, 8);
  return `${series.slice(0, 8)}-${chapter}`.slice(0, 24);
}

// ── The calls ──

export default defineSource((h) => {
  const json = async (url: string): Promise<unknown> => (await h.fetch(url, { as: 'json' })).json;

  /** One part of the site's list of comics: the words, the filters and tags chosen, and an order. */
  const browse = async (query: string, how: How | undefined, kind: string | undefined, next: Json): Promise<Part<Item>> => {
    // (The official series are the newest first, of its partners' alone.)
    const official = kind === 'official';
    const page = typeof next === 'number' ? next : 1;
    const tags = new Set<number>();
    for (const value of asList(how?.filters?.genre)) {
      const id = GENRES[String(value)];
      if (id !== undefined) tags.add(id);
    }
    const typed = text(query) ?? '', names = (how?.people ?? []).map((p) => p.name);
    for (const t of how?.tags ?? []) {
      if (t.kind === 'publisher') { names.push(t.name); continue; }
      const id = GENRES[optionId(t.name)];
      // A tag no comic has finds nothing.
      if (id === undefined) return { items: [], next: null };
      tags.add(id);
    }
    const chosen = how?.filters?.status;
    const [orderBy, order] = ORDERS[how?.sort && ORDERS[how.sort] ? how.sort : official ? 'latest' : kind ?? 'popular']!;
    const q = new URLSearchParams({
      // Its one box finds a series by its titles, its author and its studio: a name is asked for, and what is typed beside it held against the titles.
      query_string: names[0] ?? typed,
      status: typeof chosen === 'string' && STATUSES[chosen] ? STATUSES[chosen] : 'All',
      order,
      orderBy,
      series_type: 'Comic',
      page: String(page),
      perPage: String(LIST_SIZE),
      tags_ids: `[${[...tags].join(',')}]`,
      adult: 'true',
    });
    if (official) q.set('partner', 'true');
    const body = await json(`${API}/query?${q}`);
    if (!isObj(body) || !Array.isArray(body.data)) return fail('changed', 'a list has no data');
    const meta = isObj(body.meta) ? body.meta : {};
    const last = num(meta.last_page), current = num(meta.current_page) ?? page;
    const cards = body.data.map(cardOf);
    const holds = (card: Item) => [card.title, ...(card.altTitles ?? []).map((alt) => alt.text)].some((name) => String(name).toLowerCase().includes(typed.toLowerCase()));
    return { items: names.length && typed ? cards.filter(holds) : cards, next: last !== undefined && current < last && body.data.length ? current + 1 : null };
  };

  /** The front page's trending series, a day's or a week's: one part, novels among them, which aren't pictures. */
  const trending = async (type: string): Promise<Part<Item>> => {
    const body = await json(`${API}/trending?type=${type}`), all = Array.isArray(body) ? body : isObj(body) ? body.data : null;
    if (!Array.isArray(all)) return fail('changed', 'the trending list isn\'t a list');
    return { items: all.filter((s) => isObj(s) && s.series_type !== 'Novel').map(cardOf), next: null };
  };

  const series = async (slug: string): Promise<{ kept: Series; stats: Item['stats'] }> => {
    if (!SLUG.test(slug)) return fail('not-found', 'not a series\' slug');
    const said = await json(`${API}/series/${slug}`);
    return { kept: seriesOf(said), stats: statsOf(said) };
  };

  /** The series a ref and what was kept name: the slug kept first, as today's galleries rebuild their ref from it. */
  const slugOf = (ref: string, kept: Json | undefined): string => {
    const key = isObj(kept) ? str(kept.titleKey) ?? (isObj(kept.series) ? str(kept.series.key) : undefined) : undefined;
    return key && SLUG.test(key) ? key : partsOf(ref).series;
  };

  return {
    list: async (kind, next, how?: How) => (TRENDING[kind] ? trending(TRENDING[kind]) : LISTS.has(kind) ? browse('', how, kind, next) : fail('changed', `there is no list "${kind}"`)),
    search: async (query, next, how?: How) => browse(query, how, undefined, next),

    // A list names no series' tags or people: each card's own series is asked.
    detailsOf: (cards) => filled(cards, async ({ ref }) => {
      const { people, tags } = derivedOf((await series(ref)).kept);
      return compact({ people, tags });
    }),

    item: async (ref, kept) => { const { kept: said, stats } = await series(slugOf(ref, kept)); return compact<Item>({ ...itemOf(said), stats }); },

    chapters: async (ref, _next, kept): Promise<Part<Chapter>> => {
      const slug = slugOf(ref, kept);
      if (!SLUG.test(slug)) return fail('not-found', 'not a series\' slug');
      const listed = await json(`${API}/chapter/all/${slug}`);
      if (!Array.isArray(listed)) return fail('changed', 'a chapter list isn\'t a list');
      const now = Math.floor(Date.now() / 1000);
      // The site lists the newest first: the roster reads from the first.
      return { items: listed.map((c) => chapterOf(slug, c, now)).filter((c): c is Chapter => c !== undefined).reverse(), next: null };
    },

    pages: async (ref) => {
      const { series: slug, chapter } = partsOf(ref);
      if (!chapter || !SLUG.test(slug) || !SLUG.test(chapter)) return fail('not-found', 'not a chapter\'s ref');
      const body = await json(`${API}/chapter/${slug}/${chapter}`);
      if (!isObj(body) || !isObj(body.chapter)) return fail('changed', 'a chapter isn\'t as expected');
      const data = isObj(body.chapter.chapter_data) ? body.chapter.chapter_data : undefined;
      // A chapter sold for coins answers with `paywall` and no pages: the library asks for none (it's listed locked).
      if (body.paywall === true && !data) return fail('unavailable', 'the chapter is sold for coins');
      // Its pictures: `images` today; `files` and a list beside the chapter in the API's earlier answers.
      const images = asList(data?.images).length ? asList(data?.images)
        : asList(data?.files).length ? asList(data?.files).map((f) => (isObj(f) ? f.url : undefined)) : asList(body.data);
      const pages = images.map((image) => {
        const picture = address(image);
        return picture ? { picture } : fail('changed', 'a page has no address');
      });
      if (!pages.length) return fail('not-found', 'the chapter has no pictures');
      return pages;
    },

    // What a kept series holds (today's galleries' and this source's alike); nothing, where it keeps no series.
    derive: (kept) => {
      if (!isObj(kept) || !isObj(kept.series)) return null;
      const s = kept.series as Series;
      const key = str(s.key) ?? str(kept.titleKey);
      const derived = derivedOf(s, key);
      return Object.keys(derived).length ? { ...derived, ...(key && SLUG.test(key) ? { extra: keptOf({ ...s, key }) } : {}) } : null;
    },

    shortId: shortIdOf,
  };
});
