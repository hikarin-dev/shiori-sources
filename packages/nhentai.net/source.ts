// nhentai.net: nhentai's galleries, read from the site's published API (`/api/v2`): its lists and search, a
// gallery's whole data (pages included), the servers pictures are on (`/config`), and, with a person's API key,
// a gallery as one file.
import {
  category, compact, CATEGORIES, defineSource, fail, languageCode, mergePeople, people, seconds, tag, text,
  type How, type Item, type Json, type Page, type Part, type PictureAnswer, type Read, type Tag,
} from '../../lib/index.ts';

const API = 'https://nhentai.net/api/v2';
const CONFIG_SECONDS = 3600;     // the servers' list, kept as long as `h.cache` keeps anything
const MOST_KEPT = 120_000;       // `extra` stays within its 128 KB
// The site's categories as the model's, with the one this source declares (`words`).
const KINDS = [...CATEGORIES, 'asian porn'];
// The site's languages, as its search names them, by the filter's options.
const LANGUAGES = ['english', 'japanese', 'chinese'];
// The orders a search is asked in, by the manifest's sorts: the site's `sort` values.
const SORTS: Record<string, string> = {
  latest: 'date', popular: 'popular-today', 'popular-week': 'popular-week', 'popular-month': 'popular-month', 'popular-all': 'popular',
};
// The site's language tags by their ids, as a list's items name them (`tag_ids`): its own, seen in its galleries.
const LANGUAGE_TAGS: Record<number, string> = { 12227: 'en', 6346: 'ja', 29963: 'zh' };
// A tag's kind as the site's namespace in its search.
const NAMESPACES: Partial<Record<Tag['kind'], string>> = { tag: 'tag', parody: 'parody', character: 'character', group: 'group' };
// A path the API gives for a picture, relative to a server: `galleries/{media_id}/{name}`.
const PATH = /^galleries\/\d+\/[A-Za-z0-9._-]+$/;

type Obj = Record<string, unknown>;
interface Servers { images: string[]; thumbs: string[] }

const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const objects = (v: unknown): Obj[] => (Array.isArray(v) ? v.filter(isObj) : []);
const num = (v: unknown): number | undefined => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);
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

/** The item a kept gallery says, with no request. */
function itemOf(k: Obj): Item {
  const ref = idOf(k.id);
  if (!ref) return fail('changed', 'a gallery has no number');
  const titles = isObj(k.title) ? k.title : {};
  const title = text(titles.english) ?? text(titles.japanese) ?? text(titles.pretty);
  if (!title) return fail('changed', 'a gallery has no title');
  const ja = text(titles.japanese);
  const tags = objects(k.tags);
  const named = (type: string) => tags.filter((t) => t.type === type).map((t) => t.name);
  const pages = objects(k.pages);
  const cover = pathOf(isObj(k.cover) ? k.cover.path : undefined) ?? pathOf(isObj(k.thumbnail) ? k.thumbnail.path : undefined);
  const favourites = positive(k.num_favorites);
  const count = positive(k.num_pages) ?? (pages.length || undefined);
  return compact<Item>({
    ref,
    title,
    altTitles: ja && ja !== title ? [{ lang: 'ja', text: ja }] : undefined,
    cover: cover ? { path: cover } : undefined,
    people: mergePeople(people(named('artist'), ['art']), people(text(k.scanlator) ? [k.scanlator] : [], ['translator'])),
    tags: [
      ...named('tag').map((n) => tag('tag', n)),
      ...named('parody').map((n) => tag('parody', n)),
      ...named('character').map((n) => tag('character', n)),
      ...named('group').map((n) => tag('group', n)),
    ].filter((t) => t !== undefined),
    category: named('category').map((n) => category(n, KINDS)).find((c) => c !== undefined),
    language: named('language').map((n) => languageCode(n)).find((l) => l !== undefined),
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

/** A card, from a list's item (`GalleryListItem`): its titles, its thumbnail, its page count and favourites. */
function cardOf(g: Obj): Item | undefined {
  const ref = idOf(g.id);
  const title = text(g.english_title) ?? text(g.japanese_title);
  if (!ref || !title) return undefined;
  const ja = text(g.japanese_title);
  const cover = pathOf(g.thumbnail);
  const pages = positive(g.num_pages);
  const favourites = positive(g.num_favorites);
  return compact<Item>({
    ref,
    title,
    altTitles: ja && ja !== title ? [{ lang: 'ja', text: ja }] : undefined,
    cover: cover ? { path: cover } : undefined,
    language: (Array.isArray(g.tag_ids) ? g.tag_ids : []).map((id) => (typeof id === 'number' ? LANGUAGE_TAGS[id] : undefined)).find((l) => l !== undefined),
    counts: pages ? { pages } : undefined,
    stats: favourites ? { favourites } : undefined,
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
  const languageOf = (how?: How) => {
    const value = how?.filters?.language;
    return typeof value === 'string' && LANGUAGES.includes(value) ? value : undefined;
  };
  // The site's search: its words as typed (the site's own syntax), the tags chosen, the language, in an order.
  const search = async (words: string, next: Json, how: How | undefined, sort: string): Promise<Part<Item>> => {
    const terms = [text(words)];
    for (const t of how?.tags ?? []) {
      const ns = NAMESPACES[t.kind];
      const name = text(t.name)?.replace(/"/g, '');
      if (ns && name) terms.push(`${ns}:"${name}"`);
    }
    const language = languageOf(how);
    if (language) terms.push(`language:${language}`);
    // The site's search needs words; with none, every gallery (`pages:>0`, its documented syntax).
    const query = terms.filter(Boolean).join(' ') || 'pages:>0';
    const page = pageOf(next);
    const url = `${API}/search?${new URLSearchParams({ query, sort, page: String(page) })}`;
    return part((await h.fetch(url, { as: 'json' })).json, page);
  };

  return {
    list: async (kind, next, how) => {
      if (kind === 'popular') return search('', next, how, SORTS.popular!);
      if (kind !== 'latest') return fail('changed', `there is no list "${kind}"`);
      // The newest galleries are a list of their own; in one language, the search in its newest first.
      if (languageOf(how)) return search('', next, how, SORTS.latest!);
      const page = pageOf(next);
      return part((await h.fetch(`${API}/galleries?page=${page}`, { as: 'json' })).json, page);
    },

    search: async (query, next, how) => search(query, next, how, SORTS[how?.sort ?? ''] ?? SORTS.latest!),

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

    derive: (had) => {
      if (!isObj(had) || !idOf(had.id)) return fail('changed', 'nothing kept to read a gallery from');
      const kept = keptOf(had);
      return { ...itemOf(kept), extra: kept as Json };
    },

    reads: (address): Read | null => {
      const url = URL.parse(address);
      if (!url || !/^(?:www\.)?nhentai\.net$/i.test(url.hostname)) return null;
      const m = /^\/g\/(\d+)(?:\/\d+)?\/?$/.exec(url.pathname);
      return m ? { ref: m[1]! } : null;
    },
  };
});
