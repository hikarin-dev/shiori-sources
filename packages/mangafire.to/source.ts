// mangafire.to: MangaFire's titles, their chapters and volumes in the person's chosen languages, and their pages,
// through the site's current API (`/api/v2`), asked by the site's own client in a hidden page of the site (page.ts):
// the client signs each request and decodes each answer itself, so nothing of either is carried here.
import {
  CATEGORIES, category, compact, defineSource, fail, leftOut, listIn, mergePeople, people, plain, rangeIn, seconds, tag, tagsIn,
  text, type Chapter, type Derived, type How, type Item, type Json, type Moved, type Part, type Read, type Status,
  type TagKind,
} from '../../lib/index.ts';

const HOME = 'https://mangafire.to';
const LIST_SIZE = 30;       // titles a list's part, as the site's own pages ask
const ROSTER_SIZE = 200;    // chapters a request, as the site's own client asks
// Galleries kept under the oldest form of ref: a chapter's id alone, a volume's as this plus its id.
const OLD_VOLUME_BASE = 900000000000;
const RATINGS = ['safe', 'suggestive', 'erotica', 'pornographic'];
const STATUSES: Record<string, Status> = { releasing: 'ongoing', finished: 'completed', on_hiatus: 'hiatus', discontinued: 'cancelled' };
// Who released a chapter: the site tells its publisher's release from a fan's.
const RELEASES: Record<string, string> = { official: 'Official', unofficial: 'Unofficial' };
// The site's codes that aren't the model's.
const CODES: Record<string, string> = { 'es-la': 'es-419', 'pt-br': 'pt-BR' };
const siteCode = (code: string): string => (code === 'es-419' ? 'es-la' : code.toLowerCase());
// Links to other sites, by the site's own key.
const LINKS: Record<string, string> = { mal: 'MyAnimeList', al: 'AniList', mu: 'MangaUpdates', md: 'MangaDex', mb: 'MangaBaka' };
// The orders of a list or a search: the site's field and its direction.
const ORDERS: Record<string, [string, 'asc' | 'desc']> = {
  relevance: ['relevance', 'desc'], latest: ['chapter_updated_at', 'desc'], popular: ['views_30d', 'desc'],
  'popular-week': ['views_7d', 'desc'], 'popular-all': ['views_total', 'desc'], trending: ['trending', 'desc'],
  new: ['created_at', 'desc'], oldest: ['created_at', 'asc'], rated: ['score', 'desc'], rank: ['rank', 'asc'], followed: ['follows_total', 'desc'], title: ['title', 'asc'],
  year: ['year', 'desc'],
};
const LISTS = new Set(['latest', 'popular', 'popular-week', 'popular-all', 'trending', 'new', 'rated', 'rank', 'followed']);
// The front page's own rankings, each one part and no order of the search: what it counts, over how many days.
const TOPS: Record<string, [string, number]> = {
  'recent-day': ['popular', 1], 'recent-week': ['popular', 7], 'recent-month': ['popular', 30],
  'recent-quarter': ['popular', 90], 'recent-halfyear': ['popular', 180], 'recent-year': ['popular', 365],
  'followed-day': ['follows', 1], 'followed-week': ['follows', 7], 'followed-month': ['follows', 30],
  'followed-quarter': ['follows', 90], 'followed-halfyear': ['follows', 180], 'followed-year': ['follows', 365],
};
// The filters that choose any of their options, as the site's parameters.
const MANY: Record<string, string> = {
  type: 'types', status: 'statuses', rating: 'content_ratings',
};
// The site's genres (formats among them: its search takes both as genres), themes and demographics, as its own
// Browse page finds them (by id), each by the manifest's id for it: its name in lower case, words joined by '-'.
const GENRES: Record<string, string> = {
  'action': '1', 'adult': '268929', 'adventure': '78', 'boys-love': '4', 'comedy': '5', 'crime': '268921',
  'drama': '6', 'ecchi': '7', 'fantasy': '79', 'girls-love': '9', 'hentai': '268930', 'historical': '268922',
  'horror': '530', 'isekai': '13', 'magical-girls': '268923', 'mature': '268931', 'mecha': '19', 'medical': '268924',
  'mystery': '22', 'philosophical': '268925', 'psychological': '536', 'romance': '26', 'sci-fi': '28',
  'slice-of-life': '538', 'smut': '268932', 'sports': '34', 'superhero': '268926', 'thriller': '38',
  'tragedy': '268927', 'wuxia': '268928',
};
const FORMATS: Record<string, string> = {
  'four-koma': '268970', 'adaptation': '268973', 'anthology': '268971', 'award-winning': '268972',
  'doujinshi': '268974', 'full-color': '268978', 'long-strip': '268976', 'oneshot': '268975', 'web-comic': '268977',
};
const THEMES: Record<string, string> = {
  'aliens': '268933', 'animals': '268934', 'cooking': '268935', 'crossdressing': '268936', 'delinquents': '268937',
  'demons': '268938', 'genderswap': '268939', 'ghosts': '268940', 'gyaru': '268941', 'harem': '268942',
  'incest': '268943', 'loli': '268944', 'mafia': '268945', 'magic': '268946', 'martial-arts': '268947',
  'military': '268948', 'monster-girls': '268949', 'monsters': '268950', 'music': '268951', 'ninja': '268952',
  'office-workers': '268953', 'police': '268954', 'post-apocalyptic': '268955', 'reincarnation': '268956',
  'reverse-harem': '268957', 'samurai': '268958', 'school-life': '268959', 'shota': '268960',
  'supernatural': '268961', 'survival': '268962', 'time-travel': '268963', 'traditional-games': '268964',
  'vampires': '268965', 'video-games': '268966', 'villainess': '268967', 'virtual-reality': '268968',
  'zombies': '268969',
};
const DEMOGRAPHICS: Record<string, string> = {
  'josei': '268919', 'kodomo': '340652', 'seinen': '268920', 'shoujo': '268917', 'shounen': '268918',
};
/** A tag's name as the manifest's id for it. */
const optionId = (name: string) => { const s = name.toLowerCase().replace(/[^a-z0-9]+/g, '-'); return s === '4-koma' ? 'four-koma' : s; };
const ALL_GENRES: Record<string, string> = { ...GENRES, ...FORMATS };
const TAGS: Record<string, string> = { ...ALL_GENRES, ...THEMES, ...DEMOGRAPHICS };

type Obj = Record<string, unknown>;
type Params = Record<string, string | number | (string | number)[] | Record<string, string>>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const asList = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const str = (v: unknown): string | undefined => (typeof v === 'string' && v ? v : typeof v === 'number' && Number.isFinite(v) ? String(v) : undefined);
const num = (v: unknown): number | undefined => {
  const n = typeof v === 'string' && v.trim() ? Number(v) : v;
  return typeof n === 'number' && Number.isFinite(n) ? n : undefined;
};
const lang = (code: unknown): string | undefined => {
  if (typeof code !== 'string' || !code) return undefined;
  return CODES[code.toLowerCase()] ?? code.toLowerCase();
};
/** The first of several names a value has gone by (today's answers, and the site's earlier APIs'). */
const either = (o: Obj, ...names: string[]): unknown => names.map((n) => o[n]).find((v) => v !== undefined && v !== null);
/** A list's answer: its entries, and whether the site has more after them. */
function listed(body: unknown): { list: Obj[]; more: boolean } {
  const list = isObj(body) ? either(body, 'data', 'items') : undefined;
  if (!Array.isArray(list)) return fail('changed', 'a list has no entries');
  const meta = isObj(body) && isObj(body.meta) ? body.meta : {};
  const last = num(either(meta, 'last_page', 'lastPage')), page = num(meta.page);
  const more = either(meta, 'has_more', 'hasNext') ?? (last !== undefined && page !== undefined ? page < last : false);
  return { list: list.filter(isObj), more: more === true && list.length > 0 };
}
/** A body's one value (`{ data }`), or the body itself. */
const one = (body: unknown): unknown => (isObj(body) && 'data' in body ? body.data : body);

// ── A title ──

/** The poster at its full size (an item's), or at the size the site's own cards show (`card`). */
function cover(p: unknown, card = false): string | undefined {
  if (!isObj(p)) return undefined;
  return card ? str(p.medium) ?? str(p.large) ?? str(p.small) : str(p.large) ?? str(p.medium) ?? str(p.small);
}
/** The language a kind of work is made in, as the site's settings call them ("Korean comics"). */
const MADE_IN: Record<string, string> = { manga: 'ja', manhwa: 'ko', manhua: 'zh' };
const originalOf = (type: unknown) => (typeof type === 'string' && Object.hasOwn(MADE_IN, type) ? MADE_IN[type] : undefined);
const kindOf = (type: unknown) => category(typeof type === 'string' ? type : undefined, CATEGORIES);
const statusOf = (s: unknown) => (typeof s === 'string' && Object.hasOwn(STATUSES, s) ? STATUSES[s] : undefined);
const names = (list: unknown) => asList(list).filter(isObj).map((e) => text(either(e, 'name', 'title')));
const tagsOf = (list: unknown, kind: TagKind) => asList(list).filter(isObj).map((e) => tag(kind, either(e, 'name', 'title')));
const yearOf = (t: Obj) => { const year = num(t.year); return year ? { start: year } : undefined; };
const ratingOf = (t: Obj) => { const r = str(either(t, 'content_rating', 'contentRating')); return r && RATINGS.includes(r) ? r : undefined; };

/** A card, from what a list gives of a title: its newest chapter's number, whole, standing for its chapter count, which
 *  the site names nowhere (its own cards show that number). Its tags and people are its own page's (`detailsOf`). */
function cardOf(t: unknown): Item {
  if (!isObj(t)) return fail('changed', 'a title isn\'t as expected');
  const ref = str(either(t, 'hid', 'id'));
  const title = text(either(t, 'title', 'name'));
  if (!ref || !title) return fail('changed', 'a title has no id or no name');
  return compact<Item>({
    ref, title, cover: cover(t.poster, true), category: kindOf(t.type), original: originalOf(t.type), rating: ratingOf(t), status: statusOf(t.status),
    years: yearOf(t), updated: seconds(either(t, 'chapter_updated_at', 'chapterUpdatedAt')), counts: compact({ chapters: Math.floor(num(either(t, 'latest_chapter', 'latestChapter')) ?? 0) || undefined }),
    stats: compact({ score: num(t.rated_avg) || undefined, rank: num(t.rank) }),
  });
}

/** What a title says, as the API gives it today or as a gallery kept it (earlier names too), by its id (`hid`). A
 *  field it lacks is left out, its id and its name among them. */
function derivedOf(t: Obj, hid = str(either(t, 'hid', 'id'))): Derived {
  const ref = hid;
  const title = text(either(t, 'title', 'name'));
  const altTitles = [...new Set(asList(either(t, 'alt_titles', 'altTitles')).map(text))]
    .filter((alt): alt is string => !!alt && alt !== title).map((alt) => ({ text: alt }));
  // Links: a list of `{ site, url }` today, by the site's key; an object of them by key in the earlier API's.
  const linked = Array.isArray(t.links) ? t.links.filter(isObj).map((l): [unknown, unknown] => [l.site, l.url])
    : isObj(t.links) ? Object.entries(t.links) : [];
  const links = linked.flatMap(([key, url]) => {
    const site = typeof key === 'string' ? LINKS[key] : undefined, address = typeof url === 'string' && url.startsWith('https://') ? url : undefined;
    const id = key === 'mal' ? str(t.mal_id) : key === 'al' ? str(t.anilist_id) : undefined;
    return site && address ? [compact({ site, id, url: address })] : [];
  });
  // The score out of 10 and its votes: `rating: { average, count }` today, `rating` and `ratingCount` before.
  const rated = isObj(t.rating) ? t.rating : {};
  const score = num(either(rated, 'average')) ?? num(either(t, 'rated_avg', 'rating'));
  const votes = num(either(rated, 'count')) ?? num(t.ratingCount);
  const favourites = num(t.follows), rank = num(t.rank);
  return compact<Derived>({
    ref,
    title,
    altTitles,
    description: plain(str(either(t, 'synopsis_html', 'synopsisHtml', 'synopsis', 'description'))),
    cover: cover(t.poster),
    people: mergePeople(people(names(t.authors), ['story']), people(names(t.artists), ['art'])),
    tags: [...tagsOf(t.genres, 'genre'), ...tagsOf(t.themes, 'theme'), ...tagsOf(t.demographics, 'demographic'),
      ...tagsOf(t.formats, 'format'), ...tagsOf(t.tags, 'tag')].filter((x) => x !== undefined),
    category: kindOf(t.type),
    original: originalOf(t.type),
    rating: ratingOf(t),
    status: statusOf(t.status),
    years: yearOf(t),
    updated: seconds(either(t, 'chapter_updated_at', 'chapterUpdatedAt')),
    direction: names(t.formats).includes('Long Strip') ? 'vertical' as const : undefined,
    links,
    languages: languagesOf(t),
    stats: compact({ score: votes ? score : undefined, votes, favourites, rank }),
  });
}

/** The item a title the API gave says. */
function itemOf(t: Obj): Item {
  const item = derivedOf(t);
  return item.ref && item.title ? item as Item : fail('changed', 'a title has no id or no name');
}

/** What an item keeps: today's galleries' own shape, the title as the API gave it. */
const keptOf = (t: Obj, hid = str(either(t, 'hid', 'id'))): Json => compact({ kind: 'title', titleHid: hid, title: t as Json }) as Json;
const titled = (t: Obj): Item => ({ ...itemOf(t), extra: keptOf(t) });
/** The languages a title has chapters in, as it or a gallery kept them. */
const languagesOf = (t: unknown): string[] => (isObj(t) ? [...new Set(asList(t.languages).map(lang).filter((x) => x !== undefined))] : []);

// ── A chapter ──

const postedOf = (c: Obj) => num(either(c, 'created_at', 'createdAt'));

function chapterOf(hid: string, slug: string | undefined, c: Obj): Chapter {
  const id = str(c.id);
  if (!id) return fail('changed', 'a chapter has no id');
  const number = num(c.number);
  const release = typeof c.type === 'string' ? RELEASES[c.type] : undefined;
  return compact<Chapter>({
    ref: `${hid}~${id}`,
    number,
    volume: num(c.volume),
    title: text(c.name),
    posted: seconds(postedOf(c)),
    groups: release ? [release] : undefined,
    language: lang(c.language),
    extra: compact({ titleHid: hid, chapterId: id, slug, number, language: str(c.language), type: str(c.type) }) as Json,
  });
}

function volumeOf(hid: string, slug: string | undefined, v: Obj): Chapter {
  if (!str(v.id)) return fail('changed', 'a volume has no id');
  const id = `v-${str(v.id)}`;
  return compact<Chapter>({
    ref: `${hid}~${id}`,
    kind: 'volume',
    number: num(v.number),
    title: text(v.name),
    language: lang(v.language),
    thumbnail: str(v.poster_url),
    extra: compact({ titleHid: hid, chapterId: id, slug, number: num(v.number), language: str(v.language), kind: 'volume' }) as Json,
  });
}

// ── Refs and addresses ──

/** A ref's parts: the title's id and, for a chapter's or a volume's, its id (`v-…` for a volume). */
function partsOf(ref: string): { hid: string; id?: string } {
  const [hid, id] = ref.split('~');
  return id ? { hid: hid!, id } : { hid: hid! };
}
const slugIn = (kept: Json | undefined): string | undefined => {
  if (!isObj(kept)) return undefined;
  return str(kept.slug) ?? (isObj(kept.title) ? str(kept.title.slug) : undefined);
};

// A title's page is `/title/{hid}-{slug}` (the slug where what was kept says it), a chapter's `/chapter/{id}` under
// it, a volume's `/volume/{id}`, as the site's own pages write them.
function linkOf(ref: string, kept?: Json): string | null {
  const { hid, id } = partsOf(ref);
  if (!/^[A-Za-z0-9]+$/.test(hid) || (id !== undefined && !/^(?:v-)?[A-Za-z0-9]+$/.test(id))) return null;
  const slug = slugIn(kept);
  const title = `${HOME}/title/${hid}${slug ? `-${slug}` : ''}`;
  if (!id) return title;
  return id.startsWith('v-') ? `${title}/volume/${id.slice(2)}` : `${title}/chapter/${id}`;
}

function readsOf(address: string): Read | null {
  const url = URL.parse(address);
  if (!url || !/^(?:www\.)?mangafire\.to$/i.test(url.hostname)) return null;
  const [first, second, third, fourth] = url.pathname.split('/').filter(Boolean).map(decodeURIComponent);
  // /title/{hid}-{slug}[/chapter/{id} | /volume/{id} | /{number id}-chapter-{n}-{lang}]
  if (first === 'title' && second) {
    const hid = /^([A-Za-z0-9]+)(?:-|$)/.exec(second)?.[1];
    if (!hid) return null;
    if (!third) return { ref: hid };
    // Today's ids are letters and digits (some digits alone), as the site's own pages write them.
    if ((third === 'chapter' || third === 'volume') && fourth) {
      return /^[A-Za-z0-9]+$/.test(fourth) ? { ref: hid, chapter: `${hid}~${third === 'volume' ? 'v-' : ''}${fourth}` } : null;
    }
    // A reader's address of the site's earlier ids (`/{id}-chapter-{n}-{lang}`): nothing names its chapter now, so it
    // opens its series.
    return /^\d+-chapter-/.test(third) ? { ref: hid } : null;
  }
  // The site's addresses before its rebuild: /manga/{slug}.{hid} and /read/{slug}.{hid}/{lang}/chapter-{n}.
  if ((first === 'manga' || first === 'read') && second) {
    const hid = /\.([A-Za-z0-9]+)$/.exec(second)?.[1];
    return hid ? { ref: hid } : null;
  }
  return null;
}

// ── The calls ──

export default defineSource((h) => {
  /** One request of the site's API, made by its own client in its page: the decoded body of a 2xx answer. The site's
   *  check and its throttle are the manifest's signs, which the library reads before the answer comes here. */
  const api = async (path: string, params: Params = {}): Promise<unknown> => {
    const answer = await h.page('site', 'get', { path, params } as Json);
    if (!isObj(answer) || typeof answer.status !== 'number') return fail('changed', 'the site\'s page answered nothing that can be read');
    const { status, data } = answer;
    if (status >= 200 && status < 300 && data !== null && data !== undefined) return data;
    const said = isObj(data) ? String(either(data, 'error', 'message') ?? '') : typeof data === 'string' ? data.slice(0, 200) : '';
    if (status === 404) return fail('not-found', said || 'the site has no such thing');
    return fail('unavailable', `the site's API answered ${status}`);
  };
  const languages = async (): Promise<string[]> => {
    const chosen = await h.setting('languages');
    return Array.isArray(chosen) ? chosen.filter((l): l is string => typeof l === 'string') : [];
  };
  const titles = async (params: Params, next: Json): Promise<Part<Item>> => {
    const page = typeof next === 'number' ? next : 1;
    const { list, more } = listed(await api('/titles', { ...params, page, limit: LIST_SIZE }));
    return { items: list.map(cardOf), next: more ? page + 1 : null };
  };
  const title = async (hid: string): Promise<Obj> => {
    const t = one(await api(`/titles/${hid}`));
    if (!isObj(t)) return fail('not-found', 'no such title');
    return t;
  };
  /** The site's id of a tag or a person by its name, of the kind wanted: from its own lookup, kept a while. */
  const lookup = async (name: string, kind: 'tag' | 'author' | 'artist'): Promise<string | undefined> => {
    const key = `${kind}:${name}`;
    const kept = await h.cache.get(key);
    if (typeof kept === 'string') return kept || undefined;
    const rows = asList(one(await api('/tags', kind === 'tag' ? { type: 'tag', keyword: name } : { keyword: name })));
    const found = rows.filter(isObj).find((r) => r.type === kind && String(r.name ?? '').toLowerCase() === name);
    const id = found ? str(found.id) : undefined;
    await h.cache.set(key, id ?? '', 3600);
    return id;
  };

  /**
   * The site's title list as its own Browse page asks it: the words (`keyword`), the filters, tags, people and language
   * chosen, by the site's ids, and an order (`kind`, a list's own, where none is chosen). A name the site doesn't have
   * finds nothing.
   */
  const browse = async (query: string, how: How | undefined, kind: string | undefined, next: Json): Promise<Part<Item>> => {
    const params: Params = {};
    const words = text(query);
    if (words) params.keyword = words.slice(0, 200);
    const add = (param: string, id: string) => { const was = (params[param] ?? []) as string[]; if (!was.includes(id)) params[param] = [...was, id]; };
    for (const [filter, param] of Object.entries(MANY)) {
      for (const value of listIn(how, filter)) add(param, value);
    }
    // (Its lists of genres, to have and to leave out, take a theme and a demographic by id too, so what is chosen joins as one.)
    const tags = tagsIn(how);
    for (const one of tags.in) if (TAGS[one]) add('genres_in', TAGS[one]);
    for (const one of tags.out) if (TAGS[one]) add('genres_ex', TAGS[one]);
    // (One typed to be left out that the site doesn't have is in none of its titles.)
    for (const { space, name } of leftOut(how)) {
      const id = !space || space !== 'tag' ? TAGS[optionId(name)] : undefined, typed = id ?? await lookup(name.toLowerCase(), 'tag');
      if (typed !== undefined) add('genres_ex', typed);
    }
    const year = rangeIn(how, 'year'), chapters = rangeIn(how, 'chapters');
    if (year.from) params.year_from = year.from;
    if (chapters.from) params.min_chap = chapters.from;
    if (year.to) params.year_to = year.to;
    if (chapters.to) params.max_chap = chapters.to;
    if (how?.filters?.hot === true) params.hot = 1;
    for (const t of how?.tags ?? []) {
      const name = optionId(t.name);
      const id = t.kind === 'genre' || t.kind === 'format' ? ALL_GENRES[name] : t.kind === 'theme' ? THEMES[name]
        : t.kind === 'demographic' ? DEMOGRAPHICS[name] : await lookup(t.name.toLowerCase(), 'tag');
      if (id === undefined) return { items: [], next: null };
      add(t.kind === 'theme' ? 'theme_ids' : t.kind === 'demographic' ? 'demographics' : 'genres_in', id);
    }
    for (const p of how?.people ?? []) {
      const id = await lookup(p.name.toLowerCase(), p.role === 'art' ? 'artist' : 'author');
      if (id === undefined) return { items: [], next: null };
      add(p.role === 'art' ? 'artists' : 'authors', id);
    }
    // As the site's own page asks: every genre and theme chosen, or any of them where the person says so.
    const mode = tags.match === 'any' ? 'or' : 'and';
    if (asList(params.genres_in).length > 1 || asList(params.genres_ex).length) params.genres_mode = mode;
    if (asList(params.theme_ids).length > 1) params.theme_mode = mode;
    // (Relevance ranks words: with none, the site's own order is the latest.)
    const sort = how?.sort && ORDERS[how.sort] ? how.sort : kind ?? (words ? 'relevance' : 'latest');
    const order = ORDERS[sort === 'relevance' && !words ? 'latest' : sort]!;
    params.order = { [order[0]]: order[1] };
    // Titles with chapters in any of the languages asked, else in the person's.
    const asked = [...new Set([...(how?.language ? [how.language] : []), ...listIn(how, 'language')].map(siteCode))];
    const chosen = asked.length ? asked : (await languages()).map(siteCode);
    if (chosen.length) params.languages = chosen;
    return titles(params, next);
  };

  return {
    list: async (kind, next, how?: How) => {
      const top = TOPS[kind];
      if (!top) return LISTS.has(kind) ? browse('', how, kind, next) : fail('changed', `there is no list "${kind}"`);
      // (With no rating asked for, the site leaves two of them out of its rankings alone: every one is.)
      const rated = listIn(how, 'rating'), types = listIn(how, 'type');
      const params = { type: top[0], days: top[1], limit: LIST_SIZE, content_ratings: rated.length ? rated : RATINGS, ...(types.length ? { types } : {}) };
      return { items: listed(await api('/titles/top', params)).list.map(cardOf), next: null };
    },
    search: async (query, next, how?: How) => browse(query, how, undefined, next),

    // A list names no title's tags or people: each card's own title is asked. One that can't be had leaves its card
    // as it was; none of them, the call fails as the first did.
    detailsOf: async (cards) => {
      const got = await Promise.allSettled(cards.map((card) => title(card.ref)));
      const failed = got.find((g) => g.status === 'rejected');
      if (failed && got.every((g) => g.status === 'rejected')) throw failed.reason;
      return cards.map((card, i) => {
        const g = got[i]!;
        if (g.status === 'rejected') return card;
        const { altTitles, people, tags } = derivedOf(g.value);
        return compact<Item>({ ...card, altTitles, people, tags });
      });
    },

    item: async (ref, kept) => {
      // A gallery kept under an older ref, or a chapter's, names its title in what it kept.
      const k = isObj(kept) ? kept : {};
      const hid = str(k.titleHid) ?? partsOf(ref).hid;
      if (!/^[A-Za-z0-9]+$/.test(hid) || (/^\d+$/.test(hid) && !str(k.titleHid))) return fail('not-found', 'not a title\'s id');
      return titled(await title(hid));
    },

    chapters: async (ref, next, kept): Promise<Part<Chapter>> => {
      const { hid } = partsOf(ref);
      const slug = slugIn(kept);
      const at = isObj(next) ? next : {}, page = typeof at.p === 'number' ? at.p : 1;
      // The person's languages that the title has, as what was kept names them, else the title itself; none of them, or
      // none chosen, every language the title has.
      let t: Obj = isObj(kept) && isObj(kept.title) ? kept.title : {};
      if (!languagesOf(t).length) t = await title(hid);
      const had = languagesOf(t).map(siteCode), wanted = (await languages()).map(siteCode).filter((c) => had.includes(c));
      if (!had.length) return { items: [], next: null };
      // Every release of each number, by number (the site lists the last first, unless asked for the first). It takes one
      // language or all of them: of several wanted, those alone are kept.
      const roster = async (of: 'chapters' | 'volumes', p: number) => {
        const { list, more } = listed(await api(`/titles/${hid}/${of}`, { language: wanted.length === 1 ? wanted[0]! : 'all', page: p, limit: ROSTER_SIZE, order: 'asc' }));
        return { items: list.filter((c) => wanted.length < 2 || wanted.includes(String(c.language))).map((c) => (of === 'volumes' ? volumeOf : chapterOf)(hid, slug, c)), more };
      };
      // Volumes the site releases whole come after every chapter: asked unless what was kept says the title has none.
      const volumes = async (p: number): Promise<Part<Chapter>> => {
        if (either(t, 'has_volumes', 'hasVolumes') === false) return { items: [], next: null };
        const { items, more } = await roster('volumes', p);
        return { items, next: more ? { v: true, p: p + 1 } : null };
      };
      if (at.v === true) return volumes(page);
      const { items, more } = await roster('chapters', page);
      if (more) return { items, next: { p: page + 1 } };
      const whole = await volumes(1);
      return { items: [...items, ...whole.items], next: whole.next };
    },

    pages: async (ref) => {
      const { id } = partsOf(ref);
      if (!id || !/^(?:v-)?[A-Za-z0-9]+$/.test(id)) return fail('not-found', 'not a chapter\'s ref');
      const got = one(await api(id.startsWith('v-') ? `/volumes/${id.slice(2)}` : `/chapters/${id}`));
      if (!isObj(got)) return fail('not-found', 'no such chapter');
      const pages = asList(isObj(got.pages) ? either(got.pages, 'data', 'items') : got.pages).filter(isObj).map((p) => {
        const url = str(p.url);
        if (!url?.startsWith('https://')) return fail('changed', 'a page has no address');
        const width = num(p.width), height = num(p.height);
        return width && height ? { picture: url, width, height } : { picture: url };
      });
      if (!pages.length) return fail('not-found', 'the chapter has no pages');
      return pages;
    },

    // What a kept title holds (its id where the title or the record keeps it); nothing, where it keeps no title.
    derive: (kept) => {
      const t = isObj(kept) && isObj(kept.title) ? kept.title : null;
      if (!t) return null;
      const hid = str(either(t, 'hid', 'id')) ?? str((kept as Obj).titleHid);
      const derived = derivedOf(t, hid);
      return Object.keys(derived).length ? { ...derived, extra: keptOf(t, hid) } : null;
    },

    link: linkOf,
    reads: readsOf,

    moved: movedOf,
  };
});

// ── Galleries kept under another form of ref ──
// Galleries kept since the site's current ids are under this source's own refs (`{hid}~{id}`, `{hid}~v-{id}`):
// they stay. Older ones are kept under a bare number, a chapter's id of the site's earlier API (a volume's past
// OLD_VOLUME_BASE), which no answer of today's names and no rule turns into today's id. Their galleries keep
// `{ kind: 'chapter', titleHid, language, chapter }` (NOTES.md, Continuity), so such a gallery is found in its
// series' list in its language: by its number and kind, then the time it was posted (which the site kept), then
// whether it was the official release.
function movedOf(ref: string, kept: Json): Moved | null {
  if (!/^\d{1,12}$/.test(ref) || !isObj(kept) || kept.kind !== 'chapter') return null;
  const hid = str(kept.titleHid);
  const c = isObj(kept.chapter) ? kept.chapter : {};
  const number = num(c.number);
  if (!hid || number === undefined) return null;
  const volume = Number(ref) >= OLD_VOLUME_BASE;
  const language = lang(either(kept, 'language') ?? c.language);
  const posted = volume ? undefined : seconds(num(either(c, 'createdAt', 'created_at')));
  const type = !volume && typeof c.type === 'string' && c.type ? c.type : undefined;
  return {
    series: hid,
    match: compact({ number, kind: volume ? 'volume' as const : undefined, language, posted, extra: type ? { type } : undefined }),
  };
}
