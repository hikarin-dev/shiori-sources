// families/ehentai: the gallery system E-Hentai and ExHentai share, on either host. A list or a search is the site's
// own page of results read for its galleries' ids and tokens, and their details come from the site's JSON API
// (`gdata`, 25 galleries a request); a gallery's pages are the links its own pages list (`/s/{page token}/{gid}-{n}`),
// and a page's picture is the address its viewer page shows. A site's own values (`site`): `home`, its front page;
// `api`, its API's address. Neither site says whose account is signed in on a page a source can read (NOTES.md).
import {
  absolute, all, attr, category, compact, defineSource, fail, first, languageCode, namespaced, parse, people, plain, text,
  type Derived, type How, type Item, type Json, type Page, type Part, type PictureAnswer, type Read, type Tag,
} from '../../lib/index.ts';

const MOST_A_REQUEST = 25;      // galleries the API answers at once (the API's page: "25 entries per request")
const KEPT_SECONDS = 300;       // a gallery's page of thumbnails is kept five minutes, as long as the library keeps a list's part
const GALLERY = /\/g\/(\d+)\/([0-9a-f]{10})(?:\/|$)/;
const VIEWER = /\/s\/([0-9a-f]{10})\/(\d+)-(\d+)(?:[/?#]|$)/;
const TOKEN = /^[0-9a-f]{10}$/;
// The site's categories as the model's (Non-H and Private have no word in the model, and are left out).
const KINDS = ['doujinshi', 'manga', 'artist cg', 'game cg', 'western', 'image set', 'cosplay', 'asian porn', 'misc'];
// A category's bit in the search's `f_cats`, which names the categories left out.
const BITS: Record<string, number> = {
  misc: 1, doujinshi: 2, manga: 4, artistcg: 8, gamecg: 16, imageset: 32, cosplay: 64, asianporn: 128, nonh: 256, western: 512,
};
const ALL_BITS = 1023;
// The minimum rating, as the search's `f_srdd`.
const STARS: Record<string, number> = { two: 2, three: 3, four: 4, five: 5 };
// The fewest pages, as the search's `f_spf`.
const FEWEST: Record<string, number> = { 'min-20': 20, 'min-50': 50, 'min-100': 100, 'min-200': 200 };
// The toplists' numbers (`tl`), by the lists' ids, and how many parts of 50 the site shows of one.
const TOPLISTS: Record<string, number> = { 'popular-day': 15, 'popular-month': 13, 'popular-year': 12, 'popular-all': 11 };
const TOPLIST_PARTS = 200;
// The site's languages, by the model's codes, as its `language:` tags name them.
const LANGUAGES: Record<string, string> = {
  ja: 'japanese', en: 'english', zh: 'chinese', ko: 'korean', nl: 'dutch', fr: 'french', de: 'german', hu: 'hungarian',
  it: 'italian', pl: 'polish', pt: 'portuguese', ru: 'russian', es: 'spanish', th: 'thai', vi: 'vietnamese',
};
// `language:` tags that say how a gallery is written, not which language it's in.
const NOT_LANGUAGES = new Set(['translated', 'rewrite', 'speechless', 'text cleaned']);
// A tag's kind, by the site's namespaces where they differ from the shared ones: `temp` is a tag waiting for its namespace.
const NAMESPACES: Record<string, Tag['kind']> = { temp: 'tag' };
// The model's tag kinds as the site's namespaces, for a search.
const SEARCHED: Partial<Record<Tag['kind'], string>> = {
  'tag:female': 'female', 'tag:male': 'male', 'tag:mixed': 'mixed', parody: 'parody', character: 'character',
  group: 'group', cosplayer: 'cosplayer', other: 'other',
};
// What a gallery's page says in place of the gallery when it's flagged offensive: a warning a person passes on the site.
const WARNING = 'Never Warn Me Again';

type Obj = Record<string, unknown>;
/** A gallery's page link: its page token, and its number. */
interface Viewer { s: string; n: number; thumb?: Json }
/** One page of a gallery's thumbnails: their links, and how many such pages the gallery has. */
interface Sheet { links: Viewer[]; pages: number }

const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const asString = (v: unknown): string | undefined => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : undefined);
const whole = (v: unknown): number | undefined => { const n = Number(v); return Number.isInteger(n) && n > 0 ? n : undefined; };

/** What a gallery's API entry says, with no request: an entry the API answers, or what a gallery kept of one (the
 *  API's shape, or the shape today's galleries kept of a gallery's page, which has no title). A field it lacks is left
 *  out, its id and its title among them. */
function derivedOf(entry: Obj, home: string): Derived {
  const id = asString(entry.gid ?? entry.id);
  const ref = id && /^\d+$/.test(id) ? id : undefined;
  const title = plain(text(entry.title)) ?? plain(text(entry.title_jpn));
  const ja = plain(text(entry.title_jpn));
  const tags: Tag[] = [], artists: string[] = [], languages: string[] = [];
  for (const raw of Array.isArray(entry.tags) ? entry.tags : []) {
    const s = text(raw);
    if (!s) continue;
    const colon = s.indexOf(':');
    const space = colon > 0 ? s.slice(0, colon) : '', name = s.slice(colon + 1);
    if (space === 'artist') artists.push(name);
    else if (space === 'language') { if (!NOT_LANGUAGES.has(name)) languages.push(name); }
    else { const t = namespaced(s, NAMESPACES); if (t) tags.push(t); }
  }
  const kind = text(entry.category);
  return compact<Derived>({
    ref,
    title,
    altTitles: ja && ja !== title ? [{ lang: 'ja', text: ja }] : undefined,
    cover: typeof entry.thumb === 'string' ? absolute(entry.thumb, home) : undefined,
    people: people(artists, ['art']),
    tags,
    category: category(kind, KINDS),
    // Everything the site has is for adults, but its Non-H galleries, which are kept apart by their category.
    rating: kind && kind.toLowerCase() !== 'non-h' ? 'pornographic' : undefined,
    posted: whole(entry.posted),
    language: languages.map(languageCode).find((code) => code !== undefined),
    counts: whole(entry.filecount) ? { pages: whole(entry.filecount)! } : undefined,
    uploader: text(entry.uploader),
  });
}

/** The item a gallery's API entry says. */
function itemOf(entry: Obj, home: string): Item {
  const item = derivedOf(entry, home);
  return item.ref && item.title ? item as Item : fail('changed', 'a gallery\'s entry has no id or no title');
}

/** What a gallery's page of thumbnails links to, in order, and how many such pages it has. */
function sheetOf(html: string | undefined, gid: string, home: string): Sheet {
  if (html?.includes(WARNING)) return fail('check', 'the gallery is behind the site\'s content warning');
  const doc = parse(html ?? '');
  const root = first(doc, '#gdt');
  if (!root) return fail('changed', 'a gallery\'s page has no thumbnails');
  const links: Viewer[] = [];
  for (const a of all(root, 'a[href]')) {
    const m = VIEWER.exec(attr(a, 'href') ?? '');
    if (!m || m[2] !== gid) continue;
    // The thumbnail is the background of the element with a style, inside the link or around it.
    const styled = first(a, '[style*="url("]') ?? a.closest('[style*="url("]');
    links.push(compact<Viewer>({ s: m[1]!, n: Number(m[3]), thumb: thumbOf(attr(styled, 'style'), home) }));
  }
  const numbers = all(doc, 'table.ptt td a').map((a) => whole(text(a.textContent))).filter((n) => n !== undefined);
  return { links, pages: Math.max(1, ...numbers) };
}

/** A thumbnail from its element's style: the picture alone, or its place on a sheet that holds several. */
function thumbOf(style: string | undefined, home: string): Json | undefined {
  const url = /url\(\s*['"]?([^'")]+)['"]?\s*\)/.exec(style ?? '')?.[1];
  const picture = url ? absolute(url, home) : undefined;
  if (!picture) return undefined;
  const w = whole(/(?:^|[;\s])width:\s*(\d+)px/.exec(style!)?.[1]), h = whole(/(?:^|[;\s])height:\s*(\d+)px/.exec(style!)?.[1]);
  const at = /\)\s*(-?\d+)(?:px)?\s+(-?\d+)(?:px)?/.exec(style!);
  const x = at ? -Number(at[1]) : 0, y = at ? -Number(at[2]) : 0;
  // The style gives the box a pixel taller than its piece of the sheet (JHenTai reads it one less).
  return w && h && h > 1 && at ? { picture, x, y, w, h: h - 1 } : picture;
}

/** The address of the picture a page's viewer shows, the key that asks the viewer for another server, and the file as
 * uploaded where the picture shown is a smaller copy of it. */
function viewerOf(html: string | undefined): { src: string; reload?: string; original?: string } {
  const doc = parse(html ?? '');
  const src = attr(first(doc, '#img'), 'src');
  if (!src) return fail('changed', 'a page\'s viewer shows no picture');
  // The site shows this picture in place of a page when the visitor's allowance of pictures is used up.
  if (/\/509\.(?:gif|png|webp)$/.test(src)) return fail('quota', 'the allowance of pictures is used up');
  const reload = /nl\('([^']+)'\)/.exec(attr(first(doc, '#loadfail'), 'onclick') ?? '')?.[1];
  const original = attr(first(doc, 'a[href*="/fullimg/"]'), 'href');
  return { src, ...(reload ? { reload } : {}), ...(original ? { original } : {}) };
}

export default defineSource((h, site) => {
  const home = typeof site?.home === 'string' ? site.home : fail('changed', 'the site\'s home isn\'t given');
  const api = typeof site?.api === 'string' ? site.api : fail('changed', 'the site\'s API isn\'t given');
  const host = new URL(home).hostname;

  const ask = async (body: Json): Promise<Obj> => {
    const json = (await h.fetch(api, { method: 'POST', json: body, as: 'json' })).json;
    if (!isObj(json) || typeof json.error === 'string') return fail('changed', `the API answered ${isObj(json) && typeof json.error === 'string' ? json.error : 'no object'}`);
    return json;
  };
  // Each gallery's API entry, in the order asked, 25 to a request. A gallery the API has no entry for is left out.
  const entries = async (galleries: [gid: string, token: string][]): Promise<Obj[]> => {
    const out: Obj[] = [];
    for (let at = 0; at < galleries.length; at += MOST_A_REQUEST) {
      const chunk = galleries.slice(at, at + MOST_A_REQUEST);
      const got = await ask({ method: 'gdata', gidlist: chunk.map(([gid, token]) => [Number(gid), token]), namespace: 1 });
      const byId = new Map((Array.isArray(got.gmetadata) ? got.gmetadata : []).filter(isObj).map((e) => [String(e.gid), e]));
      for (const [gid] of chunk) { const e = byId.get(gid); if (e && !e.error) out.push(e); }
    }
    return out;
  };
  const card = (entry: Obj): Item => ({ ...itemOf(entry, home), extra: { token: String(entry.token) } });

  // One page of the site's results: the galleries it links, in order, and its cursor to the next page.
  const results = async (url: string): Promise<Part<Item>> => {
    const html = (await h.fetch(url)).text ?? '';
    const doc = parse(html);
    const table = first(doc, '.itg');
    if (!table) {
      if (/No hits found/i.test(html)) return { items: [], next: null };
      return fail('changed', 'a page of results has no list of galleries');
    }
    const seen = new Set<string>();
    const galleries: [string, string][] = [];
    for (const a of all(table, 'a[href]')) {
      const m = GALLERY.exec(attr(a, 'href') ?? '');
      if (m && !seen.has(m[1]!)) { seen.add(m[1]!); galleries.push([m[1]!, m[2]!]); }
    }
    const after = URL.parse(attr(first(doc, '#unext'), 'href') ?? '', home)?.searchParams.get('next');
    const items = (await entries(galleries)).map(card);
    return { items, next: after && /^[\d-]+$/.test(after) && galleries.length ? after : null };
  };
  const paged = (url: URL, next: Json): string => {
    if (typeof next === 'string' && /^[\d-]+$/.test(next)) url.searchParams.set('next', next);
    return url.href;
  };

  // The search's words: the query, then each tag, person and language in the site's syntax (`female:"name$"`).
  const words = (query: string, how?: How): string => {
    const quoted = (space: string, name: string) => `${space}:"${name.replace(/"/g, '')}$"`;
    const terms = [text(query) ?? ''];
    for (const t of how?.tags ?? []) { const space = SEARCHED[t.kind]; const name = text(t.name); if (space && name) terms.push(quoted(space, name.toLowerCase())); }
    for (const p of how?.people ?? []) { const name = text(p.name); if (p.role === 'art' && name) terms.push(quoted('artist', name.toLowerCase())); }
    if (how?.language && LANGUAGES[how.language]) terms.push(quoted('language', LANGUAGES[how.language]!));
    // Tags left out, by commas: in the namespace given (`female:glasses`), else in any.
    const out = how?.filters?.exclude;
    for (const one of typeof out === 'string' ? out.toLowerCase().split(',') : []) {
      const [, space, name] = /^\s*-*(?:([a-z]+):)?(.*?)\s*$/.exec(one.replace(/["$]/g, ''))!;
      if (name) terms.push(space ? `-${quoted(space, name)}` : `-"${name}$"`);
    }
    return terms.filter(Boolean).join(' ');
  };

  // A gallery's token: kept with its ref, or asked of the API from one of its pages' tokens.
  const tokenOf = async (gid: string, kept?: Json): Promise<string> => {
    if (!/^\d+$/.test(gid)) return fail('not-found', 'a gallery\'s ref is its id');
    const k = isObj(kept) ? kept : {};
    if (typeof k.token === 'string' && TOKEN.test(k.token)) return k.token;
    if (typeof k.ptoken === 'string' && TOKEN.test(k.ptoken) && whole(k.page)) {
      const got = await ask({ method: 'gtoken', pagelist: [[Number(gid), k.ptoken, whole(k.page)!]] });
      const one = (Array.isArray(got.tokenlist) ? got.tokenlist : []).find((t) => isObj(t) && String(t.gid) === gid) as Obj | undefined;
      if (typeof one?.token === 'string' && TOKEN.test(one.token)) return one.token;
      return fail('not-found', `the API knows no gallery for that page: ${String(one?.error ?? 'no answer')}`);
    }
    return fail('not-found', 'a gallery is opened with its token, and none was kept');
  };

  // One page of a gallery's thumbnails, kept a while so its pages and its thumbnails ask it once.
  const sheet = async (gid: string, token: string, p: number): Promise<Sheet> => {
    const key = `sheet:${host}:${gid}:${p}`;
    const had = await h.cache.get(key);
    if (isObj(had) && Array.isArray(had.links)) return had as unknown as Sheet;
    const got = sheetOf((await h.fetch(`${home}/g/${gid}/${token}/${p ? `?p=${p}` : ''}`)).text, gid, home);
    if (!got.links.length) return fail(p ? 'changed' : 'not-found', 'a gallery\'s page lists no pages');
    await h.cache.set(key, got as unknown as Json, KEPT_SECONDS);
    return got;
  };

  // A page's viewer, asked for its picture; where the server it names fails, the viewer once more for another.
  const viewer = (picture: Json) => {
    const g = isObj(picture) ? asString(picture.g) : undefined, s = isObj(picture) ? picture.s : undefined, n = isObj(picture) ? whole(picture.n) : undefined;
    if (!g || !/^\d+$/.test(g) || typeof s !== 'string' || !TOKEN.test(s) || !n) return fail('changed', 'a page is { g, s, n }');
    return `${home}/s/${s}/${g}-${n}`;
  };

  return {
    list: async (kind, next) => {
      if (kind === 'latest') return results(paged(new URL(`${home}/`), next));
      if (kind === 'popular') return results(`${home}/popular`);
      if (TOPLISTS[kind]) {
        const p = typeof next === 'number' && next > 0 ? next : 0;
        const part = await results(`${home}/toplist.php?tl=${TOPLISTS[kind]}${p ? `&p=${p}` : ''}`);
        return { items: part.items, next: part.items.length && p + 1 < TOPLIST_PARTS ? p + 1 : null };
      }
      return fail('changed', `there is no list "${kind}"`);
    },

    search: async (query, next, how) => {
      const url = new URL(`${home}/`);
      const f = words(query, how);
      if (f) url.searchParams.set('f_search', f);
      const chosen = how?.filters?.category;
      const kept = Array.isArray(chosen) ? chosen.filter((c): c is string => typeof c === 'string' && c in BITS) : [];
      if (kept.length) url.searchParams.set('f_cats', String(ALL_BITS - kept.reduce((sum, c) => sum + BITS[c]!, 0)));
      const stars = STARS[String(how?.filters?.rating ?? '')];
      if (stars) { url.searchParams.set('f_srdd', String(stars)); url.searchParams.set('f_sr', 'on'); }
      const fewest = FEWEST[String(how?.filters?.pages ?? '')];
      if (fewest) url.searchParams.set('f_spf', String(fewest));
      const most = /^\s*(\d{1,4})\s*$/.exec(String(how?.filters?.['pages-most'] ?? ''))?.[1];
      if (most) url.searchParams.set('f_spt', most);
      if (how?.filters?.expunged === true) url.searchParams.set('f_sh', 'on');
      if (how?.filters?.torrent === true) url.searchParams.set('f_sto', 'on');
      if (fewest || most || how?.filters?.expunged === true || how?.filters?.torrent === true) url.searchParams.set('advsearch', '1');
      return results(paged(url, next));
    },

    item: async (ref, kept) => {
      const token = await tokenOf(ref, kept);
      const [entry] = await entries([[ref, token]]);
      if (!entry) return fail('not-found', 'the API has no entry for the gallery');
      return { ...itemOf(entry, home), thumbs: true, extra: { ...entry, id: entry.gid } as Json };
    },

    pages: async (ref, kept) => {
      const token = await tokenOf(ref, kept);
      const firstSheet = await sheet(ref, token, 0);
      const links = [...firstSheet.links];
      for (let p = 1; p < firstSheet.pages; p++) links.push(...(await sheet(ref, token, p)).links);
      if (links.some((l, i) => l.n !== i + 1)) return fail('changed', 'a gallery\'s pages aren\'t numbered in order');
      // (Only a site whose manifest offers the choice is asked for originals: they are a signed-in account's.)
      const full = site?.originals === true && await h.setting('quality') === 'original';
      return links.map((l): Page => ({ picture: { g: ref, s: l.s, n: l.n, ...(full ? { full } : {}) } }));
    },

    page: async (picture): Promise<PictureAnswer> => {
      const at = viewer(picture);
      const shown = viewerOf((await h.fetch(at)).text);
      if (isObj(picture) && picture.full === true && shown.original) return h.picture(shown.original);
      try {
        return await h.picture(shown.src);
      } catch (thrown) {
        // A page's server is one of many run by the site's visitors; the viewer's own "reload" names another.
        if ((thrown as { code?: string }).code !== 'unavailable' || !shown.reload) throw thrown;
        const again = viewerOf((await h.fetch(`${at}?nl=${encodeURIComponent(shown.reload)}`)).text);
        return h.picture(again.src);
      }
    },

    thumbs: async (ref, next, kept) => {
      const token = await tokenOf(ref, kept);
      const p = typeof next === 'number' && next > 0 ? next : 0;
      const got = await sheet(ref, token, p);
      return {
        items: got.links.flatMap((l) => (l.thumb !== undefined ? [{ page: l.n, picture: l.thumb as never }] : [])),
        next: p + 1 < got.pages ? p + 1 : null,
      };
    },

    // What a kept gallery holds (thumbnails where it keeps the token they're asked with); nothing, where it holds
    // nothing this source can read.
    derive: (kept) => {
      if (!isObj(kept)) return null;
      const derived = derivedOf(kept, home);
      if (!Object.keys(derived).length) return null;
      return { ...derived, ...(typeof kept.token === 'string' && TOKEN.test(kept.token) ? { thumbs: true } : {}), extra: kept as Json };
    },

    link: (ref, kept) => (isObj(kept) && typeof kept.token === 'string' && TOKEN.test(kept.token) && /^\d+$/.test(ref) ? `${home}/g/${ref}/${kept.token}/` : null),

    // A gallery's address, or one of its pages' (whose page token the API turns into the gallery's).
    reads: (address): Read | null => {
      const url = URL.parse(address);
      if (!url || (url.hostname !== host && !url.hostname.endsWith(`.${host}`))) return null;
      const g = GALLERY.exec(url.pathname);
      if (g) return { ref: g[1]!, kept: { token: g[2]! } };
      const s = VIEWER.exec(url.pathname);
      return s ? { ref: s[2]!, kept: { ptoken: s[1]!, page: Number(s[3]) } } : null;
    },
  };
});
