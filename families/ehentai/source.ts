// families/ehentai: the gallery system E-Hentai and ExHentai share, on either host. A list or a search is the site's
// own page of results read for its galleries' ids and tokens, and their details come from the site's JSON API
// (`gdata`, 25 galleries a request); a gallery's pages are the links its own pages list (`/s/{page token}/{gid}-{n}`),
// and a page's picture is the address its viewer page shows. A site's own values (`site`): `home`, its front page;
// `api`, its API's address. Neither site says whose account is signed in on a page a source can read (NOTES.md).
import {
  absolute, all, attr, category, compact, count, daysIn, defineSource, fail, first, lines, listIn, namespaced, parse, people,
  plain, rangeIn, text, type Derived, type How, type Item, type Json, type Page, type Part, type PictureAnswer,
  type Read, type Tag,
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
// The toplists' numbers (`tl`), by the lists' ids, and how many parts of 50 the site shows of one.
const TOPLISTS: Record<string, number> = { 'popular-day': 15, 'popular-month': 13, 'popular-year': 12, 'popular-all': 11 };
const TOPLIST_PARTS = 200;
// The site's languages, by the model's codes, as its `language:` tags name them (its "creole" and "ndebele" name no one
// language, and are left out).
const LANGUAGES: Record<string, string> = {
  ja: 'japanese', en: 'english', zh: 'chinese', ko: 'korean', es: 'spanish', ru: 'russian', fr: 'french', pt: 'portuguese', vi: 'vietnamese', th: 'thai',
  de: 'german', it: 'italian', pl: 'polish', id: 'indonesian', hu: 'hungarian', nl: 'dutch', tr: 'turkish', uk: 'ukrainian', ar: 'arabic', cs: 'czech',
  af: 'afrikaans', sq: 'albanian', arc: 'aramaic', hy: 'armenian', bn: 'bengali', bs: 'bosnian', bg: 'bulgarian', my: 'burmese', ca: 'catalan', ceb: 'cebuano',
  cr: 'cree', hr: 'croatian', da: 'danish', eo: 'esperanto', et: 'estonian', fi: 'finnish', ka: 'georgian', el: 'greek', gu: 'gujarati', he: 'hebrew', hi: 'hindi',
  hmn: 'hmong', is: 'icelandic', ga: 'irish', jv: 'javanese', kn: 'kannada', kk: 'kazakh', km: 'khmer', ku: 'kurdish', lad: 'ladino', lo: 'lao', la: 'latin',
  lv: 'latvian', mr: 'marathi', mn: 'mongolian', ne: 'nepali', no: 'norwegian', om: 'oromo', pap: 'papiamento', ps: 'pashto', fa: 'persian', pa: 'punjabi',
  ro: 'romanian', sg: 'sango', sa: 'sanskrit', sr: 'serbian', sn: 'shona', sk: 'slovak', sl: 'slovenian', so: 'somali', sw: 'swahili', sv: 'swedish',
  fil: 'tagalog', ta: 'tamil', te: 'telugu', bo: 'tibetan', ti: 'tigrinya', ur: 'urdu', cy: 'welsh', yi: 'yiddish', zu: 'zulu',
};
// `language:` tags that say how a gallery is written, not which language it's in.
const NOT_LANGUAGES = new Set(['translated', 'rewrite', 'speechless', 'text cleaned']);
// A tag's kind, by the site's namespaces where they differ from the shared ones: `temp` is a tag waiting for its namespace.
const NAMESPACES: Record<string, Tag['kind']> = { temp: 'tag' };
// The model's tag kinds as the site's namespaces, for a search.
const SEARCHED: Partial<Record<Tag['kind'], string>> = {
  tag: 'tag', 'tag:female': 'female', 'tag:male': 'male', 'tag:mixed': 'mixed', parody: 'parody', character: 'character',
  group: 'group', cosplayer: 'cosplayer', location: 'location', other: 'other',
};
const CODES = new Map(Object.entries(LANGUAGES).map(([code, name]) => [name, code]));
// What lifts the filters a person set for themselves on the site, by the search's parameter.
const LIFTED: Record<string, string> = { language: 'f_sfl', uploader: 'f_sfu', tags: 'f_sft' };
// What a gallery's page says in place of the gallery when it's flagged offensive: a warning a person passes on the site.
const WARNING = 'Never Warn Me Again';

type Obj = Record<string, unknown>;
/** A gallery's page link: its page token, and its number. */
interface Viewer { s: string; n: number; thumb?: Json }
/** One page of a gallery's thumbnails: their links, and how many such pages the gallery has. */
interface Sheet { links: Viewer[]; pages: number; said?: Said }
/** What only a gallery's own page says of it: its uploader's words, its later uploads, its first pages' shapes (as wide and
 * high as their thumbnails), and what its readers made of it. */
interface Said { comment?: string; newer?: { gid: string; token: string; title?: string }[]; shapes?: [number, number][]; votes?: number; favourites?: number }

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
  let wordless = false;
  for (const raw of Array.isArray(entry.tags) ? entry.tags : []) {
    const s = text(raw);
    if (!s) continue;
    const colon = s.indexOf(':');
    const space = colon > 0 ? s.slice(0, colon) : '', name = s.slice(colon + 1);
    if (space === 'artist') artists.push(name);
    else if (space === 'language') { if (!NOT_LANGUAGES.has(name)) languages.push(name); else wordless ||= name === 'speechless' || name === 'text cleaned'; }
    else { const t = namespaced(s, NAMESPACES); if (t) tags.push(t); }
  }
  const kind = text(entry.category), shapes = Array.isArray(entry.shapes) ? entry.shapes as [number, number][] : [];
  const older = asString(entry.parent_gid);
  return compact<Derived>({
    ref,
    title,
    description: lines(entry.comment),
    altTitles: ja && ja !== title ? [{ lang: 'ja', text: ja }] : undefined,
    cover: typeof entry.thumb === 'string' ? absolute(entry.thumb, home) : undefined,
    people: people(artists, ['art']),
    tags,
    category: category(kind, KINDS),
    // Everything the site has is for adults, but its Non-H galleries, which are kept apart by their category.
    rating: kind && kind.toLowerCase() !== 'non-h' ? 'pornographic' : undefined,
    posted: whole(entry.posted),
    // (A gallery with no language's tag is one the site calls Japanese.)
    language: languages.map((name) => CODES.get(name)).find((code) => code !== undefined) ?? (tags.length && !languages.length && !wordless ? 'ja' : undefined),
    counts: whole(entry.filecount) ? { pages: whole(entry.filecount)! } : undefined,
    uploader: text(entry.uploader),
    related: [
      ...(Array.isArray(entry.newer) ? entry.newer as NonNullable<Said['newer']> : []).map((g) => compact({ ref: g.gid, relation: 'newer' as const, title: g.title })),
      ...(older && older !== '0' ? [{ ref: older, relation: 'older' as const }] : []),
    ],
    pageHints: shapes.map(([width, height]) => ({ width, height })),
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
  return { links, pages: Math.max(1, ...numbers), said: saidOf(doc, links, home) };
}

/** What a gallery's page says of it beside its thumbnails. */
function saidOf(doc: Document, links: Viewer[], home: string): Said {
  const facts = new Map(all(doc, '#gdd tr').map((row) => [text(first(row, '.gdt1')?.textContent), text(first(row, '.gdt2')?.textContent)]));
  const shapes = links.map(({ thumb }) => (isObj(thumb) ? [thumb.w, thumb.h] as [number, number] : undefined));
  return compact<Said>({
    comment: plain(first(doc, '#comment_0')),
    newer: all(doc, '#gnd a[href]').flatMap((a) => { const m = GALLERY.exec(URL.parse(attr(a, 'href')!, home)?.pathname ?? ''); return m ? [compact({ gid: m[1]!, token: m[2]!, title: text(a.textContent) })] : []; }),
    // (From page 1 on, each with its own: a shape means nothing without its page.)
    shapes: links[0]?.n === 1 && shapes.every((s) => s !== undefined) ? shapes as [number, number][] : [],
    votes: count(first(doc, '#rating_count')?.textContent),
    favourites: facts.get('Favorited:') === 'Once' ? 1 : count(facts.get('Favorited:')),
  });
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

/**
 * The pages a search asks the site for. It finds nothing where the most is under 10, the least over 1000, or the two are
 * close ("Your page range filter is too narrow"): it's asked for more, and what doesn't fit is left out by its count.
 */
function pagesAsked({ from, to }: { from?: number; to?: number }): { from?: number; to?: number } {
  const most = to === undefined ? undefined : Math.max(to, 10);
  const least = Math.min(from ?? 0, 1000, ...(most === undefined ? [] : [most - 20, Math.floor(most * 0.8)]));
  return { ...(least > 0 ? { from: least } : {}), ...(most === undefined ? {} : { to: most }) };
}

export default defineSource((h, site) => {
  const home = typeof site?.home === 'string' ? site.home : fail('changed', 'the site\'s home isn\'t given');
  const api = typeof site?.api === 'string' ? site.api : fail('changed', 'the site\'s API isn\'t given');
  const tops = typeof site?.tops === 'string' ? site.tops : home;   // the host that has the toplists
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
  const scored = (entry: Obj, said?: Said) => compact({ score: Number(entry.rating) || undefined, votes: said?.votes, favourites: said?.favourites });
  const card = (entry: Obj): Item => compact({ ...itemOf(entry, home), stats: scored(entry), extra: { token: String(entry.token) } });

  // One page of the site's results: the galleries it links, in order, and its cursor to the next page.
  const linked = async (url: string): Promise<{ galleries: [string, string][]; next: string | null }> => {
    const html = (await h.fetch(url)).text ?? '';
    const doc = parse(html);
    const table = first(doc, '.itg');
    if (!table) {
      if (/No hits found|No unfiltered results/i.test(html)) return { galleries: [], next: null };
      return fail('changed', 'a page of results has no list of galleries');
    }
    const seen = new Set<string>();
    const galleries: [string, string][] = [];
    for (const a of all(table, 'a[href]')) {
      const m = GALLERY.exec(attr(a, 'href') ?? '');
      if (m && !seen.has(m[1]!)) { seen.add(m[1]!); galleries.push([m[1]!, m[2]!]); }
    }
    // (Read from its last page back, `prev`, its "Prev" leads on.)
    const way = new URL(url).searchParams.has('prev') ? 'prev' : 'next';
    const after = URL.parse(attr(first(doc, `#u${way}`), 'href') ?? '', home)?.searchParams.get(way);
    return { galleries, next: after && /^[\d-]+$/.test(after) && galleries.length ? after : null };
  };
  const results = async (url: string): Promise<Part<Item>> => {
    const { galleries, next } = await linked(url);
    return { items: (await entries(galleries)).map(card), next };
  };
  const paged = (url: URL, next: Json, way: 'next' | 'prev' = 'next'): string => {
    if (typeof next === 'string' && /^[\d-]+$/.test(next)) url.searchParams.set(way, next);
    return url.href;
  };

  // The search's words: the query, then each tag, person and language in the site's syntax (`female:"name$"`).
  const words = (query: string, how?: How): string => {
    const quoted = (space: string, name: string) => `${space}:"${name.replace(/"/g, '')}$"`;
    const terms = [text(query) ?? ''];
    for (const t of how?.tags ?? []) { const space = SEARCHED[t.kind]; const name = text(t.name); if (space && name) terms.push(quoted(space, name.toLowerCase())); }
    for (const p of how?.people ?? []) { const name = text(p.name); if (p.role === 'art' && name) terms.push(quoted('artist', name.toLowerCase())); }
    // (Several languages are each an alternative, `~`: a gallery in any of them.)
    const spoken = [...new Set([...(how?.language ? [how.language] : []), ...listIn(how, 'language')])].flatMap((code) => LANGUAGES[code] ?? []);
    for (const name of spoken) terms.push(`${spoken.length > 1 ? '~' : ''}${quoted('language', name)}`);
    const uploader = text(how?.filters?.uploader);
    if (uploader) terms.push(`uploader:"${uploader.replace(/"/g, '')}"`);
    // Tags left out: in the namespace given (`female:glasses`), else in any.
    for (const one of listIn(how, 'exclude')) {
      const [, space, name] = /^\s*-*(?:([a-z]+):)?(.*?)\s*$/.exec(one.toLowerCase().replace(/["$]/g, ''))!;
      if (name) terms.push(space ? `-${quoted(space, name)}` : `-"${name}$"`);
    }
    return terms.filter(Boolean).join(' ');
  };

  // A gallery's token: kept with its ref, asked of the API from one of its pages' tokens, or told by a search for its id
  // (which answers the later upload in place of one replaced).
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
    const found = (await linked(`${home}/?f_search=${encodeURIComponent(`gid:${gid}`)}`)).galleries.find(([id]) => id === gid);
    return found?.[1] ?? fail('not-found', 'the site lists no such gallery');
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
        const part = await results(`${tops}/toplist.php?tl=${TOPLISTS[kind]}${p ? `&p=${p}` : ''}`);
        return { items: part.items, next: part.items.length && p + 1 < TOPLIST_PARTS ? p + 1 : null };
      }
      return fail('changed', `there is no list "${kind}"`);
    },

    search: async (query, next, how) => {
      const url = new URL(`${home}/`);
      const f = words(query, how);
      if (f) url.searchParams.set('f_search', f);
      const kept = listIn(how, 'category').filter((c) => c in BITS);
      if (kept.length) url.searchParams.set('f_cats', String(ALL_BITS - kept.reduce((sum, c) => sum + BITS[c]!, 0)));
      const stars = STARS[String(how?.filters?.stars ?? '')];
      if (stars) { url.searchParams.set('f_srdd', String(stars)); url.searchParams.set('f_sr', 'on'); }
      const pages = rangeIn(how, 'pages'), asked = pagesAsked(pages);
      if (asked.from) url.searchParams.set('f_spf', String(asked.from));
      if (asked.to) url.searchParams.set('f_spt', String(asked.to));
      const only = listIn(how, 'only'), lifted = listIn(how, 'lift');
      if (only.includes('expunged')) url.searchParams.set('f_sh', 'on');
      if (only.includes('torrent')) url.searchParams.set('f_sto', 'on');
      for (const [id, name] of Object.entries(LIFTED)) if (lifted.includes(id)) url.searchParams.set(name, 'on');
      if ([...url.searchParams.keys()].some((name) => /^f_s[hptf]/.test(name))) url.searchParams.set('advsearch', '1');
      // The newest first, or from the site's last page back (its "Last", `prev=1`). It starts at a day by the site's own "Seek",
      // which counts that day in, and ends at the first gallery past the other end of the days asked.
      const oldest = how?.sort === 'oldest', way = oldest ? 'prev' : 'next', days = daysIn(how, 'posted');
      const start = oldest ? days.from : days.to;
      if (!next && (oldest || start)) url.searchParams.set(way, '1');
      if (!next && start) url.searchParams.set('seek', start);
      const part = await results(paged(url, next, way));
      const since = days.from ? Date.parse(days.from) / 1000 : 0, until = days.to ? Date.parse(days.to) / 1000 + 86_400 : Infinity;
      const items = part.items.filter(({ posted, counts }) => (posted === undefined || (posted >= since && posted < until))
        && (counts?.pages === undefined || (counts.pages >= (pages.from ?? 0) && counts.pages <= (pages.to ?? Infinity))));
      const past = part.items.some(({ posted }) => posted !== undefined && (oldest ? posted >= until : posted < since));
      return { items: oldest ? items.reverse() : items, next: past ? null : part.next };
    },

    item: async (ref, had) => {
      const token = await tokenOf(ref, had);
      const [entry] = await entries([[ref, token]]);
      if (!entry) return fail('not-found', 'the API has no entry for the gallery');
      const { said } = await sheet(ref, token, 0);   // (the page its thumbnails and its pages are read from too)
      const { comment, newer, shapes } = said ?? {}, kept = compact({ ...entry, id: entry.gid, comment, newer, shapes });
      return compact({ ...itemOf(kept, home), thumbs: true, stats: scored(entry, said), extra: kept as unknown as Json });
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
