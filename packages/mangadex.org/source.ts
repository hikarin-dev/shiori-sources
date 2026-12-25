// mangadex.org: MangaDex's titles, their chapters in the person's chosen languages and the chapters' pages, through
// the site's public JSON API; pages come from the MangaDex@Home node the API names for each chapter.
import {
  chapterNumber, compact, defineSource, fail, languageCode, lines, mergePeople, people, plain, seconds, status, tag, text,
  type Chapter, type Derived, type How, type Item, type Json, type Part, type PictureAnswer, type Read,
} from '../../lib/index.ts';

const API = 'https://api.mangadex.org';
const UPLOADS = 'https://uploads.mangadex.org';
const REPORT = 'https://api.mangadex.network/report';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const RATINGS = ['safe', 'suggestive', 'erotica', 'pornographic'];
// The "no group" placeholder left over from the site's previous version: it names nobody.
const NO_GROUP = '00e03853-1b96-4f41-9542-c71b8692033b';
const LIST_SIZE = 32;      // titles a list's part, as the site's own page asks
const IDS = 100;           // titles one request may name
const FEED_SIZE = 500;     // chapters a feed request, the most the feed gives
const MOST = 10000;        // the API refuses an offset and a limit past this together
const AT_HOME_SECONDS = 300;   // a node's base address is reused this long, as the reference does
const ORDERS: Record<string, [string, string]> = {
  relevance: ['order[relevance]', 'desc'],
  latest: ['order[latestUploadedChapter]', 'desc'], 'latest-last': ['order[latestUploadedChapter]', 'asc'],
  popular: ['order[followedCount]', 'desc'], 'popular-last': ['order[followedCount]', 'asc'],
  rated: ['order[rating]', 'desc'], 'rated-last': ['order[rating]', 'asc'],
  new: ['order[createdAt]', 'desc'], 'new-last': ['order[createdAt]', 'asc'],
  title: ['order[title]', 'asc'], 'title-desc': ['order[title]', 'desc'],
  year: ['order[year]', 'desc'], 'year-last': ['order[year]', 'asc'],
};
const LISTS: Record<string, [string, string]> = {
  latest: ['order[latestUploadedChapter]', 'desc'],
  popular: ['order[followedCount]', 'desc'],
  rated: ['order[rating]', 'desc'],
  new: ['order[createdAt]', 'desc'],
  'popular-new': ['order[followedCount]', 'desc'],
};
// The lists the site's staff keep, on an account of the site's own, by the name each has there. A season's list stays
// when the next one is made: the newest is the one the site shows.
const STAFF = 'd2ae45e0-b5e2-4e7f-a688-17925c2d7d6b';
const PICKED: Record<string, RegExp> = { recommended: /^recommended$/i, 'self-published': /^self-published$/i, seasonal: /^seasonal: (winter|spring|summer|fall) (\d{4})$/i };
const SEASONS = ['winter', 'spring', 'summer', 'fall'];
// What the filters of tags are called, each with its leave-out.
const TAG_FILTERS = ['genre', 'theme', 'format', 'warning'];
// A title's links, by the API's key for each: the site's name and its page of a title there, where the API gives an id
// alone (an address is taken as it is).
const LINKS: Record<string, [site: string, page?: string]> = {
  al: ['AniList', 'https://anilist.co/manga/'], ap: ['Anime-Planet', 'https://www.anime-planet.com/manga/'], bw: ['BookWalker', 'https://bookwalker.jp/'],
  mu: ['MangaUpdates', 'https://www.mangaupdates.com/series/'], nu: ['Novel Updates', 'https://www.novelupdates.com/series/'], kt: ['Kitsu', 'https://kitsu.app/manga/'],
  mal: ['MyAnimeList', 'https://myanimelist.net/manga/'], amz: ['Amazon'], ebj: ['eBookJapan'], cdj: ['CDJapan'], raw: ['Original'], engtl: ['Official English'],
};
// The site's codes that aren't a language's code as the model writes it (the API's enumerations).
const CODES: Record<string, string> = {
  zh: 'zh-Hans', 'zh-hk': 'zh-Hant', 'zh-ro': 'zh-Latn', 'ja-ro': 'ja-Latn', 'ko-ro': 'ko-Latn', 'pt-br': 'pt-BR',
  'es-la': 'es-419', tl: 'fil',
};
const SITE_CODES: Record<string, string> = Object.fromEntries(Object.entries(CODES).map(([site, code]) => [code.toLowerCase(), site]));
const KINDS: Record<string, Tagged> = { genre: 'genre', theme: 'theme', format: 'format', content: 'tag' };
type Tagged = 'genre' | 'theme' | 'format' | 'tag';

type Obj = Record<string, unknown>;
type Params = [string, string | number][];
interface Person { id?: string; name: string }
/** What an item keeps of a title, in the shape today's galleries keep it (`sourceMetadata.manga`), with more. */
interface Manga {
  id: string;
  title?: Obj;
  altTitles?: Obj[];
  description?: Obj;
  originalLanguage?: string;
  contentRating?: string;
  demographic?: string;
  status?: string;
  year?: number;
  tags?: { id?: string; name: string; group?: string }[];
  authors?: Person[];
  artists?: Person[];
  cover?: string;
  related?: { id: string; related: string; title?: Obj }[];
  languages?: string[];
  links?: Obj;
}
interface AtHome { base: string; hash: string; data: string[]; saver: string[] }

const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const asList = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const str = (v: unknown): string | undefined => (typeof v === 'string' && v ? v : undefined);
const lang = (code: unknown): string | undefined => {
  if (typeof code !== 'string') return undefined;
  const c = code.toLowerCase();
  return Object.hasOwn(CODES, c) ? CODES[c] : languageCode(c);
};
const numberOf = (v: unknown): number | undefined => {
  const n = typeof v === 'string' && v.trim() ? Number(v) : typeof v === 'number' ? v : NaN;
  return Number.isFinite(n) ? n : undefined;
};
// Text the site writes may hold entities, and a "<" that is no tag ("<Twilight>"): entities are read, nothing dropped.
const words = (v: unknown): string | undefined => (typeof v === 'string' ? text(plain(v.replace(/</g, '&lt;'))) : undefined);
// Descriptions are Markdown: links, emphasis, headings, quotes and rules are read into plain text.
const markdown = (v: unknown): string | undefined => {
  if (typeof v !== 'string') return undefined;
  const bare = v.replace(/\r\n?/g, '\n')
    // A link is its text, an autolink its address.
    .replace(/!?\[([^\]]*)\]\((?:[^()\s]|\([^()]*\))*\)/g, '$1')
    .replace(/<(https?:\/\/[^>\s]+)>/g, '$1')
    .replace(/^\s{0,3}(?:[-*_]\s*){3,}$/gm, '')
    .replace(/^\s{0,3}#{1,6}\s+/gm, '')
    .replace(/^\s{0,3}>\s?/gm, '')
    .replace(/(\*\*|__|~~)(.+?)\1/g, '$2')
    .replace(/\\([\\`*_{}[\]()#+\-.!>~|])/g, '$1');
  return lines(plain(bare.replace(/</g, '&lt;')));
};

function address(path: string, params: Params = []): string {
  const q = new URLSearchParams();
  for (const [key, value] of params) q.append(key, String(value));
  const s = q.toString();
  return `${API}${path}${s ? `?${s}` : ''}`;
}

// ── A title ──

/** A title's entity from the API, as an item keeps it. */
function mangaOf(entity: unknown): Manga {
  if (!isObj(entity) || typeof entity.id !== 'string' || !isObj(entity.attributes)) return fail('changed', 'a title isn\'t as expected');
  const a = entity.attributes;
  const rels = asList(entity.relationships).filter(isObj);
  const named = (type: string): Person[] => rels.filter((r) => r.type === type && isObj(r.attributes) && str(r.attributes.name))
    .map((r) => ({ id: String(r.id), name: String((r.attributes as Obj).name) }));
  const tags = asList(a.tags).filter(isObj).flatMap((t) => {
    const at = isObj(t.attributes) ? t.attributes : {};
    const names = isObj(at.name) ? at.name : {};
    const name = str(names.en) ?? Object.values(names).map(str).find(Boolean);
    return name ? [{ id: String(t.id), name, ...(str(at.group) ? { group: String(at.group) } : {}) }] : [];
  });
  return compact<Manga>({
    id: entity.id.toLowerCase(),
    title: isObj(a.title) ? a.title : undefined,
    altTitles: asList(a.altTitles).filter(isObj),
    description: isObj(a.description) && Object.keys(a.description).length ? a.description : undefined,
    originalLanguage: str(a.originalLanguage),
    contentRating: str(a.contentRating),
    demographic: str(a.publicationDemographic),
    status: str(a.status),
    year: typeof a.year === 'number' ? a.year : undefined,
    tags,
    authors: named('author'),
    artists: named('artist'),
    cover: rels.filter((r) => r.type === 'cover_art').map((r) => (isObj(r.attributes) ? str(r.attributes.fileName) : undefined)).find(Boolean),
    related: rels.filter((r) => r.type === 'manga' && str(r.related)).map((r) => compact({ id: String(r.id).toLowerCase(), related: String(r.related), title: isObj(r.attributes) && isObj(r.attributes.title) ? r.attributes.title : undefined })),
    languages: asList(a.availableTranslatedLanguages).filter((l): l is string => typeof l === 'string'),
    links: isObj(a.links) && Object.keys(a.links).length ? a.links : undefined,
  });
}

/** A title's pages on other sites. (MangaUpdates' older ids, whole numbers, are at another address of its own.) */
function linksOf(links: unknown): NonNullable<Item['links']> {
  return Object.entries(isObj(links) ? links : {}).flatMap(([key, value]) => {
    const [site, page] = Object.hasOwn(LINKS, key) ? LINKS[key]! : [], said = str(value);
    if (!site || !said) return [];
    if (/^https?:\/\//.test(said)) return /^https:/.test(said) && URL.canParse(said) ? [{ site, url: said }] : [];
    if (!page || !/^[\w-]+(?:\/[\w-]+)?$/.test(said)) return [];
    return [{ site, id: said, url: key === 'mu' && /^\d+$/.test(said) ? `https://www.mangaupdates.com/series.html?id=${said}` : `${page}${said}` }];
  });
}

/** What a kept title says, with no request: an item's own `extra.manga` and today's galleries' alike. A field it
 *  lacks is left out, its id and its name among them. */
function derivedOf(m: Manga): Derived {
  const title: Record<string, string> = {};
  let bare: string | undefined;
  for (const [code, value] of Object.entries(isObj(m.title) ? m.title : {})) {
    const t = words(value);
    const l = lang(code);
    if (t && l) title[l] ??= t;
    else if (t) bare ??= t;
  }
  const altTitles: { lang?: string; text: string }[] = [];
  for (const one of asList(m.altTitles).filter(isObj)) {
    for (const [code, value] of Object.entries(one)) {
      const t = words(value);
      const l = lang(code);
      if (!t) continue;
      if (l && !(l in title)) title[l] = t;
      else if (!Object.values(title).includes(t) && t !== bare && !altTitles.some((x) => x.text === t && x.lang === l)) altTitles.push(l ? { lang: l, text: t } : { text: t });
    }
  }
  const description: Record<string, string> = {};
  for (const [code, value] of Object.entries(isObj(m.description) ? m.description : {})) {
    const t = markdown(value);
    const l = lang(code);
    if (t && l) description[l] ??= t;
  }
  const tagged = asList(m.tags).filter(isObj).map((t) => tag(KINDS[String(t.group)] ?? 'tag', t.name));
  const tags = [...tagged, tag('demographic', m.demographic)].filter((t) => t !== undefined);
  const names = (list: unknown) => asList(list).filter(isObj).map((p) => p.name);
  const original = lang(m.originalLanguage);
  const has = (name: string) => tags.some((t) => t.name === name);
  const category = has('doujinshi') ? 'doujinshi'
    : m.originalLanguage === 'ja' ? 'manga' : m.originalLanguage === 'ko' ? 'manhwa' : m.originalLanguage === 'zh' || m.originalLanguage === 'zh-hk' ? 'manhua' : undefined;
  return compact<Derived>({
    ref: m.id,
    title: Object.keys(title).length ? title : bare,
    altTitles,
    description: Object.keys(description).length ? description : undefined,
    cover: m.cover && m.id ? `${UPLOADS}/covers/${m.id}/${m.cover}` : undefined,
    people: mergePeople(people(names(m.authors), ['story']), people(names(m.artists), ['art'])),
    tags,
    category,
    rating: m.contentRating && RATINGS.includes(m.contentRating) ? m.contentRating : undefined,
    status: status(m.status),
    years: typeof m.year === 'number' && m.year > 0 ? { start: m.year } : undefined,
    original,
    direction: has('long strip') ? 'vertical' : undefined,
    related: asList(m.related).filter(isObj).map((r) => compact({
      ref: String(r.id), relation: r.related === 'prequel' || r.related === 'sequel' ? r.related : 'other' as const,
      title: words(Object.values(isObj(r.title) ? r.title : {})[0]),
    })),
    links: linksOf(m.links),
    languages: [...new Set(asList(m.languages).map(lang).filter((l) => l !== undefined))],
  });
}

/** A tag by its name as the manifest's filters write it ("Boys' Love": `boys-love`; an id starts with a letter, "4-Koma": `n4-koma`). */
const slug = (name: string): string => name.toLowerCase().replace(/'/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^(?=\d)/, 'n');

/** The item a title read from the API says. */
function itemOf(m: Manga): Item {
  const item = derivedOf(m);
  return item.title ? item as Item : fail('changed', 'a title has no name');
}

const kept = (m: Manga): Json => compact({ kind: 'title', mangaId: m.id, manga: m as unknown as Json });

// ── A chapter ──

function chapterOf(entity: unknown): Chapter {
  if (!isObj(entity) || typeof entity.id !== 'string' || !isObj(entity.attributes)) return fail('changed', 'a chapter isn\'t as expected');
  const a = entity.attributes;
  const pages = typeof a.pages === 'number' ? a.pages : 0;
  // Read on the publisher's site: an external chapter with no pages of its own, or only a page put in its place.
  const external = !!str(a.externalUrl) && (pages === 0 || (pages === 1 && a.updatedAt !== a.readableAt));
  const volume = numberOf(a.volume);
  const own = numberOf(a.chapter);
  const whole = a.chapter == null && volume !== undefined;
  const title = words(a.title) ?? (a.chapter == null && !whole ? 'Oneshot' : undefined);   // (as the site calls one with no number)
  const groups = asList(entity.relationships).filter(isObj)
    .filter((r) => r.type === 'scanlation_group' && r.id !== NO_GROUP && isObj(r.attributes))
    .map((r) => words((r.attributes as Obj).name));
  return compact<Chapter>({
    ref: entity.id.toLowerCase(),
    kind: whole ? 'volume' : undefined,
    number: whole ? volume : own ?? chapterNumber(title).number,
    volume: whole ? undefined : volume,
    title,
    posted: seconds(a.readableAt) ?? seconds(a.publishAt),   // (since when it can be read here, as the site shows it)
    groups: groups.filter((g): g is string => !!g),
    language: lang(a.translatedLanguage),
    pages: !external && pages > 0 ? pages : undefined,
    lock: external ? { kind: 'external' } : undefined,
  });
}

// ── The calls ──

export default defineSource((h) => {
  const json = async (url: string, see?: number[]): Promise<{ status: number; body: Obj }> => {
    const answer = await h.fetch(url, { as: 'json', ...(see ? { see } : {}) });
    if (!isObj(answer.json)) return fail('changed', 'the API\'s answer isn\'t an object');
    return { status: answer.status, body: answer.json };
  };
  const languages = async (): Promise<string[]> => {
    const chosen = await h.setting('languages');
    return Array.isArray(chosen) ? chosen.filter((l): l is string => typeof l === 'string').map((l) => SITE_CODES[l] ?? l) : [];
  };
  const ratings: Params = RATINGS.map((r) => ['contentRating[]', r]);
  const includes: Params = [['includes[]', 'author'], ['includes[]', 'artist'], ['includes[]', 'cover_art']];

  // One part of a list of titles, from an offset. (The most mature rating is left out unless every one is named.)
  const titles = async (asked: Params, next: Json): Promise<Part<Item>> => {
    const offset = typeof next === 'number' ? next : 0;
    const params: Params = asked.some(([name]) => name === 'contentRating[]') ? asked : [...asked, ...ratings];
    const { body } = await json(address('/manga', [['limit', LIST_SIZE], ['offset', offset], ...includes, ...params]));
    if (!Array.isArray(body.data)) return fail('changed', 'a list has no data');
    const after = offset + LIST_SIZE;
    const total = typeof body.total === 'number' ? body.total : 0;
    return {
      items: body.data.map((entity) => itemOf(mangaOf(entity))),
      next: after < total && after + LIST_SIZE <= MOST ? after : null,
    };
  };
  const translated = async (): Promise<Params> => (await languages()).map((l) => ['availableTranslatedLanguage[]', l]);

  // The titles of a list the site's staff keep, at most as many as one request names. Its lists are kept an hour.
  const picked = async (kind: string): Promise<string[]> => {
    const had = await h.cache.get('picked');
    if (isObj(had)) return asList(had[kind]) as string[];
    const { body } = await json(address(`/user/${STAFF}/list`, [['limit', IDS]]));
    const lists = asList(body.data).filter(isObj).map((l) => ({ name: isObj(l.attributes) ? str(l.attributes.name) ?? '' : '', titles: asList(l.relationships).filter(isObj).filter((r) => r.type === 'manga').map((r) => String(r.id)) }));
    const season = (called: RegExp, name: string): number => { const [, when, year] = called.exec(name) ?? []; return when ? Number(year) * 4 + SEASONS.indexOf(when.toLowerCase()) : 0; };
    const found = Object.fromEntries(Object.entries(PICKED).map(([id, called]) => [id, lists.filter((l) => called.test(l.name)).sort((a, b) => season(called, b.name) - season(called, a.name))[0]?.titles.slice(0, IDS) ?? []]));
    await h.cache.set('picked', found, 3600);
    return found[kind]!;
  };

  // Each tag's id by its name, from the site's own list of tags, kept an hour.
  const tagIds = async (): Promise<Record<string, string>> => {
    const had = await h.cache.get('tags-by-slug');
    if (isObj(had)) return had as Record<string, string>;
    const { body } = await json(address('/manga/tag'));
    const ids: Record<string, string> = {};
    for (const t of asList(body.data).filter(isObj)) {
      const name = isObj(t.attributes) && isObj(t.attributes.name) ? str(t.attributes.name.en) : undefined;
      if (name && typeof t.id === 'string') ids[slug(name)] = t.id;
    }
    if (!Object.keys(ids).length) return fail('changed', 'the site lists no tags');
    await h.cache.set('tags-by-slug', ids, 3600);
    return ids;
  };

  // A person's id by their name, kept a day.
  const personId = async (name: string): Promise<string | undefined> => {
    const wanted = name.trim().toLowerCase(), key = `person:${wanted}`, had = await h.cache.get(key);
    if (typeof had === 'string') return had;
    const { body } = await json(address('/author', [['name', name.trim()], ['limit', 100]]));
    const found = asList(body.data).filter(isObj).find((p) => isObj(p.attributes) && str(p.attributes.name)?.toLowerCase() === wanted);
    if (typeof found?.id !== 'string') return undefined;
    await h.cache.set(key, found.id, 86400);
    return found.id;
  };

  const manga = async (id: string): Promise<Manga | null> => {
    const { status: code, body } = await json(address(`/manga/${id}`, [...includes, ['includes[]', 'manga']]), [404]);
    return code === 404 ? null : mangaOf(body.data);
  };
  const seriesOfChapter = async (id: string): Promise<string | null> => {
    const { status: code, body } = await json(address(`/chapter/${id}`), [404]);
    if (code === 404) return null;
    const series = isObj(body.data) ? asList(body.data.relationships).filter(isObj).find((r) => r.type === 'manga') : undefined;
    return typeof series?.id === 'string' ? series.id.toLowerCase() : fail('changed', 'a chapter names no title');
  };
  const titled = (m: Manga | null): Item => (m ? { ...itemOf(m), extra: kept(m) } : fail('not-found', 'no such title'));

  // Where a chapter's pages are: asked of the API, or the answer kept a while.
  const atHome = async (chapter: string, fresh: boolean): Promise<AtHome> => {
    const key = `at-home:${chapter}`;
    const had = fresh ? undefined : await h.cache.get(key);
    if (isObj(had)) return had as unknown as AtHome;
    const { body } = await json(address(`/at-home/server/${chapter}`));
    const ch = isObj(body.chapter) ? body.chapter : {};
    const base = str(body.baseUrl), hash = str(ch.hash), files = (list: unknown) => asList(list).filter((f): f is string => typeof f === 'string');
    const data = files(ch.data), saver = files(ch.dataSaver);
    if (!base || !hash) return fail('changed', 'the API names no server for the chapter');
    if (!data.length) return fail('not-found', 'the chapter has no pages here');
    const value: AtHome = { base: base.replace(/\/+$/, ''), hash, data, saver };
    await h.cache.set(key, value as unknown as Json, AT_HOME_SECONDS);
    return value;
  };
  // One page from a node, reported to the delivery network as it asks of every picture from a node of its own.
  const fetchPage = async (at: AtHome, file: string): Promise<PictureAnswer> => {
    const folder = at.data.includes(file) ? 'data' : at.saver.includes(file) ? 'data-saver' : null;
    if (!folder) return fail('changed', 'the chapter no longer has this page');
    const url = `${at.base}/${folder}/${at.hash}/${file}`;
    const reported = !new URL(url).hostname.endsWith('mangadex.org');
    const started = Date.now();
    try {
      const got = await h.picture(url, { see: [403, 404] });
      if (reported) h.tell(REPORT, { url, success: true, cached: /^HIT/i.test(got.headers['x-cache'] ?? ''), bytes: got.bytes.byteLength, duration: got.took });
      return got;
    } catch (thrown) {
      if (reported) h.tell(REPORT, { url, success: false, cached: false, bytes: 0, duration: Date.now() - started });
      throw thrown;
    }
  };

  return {
    list: async (kind, next) => {
      if (Object.hasOwn(PICKED, kind)) {
        const ids = await picked(kind);
        if (!ids.length) return fail('changed', `the site's staff keep no list "${kind}"`);
        // (A season's page starts with the most followed, the others' with no order chosen.)
        const { body } = await json(address('/manga', [['limit', IDS], ...includes, ...ids.map((id): [string, string] => ['ids[]', id]), ...ratings, ...(kind === 'seasonal' ? [ORDERS.popular!] : [])]));
        return { items: asList(body.data).map((entity) => itemOf(mangaOf(entity))), next: null };
      }
      const order = LISTS[kind];
      if (!order) return fail('changed', `there is no list "${kind}"`);
      // (Its front page's "Popular New Titles": of those added in the last month, counted in whole days.)
      const since: Params = kind === 'popular-new' ? [['createdAtSince', `${new Date(Date.now() - 30 * 86_400_000).toISOString().slice(0, 10)}T00:00:00`]] : [];
      return titles([['hasAvailableChapters', 'true'], ...(await translated()), ...since, order], next);
    },

    search: async (query, next, how?: How) => {
      const params: Params = [];
      const q = text(query);
      if (q) params.push(['title', q]);
      for (const value of asList(how?.filters?.status)) params.push(['status[]', String(value)]);
      for (const value of asList(how?.filters?.rating)) params.push(['contentRating[]', String(value)]);
      for (const value of asList(how?.filters?.demographic)) params.push(['publicationDemographic[]', String(value)]);
      for (const value of asList(how?.filters?.original)) params.push(['originalLanguage[]', SITE_CODES[String(value)] ?? String(value)]);
      const year = /^\s*(\d{4})\s*$/.exec(String(how?.filters?.year ?? ''))?.[1];
      if (year) params.push(['year', year]);
      // (Its search takes people by id: each name's is asked for once.) A name the site doesn't have finds nothing.
      for (const { name, role } of how?.people ?? []) {
        const id = await personId(name);
        if (!id) return { items: [], next: null };
        params.push([role === 'art' ? 'artists[]' : 'authors[]', id]);
      }
      const chosen = (id: string) => asList(how?.filters?.[id]).map(String);
      const wanted = how?.tags ?? [];
      const demographics = wanted.filter((t) => t.kind === 'demographic');
      const tagged = [...TAG_FILTERS.flatMap(chosen), ...wanted.filter((t) => t.kind !== 'demographic').map((t) => slug(t.name))];
      const out = TAG_FILTERS.flatMap((id) => chosen(`not-${id}`));
      for (const t of demographics) params.push(['publicationDemographic[]', t.name.toLowerCase()]);
      if (tagged.length || out.length) {
        const ids = await tagIds();
        // A tag the site doesn't have finds nothing, and there is nothing of it to leave out.
        if (tagged.some((name) => !ids[name])) return { items: [], next: null };
        params.push(...tagged.map((name): [string, string] => ['includedTags[]', ids[name]!]), ...out.flatMap((name): Params => (ids[name] ? [['excludedTags[]', ids[name]]] : [])));
        if (tagged.length && how?.filters?.any === true) params.push(['includedTagsMode', 'OR']);
        if (out.length && how?.filters?.['not-all'] === true) params.push(['excludedTagsMode', 'AND']);
      }
      if (how?.filters?.only === true) params.push(['hasAvailableChapters', 'true']);
      const spoken = chosen('language');
      params.push(...(spoken.length ? spoken.map((l): [string, string] => ['availableTranslatedLanguage[]', SITE_CODES[l] ?? l]) : await translated()));
      const order = how?.sort ? ORDERS[how.sort] : undefined;
      if (order) params.push(order);
      return titles(params, next);
    },

    item: async (ref, had) => {
      const id = ref.toLowerCase();
      if (!UUID.test(id)) return fail('not-found', 'a title\'s id is a UUID');
      const k = isObj(had) ? had : {};
      // A chapter's id, as today's galleries and a chapter's address give it: its title is asked by the chapter.
      if (k.kind === 'chapter') {
        const series = typeof k.mangaId === 'string' && UUID.test(k.mangaId) ? k.mangaId : await seriesOfChapter(id);
        return titled(series ? await manga(series) : null);
      }
      const found = await manga(id);
      if (found) return titled(found);
      const series = await seriesOfChapter(id);
      return titled(series ? await manga(series) : null);
    },

    chapters: async (ref, next) => {
      // A title with no chapter in the person's languages is listed in every one it has.
      const every = isObj(next) && next.every === true;
      const offset = every ? Number(next.offset) : typeof next === 'number' ? next : 0;
      const wanted = every ? [] : await languages();
      const { body } = await json(address(`/manga/${ref.toLowerCase()}/feed`, [
        ['limit', FEED_SIZE], ['offset', offset],
        ...wanted.map((l): [string, string] => ['translatedLanguage[]', l]),
        ['includes[]', 'scanlation_group'],
        ...RATINGS.map((r): [string, string] => ['contentRating[]', r]),
        // Left out, the feed gives chapters with pages and external ones alike (1 would give the empty or external ones alone).
        ['includeFuturePublishAt', 0],
        ['order[volume]', 'asc'], ['order[chapter]', 'asc'],
      ]));
      if (!Array.isArray(body.data)) return fail('changed', 'a chapter list has no data');
      // (One with no pages, and read nowhere else, isn't up yet: nothing opens it.)
      const all = body.data.filter((c) => !isObj(c) || !isObj(c.attributes) || c.attributes.pages !== 0 || str(c.attributes.externalUrl)).map(chapterOf);
      const after = offset + FEED_SIZE;
      const total = typeof body.total === 'number' ? body.total : 0;
      if (!total && !offset && wanted.length) return { items: [], next: { every: true, offset: 0 } };
      return {
        // Releases of whole volumes after the chapters.
        items: [...all.filter((c) => c.kind !== 'volume'), ...all.filter((c) => c.kind === 'volume')],
        next: after < total && after + FEED_SIZE <= MOST ? (every ? { every, offset: after } : after) : null,
      };
    },

    pages: async (ref) => {
      const chapter = ref.toLowerCase();
      if (!UUID.test(chapter)) return fail('not-found', 'a chapter\'s id is a UUID');
      const at = await atHome(chapter, true);
      // (A chapter with no lighter copies is had as uploaded.)
      const files = await h.setting('quality') === 'data-saver' && at.saver.length === at.data.length ? at.saver : at.data;
      return files.map((file) => ({ picture: { chapter, file } }));
    },

    page: async (picture) => {
      const p = isObj(picture) ? picture : {};
      const chapter = str(p.chapter), file = str(p.file);
      if (!chapter || !file) return fail('changed', 'a page is { chapter, file }');
      try {
        return await fetchPage(await atHome(chapter, false), file);
      } catch (thrown) {
        // A node's address goes stale or the node fails: a new address once, and one more try.
        const status = (thrown as { status?: number }).status;
        if (status !== 403 && status !== 404 && (thrown as { code?: string }).code !== 'unavailable') throw thrown;
        await h.cache.drop(`at-home:${chapter}`);
        return fetchPage(await atHome(chapter, true), file);
      }
    },

    // What a kept title holds; nothing, where it keeps no title this source can read.
    derive: (had) => {
      const m = isObj(had) && isObj(had.manga) ? had.manga : null;
      if (!m) return null;
      const { id, ...rest } = m;
      const manga = (str(id) ? { ...m, id: String(id).toLowerCase() } : rest) as unknown as Manga;
      const derived = derivedOf(manga);
      return Object.keys(derived).length ? { ...derived, extra: kept(manga) } : null;
    },

    reads: (link): Read | null => {
      const url = URL.parse(link);
      if (!url || !/^(?:www\.)?mangadex\.org$/i.test(url.hostname)) return null;
      const [kind, id] = url.pathname.split('/').filter(Boolean).map((part) => part.toLowerCase());
      if (!id || !UUID.test(id)) return null;
      if (kind === 'title' || kind === 'manga') return { ref: id };
      // A chapter's address names no title: the chapter's id opens its title, and the kept kind says it's a chapter's.
      if (kind === 'chapter') return { ref: id, chapter: id, kept: { kind: 'chapter', chapterId: id } };
      return null;
    },
  };
});
