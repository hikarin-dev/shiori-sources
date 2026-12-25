// nhentai.net: nhentai's galleries, read from the site's published API (`/api/v2`): its lists and search, a
// gallery's whole data (pages included), the servers pictures are on (`/config`), and, with a person's API key,
// a gallery as one file.
import {
  category, compact, CATEGORIES, defineSource, fail, languageCode, mergePeople, people, seconds, tag, text,
  type Derived, type How, type Item, type Json, type Page, type Part, type PictureAnswer, type Read, type Tag,
} from '../../lib/index.ts';

const API = 'https://nhentai.net/api/v2';
const CONFIG_SECONDS = 3600;     // the servers' list, kept as long as `h.cache` keeps anything
const MOST_KEPT = 120_000;       // `extra` stays within its 128 KB
// The site's categories as the model's, with the one this source declares (`words`).
const KINDS = [...CATEGORIES, 'asian porn'];
// The site's category for a work with no sex in it: the model's `misc`, rated `suggestive`. Everything else the site
// has is `pornographic`.
const NON_H = 'non-h';
// The site's languages, as its search names them, by the filter's options.
const LANGUAGES = ['english', 'japanese', 'chinese', 'ukrainian', 'arabic'];
// The same, by the language's code: a search by a language (`search.languages`).
const LANGUAGE_WORDS: Record<string, string> = { en: 'english', ja: 'japanese', zh: 'chinese', uk: 'ukrainian', ar: 'arabic' };
// A person's role as the site's namespace in its search: an artist (`search.people`).
const PEOPLE: Partial<Record<string, string>> = { art: 'artist' };
// The categories the site has (`/tags/category`), as its search names them (`category:manga`), by the filter's options.
const CATEGORY_WORDS = ['doujinshi', 'manga', 'misc'];
// The least pages a gallery has, by the filter's options (`pages:>=20`).
const LEAST_PAGES: Record<string, number> = { 'min-20': 20, 'min-50': 50, 'min-100': 100, 'min-200': 200 };
// The greatest number the search takes: it reads any above it as this one (`favorites:>=20000` finds what `>=5000` does).
const MOST = 5000;
const HOUR = 3_600_000, DAY = 24 * HOUR;
// Tag names by their ids (`/tags/ids`): at most 100 ids a request, at most 3 requests for a part's cards, and the
// last names met kept (within `h.cache`'s 64 KB a value) so the next part asks only for the ones it hasn't met.
const IDS_A_LOOKUP = 100;
const LOOKUPS_A_PART = 3;
const NAMES_KEPT = 1000;
// The orders a list or a search is asked in, by the manifest's lists and sorts: the site's `sort` values.
const SORTS: Record<string, string> = {
  latest: 'date', popular: 'popular-today', 'popular-week': 'popular-week', 'popular-month': 'popular-month', 'popular-all': 'popular',
};
// The site's language tags by their ids, as a list's items name them (`tag_ids`): its own, seen in its galleries.
const TRANSLATED = 17249;
const LANGUAGE_TAGS: Record<number, string> = { 12227: 'en', 6346: 'ja', 29963: 'zh', 145695: 'uk', 141693: 'ar' };
// A tag's kind as the site's namespace in its search.
const NAMESPACES: Partial<Record<Tag['kind'], string>> = { tag: 'tag', parody: 'parody', character: 'character', group: 'group' };
// A path the API gives for a picture, relative to a server: `galleries/{media_id}/{name}`.
const PATH = /^galleries\/\d+\/[A-Za-z0-9._-]+$/;

type Obj = Record<string, unknown>;
interface Servers { images: string[]; thumbs: string[] }

const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const objects = (v: unknown): Obj[] => (Array.isArray(v) ? v.filter(isObj) : []);
const num = (v: unknown): number | undefined => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);
// Of a gallery's language tags, the one it can be read in: some of those tagged a translation keep the original's tag (Japanese) beside their own.
const spoken = (codes: (string | undefined)[], translated: boolean) => (translated ? codes.find((l) => l !== undefined && l !== 'ja') : undefined) ?? codes.find((l) => l !== undefined);
const positive = (v: unknown): number | undefined => { const n = num(v); return n && n > 0 ? n : undefined; };
const idOf = (v: unknown): string | undefined => (typeof v === 'number' || (typeof v === 'string' && /^\d+$/.test(v)) ? String(v) : undefined);
const pathOf = (v: unknown): string | undefined => (typeof v === 'string' && PATH.test(v.replace(/^\/+/, '')) ? v.replace(/^\/+/, '') : undefined);

// ── A gallery ──

/** What an item keeps: the gallery's own values, in the shape today's galleries keep them (`sourceMetadata`: the
 *  API's own objects), so `derive` reads both. Its similar galleries are kept by number and title alone. Where the
 *  whole would pass `extra`'s size, the tags lose what the item doesn't read, then the pages their thumbnails: the
 *  pages' paths find the pictures again, so they go last. */
function keptOf(g: Obj): Obj {
  const kept: Obj = compact({
    id: g.id, media_id: g.media_id, title: g.title, cover: g.cover, thumbnail: g.thumbnail, scanlator: g.scanlator,
    upload_date: g.upload_date, tags: g.tags, num_pages: g.num_pages, num_favorites: g.num_favorites, pages: g.pages,
    related: objects(g.related).map((r) => compact({ id: r.id, english_title: r.english_title, japanese_title: r.japanese_title })),
  });
  if (JSON.stringify(kept).length <= MOST_KEPT) return kept;
  kept.tags = objects(g.tags).map((t) => compact({ id: t.id, type: t.type, name: t.name, url: t.url }));
  if (JSON.stringify(kept).length <= MOST_KEPT) return kept;
  kept.pages = objects(g.pages).map((p) => compact({ number: p.number, path: p.path, width: p.width, height: p.height }));
  if (JSON.stringify(kept).length <= MOST_KEPT) return kept;
  delete kept.related;
  return kept;
}

/** What a gallery's tags (the API's tag objects, `{ type, name }`) say: its artists, its tags by kind, its category
 *  and rating, and its language. A language tag that names no language (`translated`, `rewrite`) is a tag of its
 *  own. */
function describe(tags: Obj[], scanlator?: unknown): Pick<Item, 'people' | 'tags' | 'category' | 'rating' | 'language'> {
  const named = (type: string) => tags.filter((t) => t.type === type).map((t) => t.name);
  const kinds = named('category').map((n) => text(n)?.toLowerCase());
  const languages = named('language');
  return {
    people: mergePeople(people(named('artist'), ['art']), people(text(scanlator) ? [scanlator] : [], ['translator'])),
    tags: [
      ...named('tag').map((n) => tag('tag', n)),
      ...named('parody').map((n) => tag('parody', n)),
      ...named('character').map((n) => tag('character', n)),
      ...named('group').map((n) => tag('group', n)),
      ...languages.filter((n) => languageCode(n) === undefined).map((n) => tag('other', n)),
    ].filter((t) => t !== undefined),
    category: kinds.map((n) => (n === NON_H ? 'misc' : category(n, KINDS))).find((c) => c !== undefined),
    rating: kinds.includes(NON_H) ? 'suggestive' : 'pornographic',
    language: spoken(languages.map((n) => languageCode(n)), languages.includes('translated')),
  };
}

/** What a kept gallery says, with no request. A field it lacks is left out, its number and its title among them, and
 *  its rating where it keeps no tags to read it from. */
function derivedOf(k: Obj): Derived {
  const ref = idOf(k.id);
  const titles = isObj(k.title) ? k.title : {};
  const title = text(titles.english) ?? text(titles.japanese) ?? text(titles.pretty);
  const said = describe(objects(k.tags), k.scanlator);
  const ja = text(titles.japanese);
  const pages = objects(k.pages);
  const cover = pathOf(isObj(k.cover) ? k.cover.path : undefined) ?? pathOf(isObj(k.thumbnail) ? k.thumbnail.path : undefined);
  const favourites = positive(k.num_favorites);
  const count = positive(k.num_pages) ?? (pages.length || undefined);
  return compact<Derived>({
    ref,
    title,
    altTitles: ja && ja !== title ? [{ lang: 'ja', text: ja }] : undefined,
    cover: cover ? { path: cover } : undefined,
    ...said,
    rating: Array.isArray(k.tags) ? said.rating : undefined,
    posted: seconds(k.upload_date),
    counts: count ? { pages: count } : undefined,
    related: objects(k.related).flatMap((r) => {
      const other = idOf(r.id);
      const name = text(r.english_title) ?? text(r.japanese_title);
      return other && other !== ref ? [compact({ ref: other, relation: 'similar' as const, title: name })] : [];
    }),
    pageHints: pages.length && pages.every((p) => positive(p.width) && positive(p.height))
      ? pages.map((p) => ({ width: p.width as number, height: p.height as number })) : undefined,
    thumbs: pages.length && pages.every((p) => pathOf(p.thumbnail)) ? true : undefined,
    stats: favourites ? { favourites } : undefined,
  });
}

/** The item a gallery the API gave says. */
function itemOf(k: Obj): Item {
  const item = derivedOf(k);
  if (!item.ref) return fail('changed', 'a gallery has no number');
  return item.title ? item as Item : fail('changed', 'a gallery has no title');
}

const tagIds = (v: unknown): number[] => (Array.isArray(v) ? v.filter((id): id is number => Number.isInteger(id)) : []);

/** A card, from a list's item (`GalleryListItem`): its titles, its thumbnail, its page count and favourites, and
 *  its language by its tags' ids. It keeps those ids (`extra`), for `detailsOf` to name. A gallery the person's
 *  blacklist hides (`blacklisted`, with a key) is no card. */
function cardOf(g: Obj): Item | undefined {
  const ref = idOf(g.id);
  const title = text(g.english_title) ?? text(g.japanese_title);
  if (!ref || !title || g.blacklisted === true) return undefined;
  const ja = text(g.japanese_title);
  const cover = pathOf(g.thumbnail);
  const pages = positive(g.num_pages);
  const favourites = positive(g.num_favorites);
  const ids = tagIds(g.tag_ids);
  return compact<Item>({
    ref,
    title,
    altTitles: ja && ja !== title ? [{ lang: 'ja', text: ja }] : undefined,
    cover: cover ? { path: cover } : undefined,
    language: spoken(ids.map((id) => LANGUAGE_TAGS[id]), ids.includes(TRANSLATED)),
    counts: pages ? { pages } : undefined,
    stats: favourites ? { favourites } : undefined,
    extra: ids.length ? { tag_ids: ids } : undefined,
  });
}

/** A kept gallery's pages, where it names every one, else none. */
function keptPages(ref: string, had: unknown): Obj[] {
  if (!isObj(had) || idOf(had.id) !== ref) return [];
  const pages = objects(had.pages);
  return pages.length && pages.every((p) => pathOf(p.path)) ? pages : [];
}

// A server for a path, the same each time: the site's pages spread pictures over its servers.
const serverFor = (servers: string[], path: string) => servers[[...path].reduce((a, c) => a + c.charCodeAt(0), 0) % servers.length]!;

export default defineSource((h) => {
  // The servers pictures are on, as the site hands them out (`/config`), kept a while.
  const servers = async (fresh: boolean): Promise<Servers> => {
    const had = fresh ? undefined : await h.cache.get('servers');
    if (isObj(had)) return had as unknown as Servers;
    const got = (await h.fetch(`${API}/config`, { as: 'json' })).json;
    const list = (v: unknown) => (Array.isArray(v) ? v : []).filter((s): s is string => typeof s === 'string' && /^https:\/\/[it]\d*\.nhentai\.net\/?$/.test(s)).map((s) => s.replace(/\/$/, ''));
    const value: Servers = { images: list(isObj(got) ? got.image_servers : undefined), thumbs: list(isObj(got) ? got.thumb_servers : undefined) };
    if (!value.images.length || !value.thumbs.length) return fail('changed', 'the site names no picture servers');
    await h.cache.set('servers', value as unknown as Json, CONFIG_SECONDS);
    return value;
  };
  // A picture by its path, on the servers of its kind; where the server refuses it, the servers once more, and
  // one more try.
  const picture = async (p: unknown, kind: keyof Servers): Promise<PictureAnswer> => {
    const path = pathOf(isObj(p) ? p.path : undefined);
    if (!path) return fail('changed', 'a picture is { path }');
    try {
      return await h.picture(`${serverFor((await servers(false))[kind], path)}/${path}`, { see: [403, 404] });
    } catch (thrown) {
      const status = (thrown as { status?: number }).status;
      if (status !== 403 && status !== 404) throw thrown;
      await h.cache.drop('servers');
      return h.picture(`${serverFor((await servers(true))[kind], path)}/${path}`);
    }
  };

  const gallery = async (ref: string, related = false): Promise<Obj> => {
    if (!/^\d+$/.test(ref)) return fail('not-found', 'a gallery\'s ref is its number');
    const got = (await h.fetch(`${API}/galleries/${ref}${related ? '?include=related' : ''}`, { as: 'json' })).json;
    return isObj(got) && idOf(got.id) === ref ? got : fail('changed', 'the gallery answered isn\'t the one asked for');
  };

  // A part of a paged answer (`PaginatedResponse`): its cards, and the next page while there's one.
  const part = (got: unknown, page: number): Part<Item> => {
    if (!isObj(got) || !Array.isArray(got.result)) return fail('changed', 'a list isn\'t as expected');
    const items = objects(got.result).map(cardOf).filter((c) => c !== undefined);
    const pages = num(got.num_pages);
    return { items, next: pages !== undefined ? (page < pages ? page + 1 : null) : (items.length ? page + 1 : null) };
  };
  const pageOf = (next: Json) => (typeof next === 'number' && Number.isInteger(next) && next > 1 ? next : 1);
  // What a person typed: a number, and a day as when it starts (UTC).
  const counted = (typed: unknown) => positive(Number.parseInt(String(typed), 10));
  const dayOf = (typed: unknown): number => (typeof typed === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(typed.trim()) ? Date.parse(typed.trim()) : NaN);
  // An age as the search takes one: in hours while it takes that many, else in days.
  const aged = (sign: string, ms: number) => (ms / HOUR <= MOST ? `uploaded:${sign}${Math.ceil(ms / HOUR)}h` : `uploaded:${sign}${Math.ceil(ms / DAY)}d`);
  // The tags, people, language and filters chosen, as terms of the site's own search: `tag:"…"`, `artist:"…"`,
  // `language:english`, `category:manga`, `pages:>=20`, and each tag left out as `-tag:"…"`.
  const termsOf = (how?: How): string[] => {
    const terms: string[] = [];
    for (const t of how?.tags ?? []) {
      const ns = NAMESPACES[t.kind];
      const name = text(t.name)?.replace(/"/g, '');
      if (ns && name) terms.push(`${ns}:"${name}"`);
    }
    for (const p of how?.people ?? []) {
      const ns = PEOPLE[p.role];
      const name = text(p.name)?.replace(/"/g, '');
      if (ns && name) terms.push(`${ns}:"${name}"`);
    }
    const word = how?.language ? LANGUAGE_WORDS[how.language] : undefined;
    if (word) terms.push(`language:${word}`);
    const { language, category: kind, pages, exclude, favourites, ...typed } = how?.filters ?? {};
    if (typeof language === 'string' && LANGUAGES.includes(language)) terms.push(`language:${language}`);
    if (typeof kind === 'string' && CATEGORY_WORDS.includes(kind)) terms.push(`category:${kind}`);
    if (typeof pages === 'string' && LEAST_PAGES[pages]) terms.push(`pages:>=${LEAST_PAGES[pages]}`);
    const most = counted(typed['pages-most']), liked = counted(favourites);
    if (most) terms.push(`pages:<=${Math.min(most, MOST)}`);
    if (liked) terms.push(`favorites:>=${Math.min(liked, MOST)}`);
    // (It counts a gallery's age back from now. The clock is taken to the hour, so the same search asks the same address for a while.)
    const now = Math.floor(Date.now() / HOUR) * HOUR, from = now - dayOf(typed.after), until = now - dayOf(typed.before) - DAY;
    if (from > 0) terms.push(aged('<=', from));
    if (until > 0) terms.push(aged('>=', until));
    for (const left of (typeof exclude === 'string' ? exclude.split(',') : []).map((t) => t.trim().replace(/"/g, '')).filter(Boolean)) terms.push(`-tag:"${left}"`);
    return terms;
  };
  // The site's search: its words as typed (the site's own syntax) and the terms chosen, in an order.
  const search = async (words: string, next: Json, how: How | undefined, sort: string): Promise<Part<Item>> => {
    // The site's search needs words; with none, every gallery (`pages:>0`, its documented syntax).
    const query = [text(words), ...termsOf(how)].filter(Boolean).join(' ') || 'pages:>0';
    const page = pageOf(next);
    const url = `${API}/search?${new URLSearchParams({ query, sort, page: String(page) })}`;
    return part((await h.fetch(url, { as: 'json' })).json, page);
  };

  // The names of tags by their ids: those kept, and the rest asked for (`/tags/ids`), at most a part's worth.
  const tagNames = async (ids: number[]): Promise<Map<number, Obj>> => {
    const had = await h.cache.get('tag-names');
    const known = new Map<number, Obj>();
    for (const t of Array.isArray(had) ? had : []) if (Array.isArray(t) && typeof t[0] === 'number') known.set(t[0], { type: t[1], name: t[2] });
    const unmet = [...new Set(ids)].filter((id) => !known.has(id)).slice(0, IDS_A_LOOKUP * LOOKUPS_A_PART);
    if (!unmet.length) return known;
    for (let i = 0; i < unmet.length; i += IDS_A_LOOKUP) {
      const got = (await h.fetch(`${API}/tags/ids?ids=${unmet.slice(i, i + IDS_A_LOOKUP).join(',')}`, { as: 'json' })).json;
      if (!Array.isArray(got)) return fail('changed', 'the tags\' names aren\'t a list');
      for (const t of objects(got)) {
        const id = num(t.id), type = text(t.type), name = text(t.name);
        if (id !== undefined && type && name) known.set(id, { type, name });
      }
    }
    let keep = [...known].slice(-NAMES_KEPT).map(([id, t]) => [id, t.type, t.name] as Json);
    while (JSON.stringify(keep).length > 60_000) keep = keep.slice(keep.length >> 3);
    await h.cache.set('tag-names', keep, CONFIG_SECONDS);
    return known;
  };

  return {
    list: async (kind, next, how) => {
      // What the front page shows as popular now: one part, of the site's own choosing.
      if (kind === 'popular-now') {
        const got = (await h.fetch(`${API}/galleries/popular`, { as: 'json' })).json;
        return part({ result: got, num_pages: 1 }, 1);
      }
      const sort = SORTS[kind];
      if (!sort) return fail('changed', `there is no list "${kind}"`);
      // The newest galleries are a list of their own; with tags or filters chosen, and in the other orders, the
      // search.
      if (kind !== 'latest' || termsOf(how).length) return search('', next, how, sort);
      const page = pageOf(next);
      return part((await h.fetch(`${API}/galleries?page=${page}`, { as: 'json' })).json, page);
    },

    search: async (query, next, how) => search(query, next, how, SORTS[how?.sort ?? ''] ?? SORTS.latest!),

    // A part's cards with what their tags say: the tags' names asked for the whole part at once (a list names its
    // galleries' tags by id alone).
    detailsOf: async (cards) => {
      const ids = cards.map((card) => tagIds(isObj(card.extra) ? card.extra.tag_ids : undefined));
      const names = await tagNames(ids.flat());
      return cards.map((card, i) => {
        const tags = ids[i]!.flatMap((id): Obj[] => { const t = names.get(id); return t ? [t] : []; });
        if (!tags.length) return card;
        const said = describe(tags);
        return compact<Item>({ ...card, ...said, language: said.language ?? card.language });
      });
    },

    item: async (ref) => {
      const kept = keptOf(await gallery(ref, true));
      return { ...itemOf(kept), extra: kept as Json };
    },

    // What today's galleries keep names every page already; else the gallery is asked.
    pages: async (ref, had) => {
      const kept = keptPages(ref, had);
      const pages = kept.length ? kept : objects((await gallery(ref)).pages);
      if (!pages.length) return fail('not-found', 'the gallery has no pages');
      return pages.map((p): Page => {
        const path = pathOf(p.path);
        if (!path) return fail('changed', 'a page has no path');
        return compact<Page>({ picture: { path }, width: positive(p.width), height: positive(p.height) });
      });
    },

    page: async (p) => picture(p, 'images'),

    // A cover, a card's thumbnail or a page's thumbnail: all on the thumbnail servers.
    cover: async (p) => picture(p, 'thumbs'),

    thumbs: async (ref, _next, had) => {
      const kept = keptPages(ref, had);
      const pages = kept.length && kept.every((p) => pathOf(p.thumbnail)) ? kept : objects((await gallery(ref)).pages);
      return {
        items: pages.flatMap((p, i) => {
          const path = pathOf(p.thumbnail);
          return path ? [{ page: i + 1, picture: { path } }] : [];
        }),
        next: null,
      };
    },

    // The gallery as one file: the site signs a short-lived address for a person's API key (a `zip` of its pages,
    // named by number). With no key the site refuses it (401), which the library reads as `sign-in`.
    archive: async (ref) => {
      if (!/^\d+$/.test(ref)) return fail('not-found', 'a gallery\'s ref is its number');
      const got = (await h.fetch(`${API}/galleries/${ref}/download?format=zip`, { method: 'POST', as: 'json' })).json;
      const url = isObj(got) && typeof got.url === 'string' ? URL.parse(got.url) : null;
      if (!url || url.protocol !== 'https:' || !/^i\d*\.nhentai\.net$/.test(url.hostname)) return fail('changed', 'the site gave no address for the file');
      return { url: url.href };
    },

    // Whose key it is: the site's own profile for the key (`/user`, `UserMeResponse`). With no key the site
    // answers 401, which is no one.
    account: async () => {
      const got = await h.fetch(`${API}/user`, { as: 'json', see: [401] });
      if (got.status === 401) return null;
      const name = isObj(got.json) ? text(got.json.username) : undefined;
      return name ? { name } : fail('changed', 'the site\'s profile names no one');
    },

    // What a kept gallery holds; nothing, where it keeps nothing this source can read.
    derive: (had) => {
      if (!isObj(had)) return null;
      const kept = keptOf(had);
      const derived = derivedOf(kept);
      return Object.keys(derived).length ? { ...derived, extra: kept as Json } : null;
    },

    reads: (address): Read | null => {
      const url = URL.parse(address);
      if (!url || !/^(?:www\.)?nhentai\.net$/i.test(url.hostname)) return null;
      // Any address under a gallery's: its own, its pages'.
      const m = /^\/g\/(\d+)(?:\/|$)/.exec(url.pathname);
      return m ? { ref: m[1]! } : null;
    },
  };
});
