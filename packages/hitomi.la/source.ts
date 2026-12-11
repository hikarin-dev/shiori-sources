// hitomi.la: Hitomi's galleries, read from the public files its own pages read: the lists (`.nozomi` files of gallery
// numbers), each gallery's file (`galleries/{id}.js`, read as data), the word index for search, and the small file of
// current values (`gg.js`, read as text) that says which server holds a picture.
import {
  category, compact, defineSource, fail, languageCode, people, seconds, tag, text,
  type How, type Item, type Json, type Page, type Part, type PictureAnswer, type Read, type Tag,
} from '../../lib/index.ts';

const LTN = 'https://ltn.gold-usergeneratedcontent.net';
const CDN = 'gold-usergeneratedcontent.net';
const PART = 25;                 // cards a part, as the site's own list pages show
const RULES_SECONDS = 60;        // gg.js is asked again after a minute, as the references do
const SEARCH_SECONDS = 300;      // a search's gallery numbers, kept for its next parts
const MOST_SEARCH_KEPT = 8000;   // …where they're few enough to keep
const NODE_BYTES = 464;          // one node of the word index, as the references read it
const MOST_KEPT = 120_000;       // `extra` stays within its 128 KB
const KINDS = ['doujinshi', 'manga', 'artist cg', 'game cg', 'image set', 'anime'];
const PERIODS = ['today', 'week', 'month', 'year'];
const HASH = /^[0-9a-f]{64}$/;
// A tag's kind as the site's namespace for its list (`{area}/{tag}-{language}.nozomi`).
const AREAS: Partial<Record<Tag['kind'], [area: string, prefix: string]>> = {
  'tag': ['tag', ''], 'tag:female': ['tag', 'female:'], 'tag:male': ['tag', 'male:'],
  'parody': ['series', ''], 'character': ['character', ''], 'group': ['group', ''],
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
 *  `derive` reads both. Reading something kept gives it back unchanged. Files lose their names and hashes, then
 *  themselves, where the whole would pass `extra`'s size. */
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
  kept.files = files.map((f) => compact<File>({ width: f.width, height: f.height }));
  if (JSON.stringify(kept).length <= MOST_KEPT) return kept;
  delete kept.files;
  kept.pages = files.length;
  return kept;
}

const named = (list: unknown, key: string): unknown[] => objects(list).map((one) => one[key]);

/** The item a kept gallery says, with no request. */
function itemOf(k: Obj): Item {
  const title = text(k.title) ?? text(k.japanese_title);
  if (!title) return fail('changed', 'a gallery has no title');
  const ja = text(k.japanese_title);
  const files = objects(k.files) as File[];
  const id = String(k.id);
  const sex = (t: Obj): Tag['kind'] => (t.female === '1' || t.female === 1 ? 'tag:female' : t.male === '1' || t.male === 1 ? 'tag:male' : 'tag');
  const tags = [
    ...objects(k.tags).map((t) => tag(sex(t), t.tag)),
    ...named(k.parodies, 'parody').map((n) => tag('parody', n)),
    ...named(k.characters, 'character').map((n) => tag('character', n)),
    ...named(k.groups, 'group').map((n) => tag('group', n)),
  ].filter((t) => t !== undefined);
  const year = typeof k.datepublished === 'string' ? /^(\d{4})/.exec(k.datepublished)?.[1] : undefined;
  const count = files.length || (typeof k.pages === 'number' ? k.pages : 0);
  const others = objects(k.languages).map((l) => String(l.galleryid)).filter((other) => /^\d+$/.test(other) && other !== id);
  const nh = typeof k.nhentaigalleryid === 'number' || typeof k.nhentaigalleryid === 'string' ? String(k.nhentaigalleryid) : undefined;
  return compact<Item>({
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
      ...others.map((r) => ({ ref: r, relation: 'translation' as const })),
    ],
    links: nh && /^\d+$/.test(nh) ? [{ site: 'nhentai', id: nh, url: `https://nhentai.net/g/${nh}/` }] : undefined,
    pageHints: files.length && files.every((f) => f.width && f.height) ? files.map((f) => ({ width: f.width!, height: f.height! })) : undefined,
    thumbs: files.length && files.every((f) => f.hash) ? true : undefined,
  });
}

/** A card: the item as a list shows it, without what only a reader needs. */
function cardOf(g: Obj): Item {
  const { pageHints: _hints, thumbs: _thumbs, ...card } = itemOf(keptOf(g));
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

// A tag as its list's address writes it: spaces and the rest escaped, the namespace's colon kept.
const escaped = (s: string) => encodeURIComponent(s).replace(/%3A/gi, ':');
const nozomi = (area: string | null, name: string, language: string) => `${LTN}/${area ? `${area}/` : ''}${escaped(name)}-${language}.nozomi`;

/** The picture's id, from its hash: its last three characters, the last first (gg.js's `s`). */
const imageId = (hash: string) => parseInt(hash.slice(-1) + hash.slice(-3, -1), 16);
const serverOf = (rules: Rules, id: number) => rules.on.find(([, ids]) => ids.includes(id))?.[0] ?? rules.d;
const pageAddress = (rules: Rules, hash: string) => `https://w${1 + serverOf(rules, imageId(hash))}.${CDN}/${rules.b}${imageId(hash)}/${hash}.webp`;
const thumbAddress = (rules: Rules, hash: string) =>
  `https://${String.fromCharCode(97 + serverOf(rules, imageId(hash)))}tn.${CDN}/webpbigtn/${hash.slice(-1)}/${hash.slice(-3, -1)}/${hash}.webp`;

/** gg.js read as text: its default server, each `case` list with the server it names, and `b`. */
function rulesOf(js: string | undefined): Rules {
  const d = /var o = (\d+)/.exec(js ?? '')?.[1];
  const b = /\bb: '([^']*)'/.exec(js ?? '')?.[1];
  if (!js || d === undefined || b === undefined) return fail('changed', 'gg.js isn\'t as expected');
  const on: [number, number[]][] = [];
  let pending: number[] = [];
  for (const m of js.matchAll(/case (\d+):|o = (\d+); break;/g)) {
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

// ── The calls ──

export default defineSource((h) => {
  const bytes = (url: string, from: number, to: number, see?: number[]) =>
    h.fetch(url, { as: 'bytes', headers: { range: `bytes=${from}-${to}` }, ...(see ? { see } : {}) });

  const gallery = async (id: string): Promise<Obj> => galleryOf((await h.fetch(`${LTN}/galleries/${id}.js`)).text);
  const cards = async (ids: number[]): Promise<Item[]> => {
    const got = await Promise.all(ids.map((id) => gallery(String(id)).then(cardOf, (thrown: { code?: string }) => {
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

  // One part of a `.nozomi` list, from a number of galleries in.
  const listPart = async (url: string, next: Json): Promise<Part<Item>> => {
    const offset = typeof next === 'number' && next > 0 ? next : 0;
    const got = await bytes(url, offset * 4, (offset + PART) * 4 - 1, [416]);
    if (got.status === 416) return { items: [], next: null };
    const all = idsOf(got.bytes);
    // A server that ignores the range sends the whole list.
    const ids = got.status === 200 ? all.slice(offset, offset + PART) : all;
    const total = got.status === 200 ? all.length : typeof got.total === 'number' ? got.total / 4 : undefined;
    const after = offset + ids.length;
    return { items: await cards(ids), next: (total !== undefined ? after < total : ids.length === PART) ? after : null };
  };

  const languageOf = (how?: How): string => {
    const chosen = how?.filters?.language;
    return typeof chosen === 'string' && /^[a-z]+$/.test(chosen) ? chosen : 'all';
  };

  // The galleries a word's titles hold, by the site's word index.
  const byWord = async (word: string): Promise<number[]> => {
    const version = text((await h.fetch(`${LTN}/galleriesindex/version`)).text);
    if (!version || !/^\d+$/.test(version)) return fail('changed', 'the word index has no version');
    const key = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(word))).slice(0, 4);
    const index = `${LTN}/galleriesindex/galleries.${version}.index`;
    let node = nodeOf((await bytes(index, 0, NODE_BYTES - 1)).bytes);
    for (;;) {
      let at = node.keys.findIndex((k) => compare(key, k) <= 0);
      if (at < 0) at = node.keys.length;
      if (at < node.keys.length && compare(key, node.keys[at]!) === 0) break;
      const sub = node.subs[at];
      if (!sub) return [];
      node = nodeOf((await bytes(index, sub, sub + NODE_BYTES - 1)).bytes);
    }
    const at = node.keys.findIndex((k) => compare(key, k) === 0);
    const [offset, length] = node.datas[at] ?? fail('changed', 'the word index names no data for a word it has');
    if (length < 4 || length > 100_000_000) return fail('changed', 'the word index names data of no sense');
    const ids = idsOf((await bytes(`${LTN}/galleriesindex/galleries.${version}.data`, offset, offset + length - 1)).bytes);
    // The first number is how many follow.
    return ids.slice(1, 1 + ids[0]!);
  };

  // The galleries one term finds: a namespaced term ("female:glasses", "artist:x") by its list, a word by the index.
  const byTerm = async (term: string, language: string): Promise<number[]> => {
    const colon = term.indexOf(':');
    if (colon < 0) return byWord(term);
    const ns = term.slice(0, colon), name = term.slice(colon + 1);
    const url = ns === 'female' || ns === 'male' ? nozomi('tag', term, language)
      : ns === 'language' ? nozomi(null, 'index', name)
        : nozomi(ns, name, language);
    try {
      return idsOf((await h.fetch(url, { as: 'bytes' })).bytes);
    } catch (thrown) {
      // A tag the site hasn't finds nothing.
      if ((thrown as { code?: string }).code === 'not-found') return [];
      throw thrown;
    }
  };

  return {
    list: async (kind, next, how) => {
      const language = languageOf(how);
      if (kind === 'latest') return listPart(nozomi(null, 'index', language), next);
      if (kind === 'popular') {
        const period = typeof how?.filters?.period === 'string' && PERIODS.includes(how.filters.period) ? how.filters.period : PERIODS[0]!;
        return listPart(nozomi('popular', period, language), next);
      }
      return fail('changed', `there is no list "${kind}"`);
    },

    search: async (query, next, how) => {
      const language = languageOf(how);
      const terms = query.toLowerCase().trim().split(/\s+/).filter(Boolean).map((t) => t.replace(/_/g, ' '));
      for (const t of how?.tags ?? []) {
        const [area, prefix] = AREAS[t.kind] ?? [];
        const name = text(t.name)?.toLowerCase();
        if (area && name) terms.push(`${area === 'tag' && prefix ? prefix : `${area}:`}${name}`);
      }
      const positive = terms.filter((t) => !t.startsWith('-'));
      const negative = terms.filter((t) => t.startsWith('-')).map((t) => t.slice(1)).filter(Boolean);
      if (!positive.length) return listPart(nozomi(null, 'index', language), next);
      // A search of words alone keeps to the language by the language's own list, as the references do.
      if (language !== 'all' && !positive.some((t) => t.includes(':'))) positive.push(`language:${language}`);

      const key = `search:${JSON.stringify([positive, negative, language])}`;
      const had = await h.cache.get(key);
      let ids: number[];
      if (Array.isArray(had)) ids = had as number[];
      else {
        let found: Set<number> | undefined;
        for (const term of positive) {
          const got = await byTerm(term, language);
          found = found ? new Set(got.filter((id) => found!.has(id))) : new Set(got);
          if (!found.size) break;
        }
        for (const term of found?.size ? negative : []) for (const id of await byTerm(term, language)) found!.delete(id);
        // Newest first, as the site's own lists are.
        ids = [...found ?? []].sort((a, b) => b - a);
        if (ids.length <= MOST_SEARCH_KEPT) await h.cache.set(key, ids, SEARCH_SECONDS);
      }
      const offset = typeof next === 'number' && next > 0 ? next : 0;
      const after = Math.min(offset + PART, ids.length);
      return { items: await cards(ids.slice(offset, after)), next: after < ids.length ? after : null };
    },

    item: async (ref) => {
      if (!/^\d+$/.test(ref)) return fail('not-found', 'a gallery\'s ref is its number');
      const kept = keptOf(await gallery(ref));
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

    cover: async (p) => picture(isObj(p) ? p.hash : undefined, thumbAddress),

    thumbs: async (ref, _next, had) => {
      if (!/^\d+$/.test(ref)) return fail('not-found', 'a gallery\'s ref is its number');
      const kept = isObj(had) && String(had.id) === ref ? objects(had.files) : [];
      const files = kept.length && kept.every((f) => typeof f.hash === 'string') ? kept : objects((await gallery(ref)).files);
      return { items: files.flatMap((f, i) => (typeof f.hash === 'string' && HASH.test(f.hash) ? [{ page: i + 1, picture: { hash: f.hash } }] : [])), next: null };
    },

    derive: (had) => {
      if (!isObj(had) || !/^\d+$/.test(String(had.id))) return fail('changed', 'nothing kept to read a gallery from');
      const kept = keptOf(had);
      return { ...itemOf(kept), extra: kept as Json };
    },

    reads: (address): Read | null => {
      const url = URL.parse(address);
      if (!url || !/^(?:www\.)?hitomi\.la$/i.test(url.hostname)) return null;
      let path = url.pathname;
      try { path = decodeURIComponent(path); } catch { /* left as written */ }
      const m = /^\/(?:reader|galleries)\/(\d+)\.html$/.exec(path) ?? /^\/(?:doujinshi|manga|cg|gamecg|imageset|anime)\/[^/]*-(\d+)\.html$/.exec(path);
      return m ? { ref: m[1]! } : null;
    },
  };
});
