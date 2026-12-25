// hitomi.la: Hitomi's galleries, read from the public files its own pages read: the lists (`.nozomi` files of gallery
// numbers), each gallery's file (`galleries/{id}.js`, read as data), the word index for search, and the small file of
// current values (`gg.js`, read as text) that says which server holds a picture.
import {
  category, compact, defineSource, fail, languageCode, listIn, people, seconds, tag, text, type Calls, type Derived, type How, type Item,
  type Json, type Page, type Part, type PictureAnswer, type Read, type Tag,
} from '../../lib/index.ts';

const LTN = 'https://ltn.gold-usergeneratedcontent.net';
const CDN = 'gold-usergeneratedcontent.net';
const PART = 25;                 // cards a part, as the site's own list pages show
const RULES_SECONDS = 60;        // gg.js is asked again after a minute, as the references do
const KEPT_SECONDS = 300;        // a search's gallery numbers, the word index's version and upper nodes, and a
                                 // gallery's file, kept five minutes, as long as the library keeps a list's part
const MOST_SEARCH_KEPT = 8000;   // a search's numbers are kept where they're few enough to,
const CARRIED = 600;             // and of a longer one the next this many go in `next` (8,000 characters at most)
const MOST_GALLERY_KEPT = 60_000;// …and a gallery's file where it fits `h.cache` (64 KB a value)
const NODE_BYTES = 464;          // one node of the word index, as the references read it
const MOST_KEPT = 120_000;       // `extra` stays within its 128 KB
const KINDS = ['doujinshi', 'manga', 'artist cg', 'game cg', 'image set', 'anime'];
const TYPES = ['doujinshi', 'manga', 'artistcg', 'gamecg', 'imageset'];   // the same, as the site's lists name them (but for its anime: videos, with no pages)
const HASH = /^[0-9a-f]{64}$/;
// A tag's kind as the site's namespace for its list (`{area}/{tag}-{language}.nozomi`).
const AREAS: Partial<Record<Tag['kind'], [area: string, prefix: string]>> = {
  'tag': ['tag', ''], 'tag:female': ['tag', 'female:'], 'tag:male': ['tag', 'male:'],
  'parody': ['series', ''], 'character': ['character', ''], 'group': ['group', ''],
};
// The site's languages, as its lists name them.
const LANGUAGES = [
  'indonesian', 'javanese', 'catalan', 'cebuano', 'czech', 'danish', 'german', 'estonian', 'english', 'spanish',
  'esperanto', 'french', 'hindi', 'icelandic', 'italian', 'khmer', 'latin', 'hungarian', 'dutch', 'norwegian',
  'polish', 'portuguese', 'romanian', 'albanian', 'slovak', 'serbian', 'finnish', 'swedish', 'tagalog',
  'vietnamese', 'turkish', 'greek', 'bulgarian', 'mongolian', 'russian', 'ukrainian', 'hebrew', 'arabic',
  'persian', 'thai', 'burmese', 'korean', 'chinese', 'japanese', 'sanskrit',
];
const TEXTLESS = 'textless narrative';   // among its languages, and none
/** The site's orders, by the ids of the lists and sorts: how its files are named (`{by}/{key}`). */
type Order = readonly [by: 'date' | 'popular', key: string];
const ADDED: Order = ['date', 'added'];
const ORDERS: Record<string, Order> = {
  latest: ADDED, published: ['date', 'published'],
  oldest: ADDED,                 // the same list, from its end
  popular: ['popular', 'today'], 'popular-week': ['popular', 'week'], 'popular-month': ['popular', 'month'], 'popular-year': ['popular', 'year'],
};

type Obj = Record<string, unknown>;
interface File { hash?: string; name?: string; width?: number; height?: number }
/** Where gg.js says a picture is: the path's start, and each server's number by the picture's id. */
interface Rules { b: string; d: number; on: [server: number, ids: number[]][] }

const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const asList = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const objects = (v: unknown): Obj[] => asList(v).filter(isObj);

// ── A gallery ──

/** A gallery's file, `var galleryinfo = {…}`, read as the JSON it holds. */
function galleryOf(js: string | undefined): Obj {
  const from = js?.indexOf('{') ?? -1, to = js?.lastIndexOf('}') ?? -1;
  if (!js || from < 0 || to < from) return fail('changed', 'a gallery\'s file holds no gallery');
  let value: unknown;
  try { value = JSON.parse(js.slice(from, to + 1)); } catch { return fail('changed', 'a gallery\'s file isn\'t JSON'); }
  return isObj(value) ? value : fail('changed', 'a gallery\'s file holds no gallery');
}

/** What an item keeps: the gallery's own values, in the shape today's galleries keep them (`sourceMetadata`), so
 *  `derive` reads both. Reading something kept gives it back unchanged. Where the whole would pass `extra`'s size,
 *  files lose their names, then their sizes, then themselves: their hashes find the pages again, so they go last. */
function keptOf(g: Obj): Obj {
  const files = objects(g.files).map((f) => compact<File>({
    hash: typeof f.hash === 'string' ? f.hash : undefined, name: typeof f.name === 'string' ? f.name : undefined,
    width: typeof f.width === 'number' ? f.width : undefined, height: typeof f.height === 'number' ? f.height : undefined,
  }));
  const kept: Obj = compact({
    id: g.id, title: g.title, japanese_title: g.japanese_title, language: g.language, language_localname: g.language_localname,
    type: g.type, date: g.date, datepublished: g.datepublished,
    artists: g.artists, groups: g.groups, parodies: g.parodies ?? g.parodys, characters: g.characters, tags: g.tags,
    related: g.related, languages: objects(g.languages).map((l) => compact({ galleryid: l.galleryid, name: l.name })),
    nhentaigalleryid: g.nhentaigalleryid, files, pages: g.pages,
  });
  if (JSON.stringify(kept).length <= MOST_KEPT) return kept;
  kept.files = files.map((f) => compact<File>({ hash: f.hash, width: f.width, height: f.height }));
  if (JSON.stringify(kept).length <= MOST_KEPT) return kept;
  kept.files = files.map((f) => compact<File>({ hash: f.hash }));
  if (JSON.stringify(kept).length <= MOST_KEPT) return kept;
  delete kept.files;
  kept.pages = files.length;
  return kept;
}

/** An anime: a video, with no page to read. */
const video = (g: Obj): boolean => g.type === 'anime';
const named = (list: unknown, key: string): unknown[] => objects(list).map((one) => one[key]);

/** What a kept gallery says, with no request. A field it lacks is left out, its number and its title among them. */
function derivedOf(k: Obj): Derived {
  const title = text(k.title) ?? text(k.japanese_title);
  const ja = text(k.japanese_title);
  const files = objects(k.files) as File[];
  const id = /^\d+$/.test(String(k.id)) ? String(k.id) : undefined;
  const sex = (t: Obj): Tag['kind'] => (t.female === '1' || t.female === 1 ? 'tag:female' : t.male === '1' || t.male === 1 ? 'tag:male' : 'tag');
  const tags = [
    ...objects(k.tags).map((t) => tag(sex(t), t.tag)),
    ...named(k.parodies, 'parody').map((n) => tag('parody', n)),
    ...named(k.characters, 'character').map((n) => tag('character', n)),
    ...named(k.groups, 'group').map((n) => tag('group', n)),
  ].filter((t) => t !== undefined);
  const year = typeof k.datepublished === 'string' ? /^(\d{4})/.exec(k.datepublished)?.[1] : undefined;
  const count = files.length || (typeof k.pages === 'number' ? k.pages : 0);
  const others = objects(k.languages).map((l) => ({ ref: String(l.galleryid), language: languageCode(l.name) })).filter(({ ref }) => /^\d+$/.test(ref) && ref !== id);
  const nh = typeof k.nhentaigalleryid === 'number' || typeof k.nhentaigalleryid === 'string' ? String(k.nhentaigalleryid) : undefined;
  return compact<Derived>({
    ref: id,
    title,
    altTitles: ja && ja !== title ? [{ lang: 'ja', text: ja }] : undefined,
    cover: files[0]?.hash ? { hash: files[0].hash } : undefined,
    people: people(named(k.artists, 'artist'), ['art']),
    tags,
    category: category(k.type, KINDS),
    language: languageCode(k.language),
    posted: seconds(k.date),
    years: year ? { start: Number(year) } : undefined,
    counts: count ? { pages: count } : undefined,
    related: [
      ...asList(k.related).map(String).filter((r) => /^\d+$/.test(r)).map((r) => ({ ref: r, relation: 'similar' as const })),
      ...others.map((other) => compact({ ...other, relation: 'translation' as const })),
    ],
    links: nh && /^\d+$/.test(nh) ? [{ site: 'nhentai', id: nh, url: `https://nhentai.net/g/${nh}/` }] : undefined,
    pageHints: files.length && files.every((f) => f.width && f.height) ? files.map((f) => ({ width: f.width!, height: f.height! })) : undefined,
    thumbs: files.length && files.every((f) => f.hash) ? true : undefined,
  });
}

/** The item a gallery's file says. */
function itemOf(k: Obj): Item {
  const item = derivedOf(k);
  if (!item.ref) return fail('changed', 'a gallery has no number');
  return item.title ? item as Item : fail('changed', 'a gallery has no title');
}

/** A card: the item as a list shows it, without what only a reader needs. */
function cardOf(k: Obj): Item {
  const { pageHints: _hints, thumbs: _thumbs, ...card } = itemOf(k);
  return card;
}

// ── Numbers and addresses ──

/** A `.nozomi` file's gallery numbers: 32-bit numbers, big-endian. */
function idsOf(bytes: ArrayBuffer | undefined): number[] {
  if (!bytes) return fail('changed', 'a list came with no bytes');
  const view = new DataView(bytes);
  const out: number[] = [];
  for (let at = 0; at + 4 <= view.byteLength; at += 4) out.push(view.getUint32(at));
  return out;
}

// A name as its list's address writes it: spaces and the rest escaped, the namespace's colon kept.
const escaped = (s: string) => encodeURIComponent(s).replace(/%3A/gi, ':');
/** A list's file: an area and its tag (none: the site's index), in a language, in an order. The site's own pages
 *  name them so: `index-{language}`, `{by}/{key}-{language}`, `{area}/{tag}-{language}`, `{area}/{by}/{key}/{tag}-{language}`. */
function nozomi(area: string | null, tag: string, language: string, [by, key]: Order = ADDED): string {
  const ordered = by !== ADDED[0] || key !== ADDED[1];
  const path = area ? [area, ...(ordered ? [by, key] : []), `${escaped(tag)}-${escaped(language)}`].join('/')
    : ordered ? `${by}/${key}-${escaped(language)}` : `${escaped(tag)}-${escaped(language)}`;
  return `${LTN}/${path}.nozomi`;
}
/** A namespaced term's list ("female:glasses", "artist:x", "language:english"), or null where the site can have none. */
function termList(term: string, language: string, order: Order = ADDED): string | null {
  const colon = term.indexOf(':');
  const ns = term.slice(0, colon), name = term.slice(colon + 1);
  if (!name) return null;
  if (ns === 'female' || ns === 'male') return nozomi('tag', term, language, order);
  if (ns === 'language') return nozomi(null, 'index', name, order);
  return /^[a-z]+$/.test(ns) ? nozomi(ns, name, language, order) : null;
}

/** Whether a term is several, of which a gallery needs one. */
const either = (term: string) => term.includes('|');

/** The picture's id, from its hash: its last three characters, the last first (gg.js's `s`). */
const imageId = (hash: string) => parseInt(hash.slice(-1) + hash.slice(-3, -1), 16);
const serverOf = (rules: Rules, id: number) => rules.on.find(([, ids]) => ids.includes(id))?.[0] ?? rules.d;
const pageAddress = (rules: Rules, hash: string) => `https://w${1 + serverOf(rules, imageId(hash))}.${CDN}/${rules.b}${imageId(hash)}/${hash}.webp`;
// A thumbnail: big for a cover, small for a page, as the site's own pages and node-hitomi name them.
const thumbAddress = (size: 'big' | 'small') => (rules: Rules, hash: string) =>
  `https://${String.fromCharCode(97 + serverOf(rules, imageId(hash)))}tn.${CDN}/webp${size}tn/${hash.slice(-1)}/${hash.slice(-3, -1)}/${hash}.webp`;

/** gg.js read as text: its default server, each `case` list with the server it names, and `b`, however spaced. */
function rulesOf(js: string | undefined): Rules {
  const d = /\bvar\s+o\s*=\s*(\d+)/.exec(js ?? '')?.[1];
  const b = /\bb\s*:\s*['"]([^'"]*)['"]/.exec(js ?? '')?.[1];
  if (!js || d === undefined || b === undefined) return fail('changed', 'gg.js isn\'t as expected');
  const on: [number, number[]][] = [];
  let pending: number[] = [];
  for (const m of js.matchAll(/\bcase\s+(\d+)\s*:|\bo\s*=\s*(\d+)\s*;\s*break\s*;/g)) {
    if (m[1] !== undefined) pending.push(Number(m[1]));
    else { on.push([Number(m[2]), pending]); pending = []; }
  }
  return { b, d: Number(d), on };
}

// ── The word index (the site's search over titles) ──

interface Node { keys: Uint8Array[]; datas: [offset: number, length: number][]; subs: number[] }

function nodeOf(bytes: ArrayBuffer | undefined): Node {
  if (!bytes) return fail('changed', 'a node of the word index came with no bytes');
  const view = new DataView(bytes);
  let at = 0;
  const int = () => { const v = view.getInt32(at); at += 4; return v; };
  const long = () => { const v = Number(view.getBigUint64(at)); at += 8; return v; };
  const keys: Uint8Array[] = [];
  for (let n = int(); n > 0; n--) {
    const size = int();
    if (size < 1 || size > 32) return fail('changed', 'a node of the word index isn\'t as expected');
    keys.push(new Uint8Array(bytes, at, size));
    at += size;
  }
  const datas: [number, number][] = [];
  for (let n = int(); n > 0; n--) datas.push([long(), int()]);
  const subs: number[] = [];
  for (let n = 0; n < 17; n++) subs.push(long());
  return { keys, datas, subs };
}

const compare = (a: Uint8Array, b: Uint8Array) => {
  for (let i = 0; i < Math.min(a.length, b.length); i++) if (a[i] !== b[i]) return a[i]! < b[i]! ? -1 : 1;
  return 0;
};
const toBase64 = (bytes: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(bytes)));
const fromBase64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)).buffer;

// ── The calls ──

export default defineSource((h) => {
  const bytes = (url: string, from: number, to: number, see?: number[]) =>
    h.fetch(url, { as: 'bytes', headers: { range: `bytes=${from}-${to}` }, ...(see ? { see } : {}) });

  // A gallery's file, kept a while (what an item keeps of it, where that fits), so the item a card opens, its
  // pages and its thumbnails ask nothing more.
  const gallery = async (id: string): Promise<Obj> => {
    const had = await h.cache.get(`g:${id}`);
    if (isObj(had)) return had;
    const g = galleryOf((await h.fetch(`${LTN}/galleries/${id}.js`)).text);
    const kept = keptOf(g);
    if (JSON.stringify(kept).length <= MOST_GALLERY_KEPT) await h.cache.set(`g:${id}`, kept as Json, KEPT_SECONDS);
    return g;
  };
  const cards = async (ids: number[]): Promise<Item[]> => {
    const got = await Promise.all(ids.map((id) => gallery(String(id)).then((g) => (video(g) ? undefined : cardOf(keptOf(g))), (thrown: { code?: string }) => {
      // A gallery taken down since the list was made is left out.
      if (thrown?.code === 'not-found') return undefined;
      throw thrown;
    })));
    return got.filter((card) => card !== undefined);
  };

  const rules = async (fresh: boolean): Promise<Rules> => {
    const had = fresh ? undefined : await h.cache.get('gg');
    if (isObj(had)) return had as unknown as Rules;
    const value = rulesOf((await h.fetch(`${LTN}/gg.js`)).text);
    await h.cache.set('gg', value as unknown as Json, RULES_SECONDS);
    return value;
  };
  // A picture by the current rules; where its server refuses it, the rules once more, and one more try.
  const picture = async (hash: unknown, address: (rules: Rules, hash: string) => string): Promise<PictureAnswer> => {
    if (typeof hash !== 'string' || !HASH.test(hash)) return fail('changed', 'a picture is { hash }');
    try {
      return await h.picture(address(await rules(false), hash), { see: [403, 404] });
    } catch (thrown) {
      const status = (thrown as { status?: number }).status;
      if (status !== 403 && status !== 404) throw thrown;
      await h.cache.drop('gg');
      return h.picture(address(await rules(true), hash));
    }
  };

  // One part of a `.nozomi` list, from a number of galleries in. A list the site hasn't (a language with no
  // gallery in it, a tag no gallery has) is an empty one.
  const listPart = async (url: string | null, next: Json, oldest = false): Promise<Part<Item>> => {
    if (url && oldest) return endPart(url, next);
    const offset = typeof next === 'number' && next > 0 ? next : 0;
    if (!url) return { items: [], next: null };
    const got = await bytes(url, offset * 4, (offset + PART) * 4 - 1, [404, 416]);
    if (got.status === 404 || got.status === 416) return { items: [], next: null };
    const all = idsOf(got.bytes);
    // A server that ignores the range sends the whole list.
    const ids = got.status === 200 ? all.slice(offset, offset + PART) : all;
    const total = got.status === 200 ? all.length : typeof got.total === 'number' ? got.total / 4 : undefined;
    const after = offset + ids.length;
    return { items: await cards(ids), next: (total !== undefined ? after < total : ids.length === PART) ? after : null };
  };
  // The same from the list's end, the oldest first: `next` is how many galleries are left.
  const endPart = async (url: string, next: Json): Promise<Part<Item>> => {
    const from = typeof next === 'number' && next > 0 ? next : null;
    const got = await h.fetch(url, { as: 'bytes', headers: { range: from === null ? `bytes=-${PART * 4}` : `bytes=${Math.max(0, from - PART) * 4}-${from * 4 - 1}` }, see: [404, 416] });
    if (got.status === 404 || got.status === 416) return { items: [], next: null };
    const all = idsOf(got.bytes), whole = got.status === 200;
    const end = from ?? (whole ? all.length : (got.total ?? 0) / 4);
    const ids = whole ? all.slice(Math.max(0, end - PART), end) : all, left = end - ids.length;
    return { items: await cards(ids.reverse()), next: left > 0 ? left : null };
  };
  // A list's file read whole, for a search; one the site hasn't is no gallery.
  const whole = async (url: string | null): Promise<number[]> => {
    if (!url) return [];
    const got = await h.fetch(url, { as: 'bytes', see: [404] });
    return got.status === 404 ? [] : idsOf(got.bytes);
  };

  // The languages and the kinds of work chosen, as the site's lists name them.
  const languagesOf = (how?: How): string[] => {
    const pressed = how?.language ? LANGUAGES.find((name) => languageCode(name) === how.language) : undefined;
    return [...new Set([...listIn(how, 'language').map((id) => (id === 'textless-narrative' ? TEXTLESS : id)).filter((name) => name === TEXTLESS || LANGUAGES.includes(name)), ...(pressed ? [pressed] : [])])];
  };
  const typesOf = (how?: How) => listIn(how, 'category').filter((type) => TYPES.includes(type));

  // A part of a search's galleries: `ids` is all of them, or (`rest`) those carried from `at` on.
  const partOf = async (ids: number[], at: number, rest: boolean): Promise<Part<Item>> => {
    const here = rest ? ids : ids.slice(at), after = at + Math.min(PART, here.length), left = here.slice(PART);
    // (The carried ones run out before the search does: then its lists are read again.)
    const next = rest || ids.length > MOST_SEARCH_KEPT ? { at: after, ids: left.slice(0, CARRIED) } : after;
    return { items: await cards(here.slice(0, PART)), next: left.length || (rest && here.length === PART) ? next : null };
  };

  // The word index's version, and its nodes near the root, which every word's lookup reads.
  const indexVersion = async (): Promise<string> => {
    const had = await h.cache.get('index');
    if (typeof had === 'string') return had;
    const version = text((await h.fetch(`${LTN}/galleriesindex/version`)).text);
    if (!version || !/^\d+$/.test(version)) return fail('changed', 'the word index has no version');
    await h.cache.set('index', version, KEPT_SECONDS);
    return version;
  };
  const indexNode = async (version: string, address: number, depth: number): Promise<Node> => {
    const key = `node:${version}:${address}`;
    const had = depth < 2 ? await h.cache.get(key) : undefined;
    if (typeof had === 'string') return nodeOf(fromBase64(had));
    const got = (await bytes(`${LTN}/galleriesindex/galleries.${version}.index`, address, address + NODE_BYTES - 1)).bytes;
    if (depth < 2 && got) await h.cache.set(key, toBase64(got), KEPT_SECONDS);
    return nodeOf(got);
  };

  // The galleries a word's titles hold, by the site's word index.
  const byWord = async (word: string): Promise<number[]> => {
    const version = await indexVersion();
    const key = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(word))).slice(0, 4);
    let depth = 0;
    let node = await indexNode(version, 0, depth);
    for (;;) {
      let at = node.keys.findIndex((k) => compare(key, k) <= 0);
      if (at < 0) at = node.keys.length;
      if (at < node.keys.length && compare(key, node.keys[at]!) === 0) break;
      const sub = node.subs[at];
      if (!sub) return [];
      node = await indexNode(version, sub, ++depth);
    }
    const at = node.keys.findIndex((k) => compare(key, k) === 0);
    const [offset, length] = node.datas[at] ?? fail('changed', 'the word index names no data for a word it has');
    if (length < 4 || length > 100_000_000) return fail('changed', 'the word index names data of no sense');
    const ids = idsOf((await bytes(`${LTN}/galleriesindex/galleries.${version}.data`, offset, offset + length - 1)).bytes);
    // The first number is how many follow.
    return ids.slice(1, 1 + ids[0]!);
  };
  // The galleries of any of several lists. (Two side by side have no order between them: the highest number is the newest.)
  const anyOf = async (lists: Promise<number[]>[]): Promise<number[]> => {
    const all = await Promise.all(lists);
    return all.length === 1 ? all[0]! : [...new Set(all.flat())].sort((a, b) => b - a);
  };
  // The galleries one term finds: a namespaced term by its list in each language, a word by the index.
  const byTerm = (term: string, languages: string[], order: Order = ADDED): Promise<number[]> =>
    anyOf(term.split('|').flatMap((one) => (one.includes(':') ? languages.map((language) => whole(termList(one, language, order))) : [byWord(one)])));
  // Every gallery in the languages, in an order. (One of several languages in another order than the newest first is read of
  // the order's whole list.)
  const inOrder = async (languages: string[], order: Order): Promise<number[]> => {
    const theirs = (by: Order) => anyOf(languages.map((language) => whole(nozomi(null, 'index', language, by))));
    if (order === ADDED || languages.length === 1) return theirs(order);
    const has = new Set(await theirs(ADDED));
    return (await whole(nozomi(null, 'index', 'all', order))).filter((id) => has.has(id));
  };

  const source: Calls = {
    // (A list in one language and of one kind is a file of the site's. Several are put together, as a search is.)
    list: async (kind, next, how) => {
      if (!ORDERS[kind]) return fail('changed', `there is no list "${kind}"`);
      return source.search!('', next, { ...how, sort: kind });
    },

    // The site's own search, as its pages run it: each term's galleries (a word by the word index, a namespaced
    // term or a chosen tag by its list), the first in the order chosen and every other narrowing it, terms with
    // `-` taken away.
    search: async (query, next, how) => {
      const spoken = languagesOf(how), languages = spoken.length ? spoken : ['all'], types = typesOf(how);
      const order = ORDERS[how?.sort ?? ''] ?? ADDED, oldest = how?.sort === 'oldest';
      // ("a or b" is one term, kept as `a|b`: the galleries of either.)
      const terms = query.toLowerCase().trim().replace(/\s+or\s+/g, '|').split(/\s+/).filter(Boolean).map((t) => t.replace(/_/g, ' '));
      for (const t of how?.tags ?? []) {
        const [area, prefix] = AREAS[t.kind] ?? [];
        const name = text(t.name)?.toLowerCase();
        if (area && name) terms.push(`${area === 'tag' && prefix ? prefix : `${area}:`}${name}`);
      }
      for (const p of how?.people ?? []) { const name = text(p.name)?.toLowerCase(); if (p.role === 'art' && name) terms.push(`artist:${name}`); }
      if (types.length) terms.push(types.map((type) => `type:${type}`).join('|'));
      // Tags left out: a namespace where one is given, else a tag of any.
      for (const t of listIn(how, 'exclude').map((one) => one.toLowerCase().trim().replace(/^-+/, '').replace(/_/g, ' ')).filter(Boolean)) {
        terms.push(`-${t.includes(':') ? t : `tag:${t}|female:${t}|male:${t}`}`);
      }
      // Namespaced terms first: the first is the start, and its list comes in the order chosen.
      const listed = (t: string) => t.includes(':') && !either(t);
      const positive = terms.filter((t) => !t.startsWith('-')).sort((a, b) => Number(listed(b)) - Number(listed(a)));
      const negative = terms.filter((t) => t.startsWith('-')).map((t) => t.slice(1)).filter(Boolean);
      // One list and nothing else (a list filtered, a tag's page): a part at a time, as the site's own pages read it.
      if (!negative.length && languages.length === 1 && (!positive.length || (positive.length === 1 && listed(positive[0]!)))) {
        return listPart(positive.length ? termList(positive[0]!, languages[0]!, order) : nozomi(null, 'index', languages[0]!, order), next, oldest);
      }

      // (What a long search carries to its next parts, so they ask for no list again.)
      const carried = isObj(next) ? { at: Number(next.at), ids: asList(next.ids).map(Number) } : null;
      if (carried?.ids.length) return partOf(carried.ids, carried.at, true);
      const key = `search:${JSON.stringify([positive, negative, languages, order, oldest])}`;
      const had = await h.cache.get(key);
      let ids: number[];
      if (Array.isArray(had)) ids = had as number[];
      else {
        // The first term is the start where its galleries come in the order and the languages: a word's have neither, and
        // several lists have no order but the newest first. Else the order's own list is.
        const [first] = positive, lists = first?.split('|').every((one) => one.includes(':'));
        const starts = first && (order === ADDED ? lists || languages[0] === 'all' : listed(first) && languages.length === 1);
        ids = starts ? await byTerm(first, languages, order) : await inOrder(languages, order);
        for (const term of starts ? positive.slice(1) : positive) {
          if (!ids.length) break;
          const has = new Set(await byTerm(term, languages));
          ids = ids.filter((id) => has.has(id));
        }
        for (const term of negative) {
          if (!ids.length) break;
          const has = new Set(await byTerm(term, languages));
          ids = ids.filter((id) => !has.has(id));
        }
      }
      if (oldest && !Array.isArray(had)) ids.reverse();
      // Kept (again, so paging through it keeps it among the newest) for its next parts.
      if (ids.length <= MOST_SEARCH_KEPT) await h.cache.set(key, ids, KEPT_SECONDS);
      return partOf(ids, carried?.at ?? (typeof next === 'number' && next > 0 ? next : 0), false);
    },

    item: async (ref) => {
      if (!/^\d+$/.test(ref)) return fail('not-found', 'a gallery\'s ref is its number');
      const kept = keptOf(await gallery(ref));
      if (video(kept)) return fail('not-found', 'an anime is a video, with no pages to read');
      return { ...itemOf(kept), extra: kept as Json };
    },

    pages: async (ref, had) => {
      if (!/^\d+$/.test(ref)) return fail('not-found', 'a gallery\'s ref is its number');
      // What today's galleries keep names every page already; else the gallery's file is asked.
      const kept = isObj(had) && String(had.id) === ref ? objects(had.files) : [];
      const files = kept.length && kept.every((f) => typeof f.hash === 'string') ? kept : objects((await gallery(ref)).files);
      if (!files.length) return fail('not-found', 'the gallery has no pages');
      return files.map((f): Page => {
        if (typeof f.hash !== 'string' || !HASH.test(f.hash)) return fail('changed', 'a page has no hash');
        return compact<Page>({ picture: { hash: f.hash }, width: typeof f.width === 'number' ? f.width : undefined, height: typeof f.height === 'number' ? f.height : undefined });
      });
    },

    page: async (p) => picture(isObj(p) ? p.hash : undefined, pageAddress),

    // A cover, or a page's thumbnail (`small`).
    cover: async (p) => picture(isObj(p) ? p.hash : undefined, thumbAddress(isObj(p) && p.small === true ? 'small' : 'big')),

    thumbs: async (ref, _next, had) => {
      if (!/^\d+$/.test(ref)) return fail('not-found', 'a gallery\'s ref is its number');
      const kept = isObj(had) && String(had.id) === ref ? objects(had.files) : [];
      const files = kept.length && kept.every((f) => typeof f.hash === 'string') ? kept : objects((await gallery(ref)).files);
      return { items: files.flatMap((f, i) => (typeof f.hash === 'string' && HASH.test(f.hash) ? [{ page: i + 1, picture: { hash: f.hash, small: true } }] : [])), next: null };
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
      if (!url || !/^(?:www\.)?hitomi\.la$/i.test(url.hostname)) return null;
      let path = url.pathname;
      try { path = decodeURIComponent(path); } catch { /* left as written */ }
      const m = /^\/(?:reader|galleries)\/(\d+)\.html$/.exec(path) ?? /^\/(?:doujinshi|manga|cg|gamecg|imageset)\/[^/]*-(\d+)\.html$/.exec(path);
      return m ? { ref: m[1]! } : null;
    },
  };
  return source;
});
