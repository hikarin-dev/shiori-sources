// mangafire.to: MangaFire's titles, their chapters and volumes in the person's chosen languages, and their pages,
// through the JSON API the site's own pages use (`/api/…`), each request signed as the site's client signs it.
import {
  CATEGORIES, category, compact, defineSource, fail, mergePeople, people, plain, seconds, tag, text,
  type Chapter, type How, type Item, type Json, type Moved, type Part, type Read, type Status,
} from '../../lib/index.ts';

const HOME = 'https://mangafire.to';
const LIST_SIZE = 50;       // titles a list's part, as the reference asks
const ROSTER_SIZE = 200;    // chapters a request, as the reference asks
// Galleries kept under the oldest form of ref: a chapter's id alone, a volume's as this plus its id.
const OLD_VOLUME_BASE = 900000000000;
const RATINGS = ['safe', 'suggestive', 'erotica', 'pornographic'];
const STATUSES: Record<string, Status> = { releasing: 'ongoing', finished: 'completed', on_hiatus: 'hiatus', discontinued: 'cancelled' };
// Who released a chapter: the site tells its publisher's release from a fan's.
const RELEASES: Record<string, string> = { official: 'Official', unofficial: 'Unofficial' };
// The site's codes that aren't the model's.
const CODES: Record<string, string> = { 'es-la': 'es-419', 'pt-br': 'pt-BR' };
// Links to other sites, by the site's own key.
const LINKS: Record<string, string> = { mal: 'MyAnimeList', al: 'AniList', mu: 'MangaUpdates', md: 'MangaDex', mb: 'MangaBaka' };
// The orders of a list or a search, as the site's parameter.
const ORDERS: Record<string, string> = {
  relevance: 'order[relevance]', latest: 'order[chapter_updated_at]', popular: 'order[views_30d]', new: 'order[created_at]',
  rated: 'order[score]',
};
// The site's genres and themes by name, as its search finds them (by id). The site's own values, as the reference
// lists them: a name missing here finds nothing.
const GENRES: Record<string, number> = {
  'action': 1, 'adult': 268929, 'adventure': 78, 'avant garde': 3, 'boys love': 4, 'comedy': 5, 'crime': 268921, 'demons': 77,
  'drama': 6, 'ecchi': 7, 'fantasy': 79, 'girls love': 9, 'gourmet': 10, 'harem': 11, 'hentai': 268930, 'historical': 268922,
  'horror': 530, 'isekai': 13, 'iyashikei': 531, 'josei': 15, 'kids': 532, 'magic': 539, 'magical girls': 268923,
  'mahou shoujo': 533, 'martial arts': 534, 'mature': 268931, 'mecha': 19, 'medical': 268924, 'military': 535, 'music': 21,
  'mystery': 22, 'parody': 23, 'philosophical': 268925, 'psychological': 536, 'reverse harem': 25, 'romance': 26,
  'school': 73, 'sci-fi': 28, 'seinen': 537, 'shoujo': 30, 'shounen': 31, 'slice of life': 538, 'smut': 268932, 'space': 33,
  'sports': 34, 'super power': 75, 'superhero': 268926, 'supernatural': 76, 'suspense': 37, 'thriller': 38, 'tragedy': 268927,
  'vampire': 39, 'wuxia': 268928,
};
const THEMES: Record<string, number> = {
  'aliens': 268933, 'animals': 268934, 'cooking': 268935, 'crossdressing': 268936, 'delinquents': 268937, 'demons': 268938,
  'genderswap': 268939, 'ghosts': 268940, 'gyaru': 268941, 'harem': 268942, 'incest': 268943, 'loli': 268944, 'mafia': 268945,
  'magic': 268946, 'martial arts': 268947, 'military': 268948, 'monster girls': 268949, 'monsters': 268950, 'music': 268951,
  'ninja': 268952, 'office workers': 268953, 'police': 268954, 'post-apocalyptic': 268955, 'reincarnation': 268956,
  'reverse harem': 268957, 'samurai': 268958, 'school life': 268959, 'shota': 268960, 'supernatural': 268961,
  'survival': 268962, 'time travel': 268963, 'traditional games': 268964, 'vampires': 268965, 'video games': 268966,
  'villainess': 268967, 'virtual reality': 268968, 'zombies': 268969,
};

type Obj = Record<string, unknown>;
type Params = [string, string | number][];
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const asList = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const str = (v: unknown): string | undefined => (typeof v === 'string' && v ? v : typeof v === 'number' && Number.isFinite(v) ? String(v) : undefined);
const num = (v: unknown): number | undefined => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);
const lang = (code: unknown): string | undefined => {
  if (typeof code !== 'string' || !code) return undefined;
  return CODES[code.toLowerCase()] ?? code.toLowerCase();
};
/** The first of several names a value has gone by (today's answers, and the site's earlier API's). */
const either = (o: Obj, ...names: string[]): unknown => names.map((n) => o[n]).find((v) => v !== undefined && v !== null);

// ── The signature ──
// Every request to `/api/` carries `vrf`: the path after `/api` and its parameters, sorted by name (a list's names
// numbered `[0]`, `[1]`, …), put through three rounds of a byte table chained with a key, then written in URL-safe
// base64. The rounds' tables, keys and first bytes are the site's client's own (NOTES.md says where from).
const ROUNDS: [table: string, key: string, first: number][] = [
  ['yINlmUNho8VYJT+ibTIP+9ESiULpVEtMOoD6U6lRE0R/xwXo/Xp9NrUgC4cw/Lmo33vUyjUE40kUoEWIr/fxfNNcq2s79ShQ5NhNrFnJ4hXPwOu/SuXzIbuTQKGFvfm08E9jvCfqAtoDqvQq3dVWPQFmJjgvkISBeXY3BgANR+yVnjGbcxZ47d6kLNfZPIayTq3/YGySb1KuVZodWp/WGNAO5pfMcpaK53Hhs0allBszaMaxuouOwdxbwgxIw6YunSsXjI05Yi0j9j4eHKfSXR8Ifo/Od+8iamRfCXTyvm7NGRGYdcQ0ywcK/u6RXhrbcCm4t2eCtrDgQVecJGkQ+A==',
    '0Ec58JOY3uBzJK9m3zqIOpdlF7UFiax9DmA=', 0x5a],
  ['IUFltCxD3Oc2cwCgkJffthaOg9cgPUb0LgW6H/VtfcF0kc5F25t+aWj6JH9VOhOaY0rAFdUxlDnl5BLNvwEJvQtP5qcw7vdb/K+chnbwnspSHT8mz5lqwz41TezG0hkO06FTjJZhsyNuFLDpD2ZZxQj/QIRcF90zpmQ7Byu483WsQqUE0C342HL+JXngRB6fRzxRyVTaKu83h7UYTJ0QMt6ixFh6S3F8gqkKwrGTL3jHNBsD45UnifK8+RGtishQV2K3rujLKEkiZxpr2dYcudFW4oFsDKhad3CLBvuyTqsCo4B7mL5IKQ1vXo/MOOvq1I1d8ar9X6Ttu5KF4fZgiA==',
    'AAdjb1iPY8CiDmq9H34tKTBF8a3oDQ==', 0x35],
  ['NQHlu1/wVO5EmkwQymF810qqY2xG1k2obcas4Z9mCsPEIFl9pRIjFxbJ7ybMHbBckT5Ton85E0FOeHezbh/mjlEYpmpnlXOS8dgrqeq2KfxImTh1YK9y0PeMNhzA1OQzSY9brYOJq/l2QnE/hwOeZIhPixVSKIUlDb5vLcH6RWKxkIEMuP0bDwIqQ71AJJaEaMJL7A6YtyIwoRT+L5v4aZzodN/0+3nOGsfblFjgxSfPzVDjNFeNl5P26+kEC/8AHgdrpAbt3hHz3HrRN1Y6e+JHgF7ncFWnoF0y3THL1S71WgWGCa6KtSzTCCG58n68nTyj2T3Sshk7utqCtMi/ZQ==',
    'DELOJgPsVaCcblDtTGMdHzM=', 0xba],
];
const bytesOf = (b64: string) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));

function signature(said: string): string {
  let data = new TextEncoder().encode(said);
  for (const [tableText, keyText, first] of ROUNDS) {
    const table = bytesOf(tableText), key = bytesOf(keyText);
    const out = new Uint8Array(data.length);
    let before = first;
    for (let i = 0; i < data.length; i++) {
      before = table[(data[i]! ^ key[i % key.length]! ^ before) & 0xff]!;
      out[i] = before;
    }
    data = out;
  }
  let binary = '';
  for (const byte of data) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** The address of an API path with its parameters, sorted by name, and its signature last. */
function api(path: string, params: Params = []): string {
  const sorted = params.map(([k, v]): [string, string] => [k, String(v)]).sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  let last = '';
  let n = 0;
  const said = sorted.map(([key, value]) => {
    if (!key.endsWith('[]')) return `${key}=${value}`;
    if (key !== last) n = 0;
    last = key;
    return `${key.replace('[]', `[${n++}]`)}=${value}`;
  });
  const q = new URLSearchParams(sorted);
  q.append('vrf', signature(`${path}${said.length ? `?${said.join('&')}` : ''}`));
  return `${HOME}/api${path}?${q.toString()}`;
}

// ── A title ──

/** The poster at its full size (an item's), or at the size the site's own cards show (`card`: 300px wide). */
function cover(p: unknown, card = false): string | undefined {
  if (!isObj(p)) return undefined;
  return card ? str(p.medium) ?? str(p.large) ?? str(p.small) : str(p.large) ?? str(p.medium) ?? str(p.small);
}
const kindOf = (type: unknown) => category(typeof type === 'string' ? type : undefined, CATEGORIES);
const statusOf = (s: unknown) => (typeof s === 'string' && Object.hasOwn(STATUSES, s) ? STATUSES[s] : undefined);
const names = (list: unknown) => asList(list).filter(isObj).map((e) => text(e.title));
const tagsOf = (list: unknown, kind: 'genre' | 'theme' | 'demographic' | 'format' | 'tag') => asList(list).filter(isObj).map((e) => tag(kind, e.title));

/** A card, from what a list gives of a title. */
function cardOf(t: unknown): Item {
  if (!isObj(t)) return fail('changed', 'a title isn\'t as expected');
  const ref = str(t.hid);
  const title = text(t.title);
  if (!ref || !title) return fail('changed', 'a title has no id or no name');
  const year = num(t.year);
  return compact<Item>({
    ref, title, cover: cover(t.poster, true), category: kindOf(t.type), status: statusOf(t.status),
    years: year ? { start: year } : undefined,
    stats: num(t.rank) ? { rank: num(t.rank) } : undefined,
  });
}

/** The item a title says, as the API gives it today or as a gallery kept it (the earlier API's names too). */
function itemOf(t: Obj): Item {
  const ref = str(t.hid);
  const title = text(either(t, 'title', 'name'));
  if (!ref || !title) return fail('changed', 'a title has no id or no name');
  const altTitles = [...new Set(asList(either(t, 'altTitles', 'alt_titles')).map(text))]
    .filter((alt): alt is string => !!alt && alt !== title).map((alt) => ({ text: alt }));
  const links = isObj(t.links) ? Object.entries(t.links).flatMap(([key, url]) => {
    const site = LINKS[key], address = typeof url === 'string' && url.startsWith('https://') ? url : undefined;
    return site && address ? [{ site, url: address }] : [];
  }) : [];
  const rating = str(either(t, 'contentRating', 'content_rating'));
  const year = num(t.year);
  const score = num(t.rating), votes = num(t.ratingCount), favourites = num(t.follows), rank = num(t.rank);
  return compact<Item>({
    ref,
    title,
    altTitles,
    description: plain(str(t.synopsisHtml)),
    cover: cover(t.poster),
    people: mergePeople(people(names(t.authors), ['story']), people(names(t.artists), ['art'])),
    tags: [...tagsOf(t.genres, 'genre'), ...tagsOf(t.themes, 'theme'), ...tagsOf(t.demographics, 'demographic'),
      ...tagsOf(t.formats, 'format'), ...tagsOf(t.tags, 'tag')].filter((x) => x !== undefined),
    category: kindOf(t.type),
    rating: rating && RATINGS.includes(rating) ? rating : undefined,
    status: statusOf(t.status),
    years: year ? { start: year } : undefined,
    links,
    stats: compact({ score: votes ? score : undefined, votes, favourites, rank }),
  });
}

/** What an item keeps: today's galleries' own shape, the title as the API gave it. */
const keptOf = (t: Obj): Json => ({ kind: 'title', titleHid: str(t.hid)!, title: t as Json });
const titled = (t: Obj): Item => ({ ...itemOf(t), extra: keptOf(t) });

// ── A chapter ──

function chapterOf(hid: string, slug: string | undefined, c: unknown): Chapter {
  if (!isObj(c) || str(c.id) === undefined) return fail('changed', 'a chapter isn\'t as expected');
  const id = str(c.id)!;
  const number = num(c.number);
  const language = lang(c.language);
  const release = typeof c.type === 'string' ? RELEASES[c.type] : undefined;
  return compact<Chapter>({
    ref: `${hid}~${id}`,
    number,
    title: text(c.name),
    posted: seconds(num(c.createdAt)),
    groups: release ? [release] : undefined,
    language,
    extra: compact({ titleHid: hid, chapterId: id, slug, number, language: str(c.language), type: str(c.type) }) as Json,
  });
}

function volumeOf(hid: string, slug: string | undefined, v: unknown): Chapter {
  if (!isObj(v) || str(v.id) === undefined) return fail('changed', 'a volume isn\'t as expected');
  const id = `v-${str(v.id)}`;
  return compact<Chapter>({
    ref: `${hid}~${id}`,
    kind: 'volume',
    number: num(v.number),
    title: text(v.name),
    language: lang(v.language),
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

// A chapter's page is written as the reference writes it, `{id}-chapter-{number}-{language}` (the site's code for
// the language), where what was kept says its number and language; a volume's is `volume/{id}`. A gallery still
// kept under the site's own newer id (not yet moved) links to the page the site gives that id.
function linkOf(ref: string, kept?: Json): string | null {
  const { hid, id } = partsOf(ref);
  if (!/^[A-Za-z0-9]+$/.test(hid) || (id !== undefined && !/^(?:v-)?[A-Za-z0-9]+$/.test(id))) return null;
  const slug = slugIn(kept);
  const title = `${HOME}/title/${hid}${slug ? `-${slug}` : ''}`;
  if (!id) return title;
  if (id.startsWith('v-')) return `${title}/volume/${id.slice(2)}`;
  const k = isObj(kept) ? kept : {};
  const number = num(k.number), code = str(k.language);
  return number !== undefined && code && /^\d+$/.test(id) ? `${title}/${id}-chapter-${number}-${code}` : `${title}/chapter/${id}`;
}

function readsOf(address: string): Read | null {
  const url = URL.parse(address);
  if (!url || !/^(?:www\.)?mangafire\.to$/i.test(url.hostname)) return null;
  const [first, second, third, fourth] = url.pathname.split('/').filter(Boolean).map(decodeURIComponent);
  // /title/{hid}-{slug}[/chapter/{id} | /volume/{id} | /{id}-chapter-{n}-{lang}]
  if (first === 'title' && second) {
    const hid = /^([A-Za-z0-9]+)(?:-|$)/.exec(second)?.[1];
    if (!hid) return null;
    if (!third) return { ref: hid };
    // The API's ids are numbers. The site's own pages now name a chapter or a volume by an id of letters and
    // digits that no answer of the API gives: such an address opens its series.
    if ((third === 'chapter' || third === 'volume') && fourth) {
      if (!/^\d+$/.test(fourth)) return /^[A-Za-z0-9]+$/.test(fourth) ? { ref: hid } : null;
      return { ref: hid, chapter: `${hid}~${third === 'volume' ? 'v-' : ''}${fourth}` };
    }
    const older = /^(\d+)-chapter-/.exec(third);
    return older ? { ref: hid, chapter: `${hid}~${older[1]}` } : null;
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
  const json = async (url: string, see?: number[]): Promise<{ status: number; body: Obj }> => {
    const answer = await h.fetch(url, { as: 'json', headers: { accept: 'application/json' }, ...(see ? { see } : {}) });
    if (!isObj(answer.json)) return fail('changed', 'the API\'s answer isn\'t an object');
    return { status: answer.status, body: answer.json };
  };
  const languages = async (): Promise<string[]> => {
    const chosen = await h.setting('languages');
    return Array.isArray(chosen) ? chosen.filter((l): l is string => typeof l === 'string') : [];
  };
  const titles = async (params: Params, next: Json): Promise<Part<Item>> => {
    const page = typeof next === 'number' ? next : 1;
    const chosen = (await languages()).map((l): [string, string] => ['languages[]', l]);
    const { body } = await json(api('/titles', [...params, ...chosen, ['page', page], ['limit', LIST_SIZE]]));
    if (!Array.isArray(body.items)) return fail('changed', 'a list has no items');
    const more = isObj(body.meta) && body.meta.hasNext === true;
    return { items: body.items.map(cardOf), next: more ? page + 1 : null };
  };
  const title = async (hid: string): Promise<Obj> => {
    const { status, body } = await json(api(`/titles/${hid}`), [404]);
    if (status === 404 || !isObj(body.data)) return fail('not-found', 'no such title');
    return body.data;
  };

  return {
    list: async (kind, next) => {
      const order = kind === 'popular' || kind === 'latest' || kind === 'new' ? ORDERS[kind]! : fail('changed', `there is no list "${kind}"`);
      return titles([[order, 'desc']], next);
    },

    search: async (query, next, how?: How) => {
      const params: Params = [];
      const q = text(query);
      if (q) params.push(['keyword', q]);
      for (const value of asList(how?.filters?.type)) params.push(['types[]', String(value)]);
      for (const value of asList(how?.filters?.status)) params.push(['statuses[]', String(value)]);
      for (const value of asList(how?.filters?.rating)) params.push(['content_rating[]', String(value)]);
      for (const t of how?.tags ?? []) {
        const name = t.name.toLowerCase();
        const id = t.kind === 'genre' ? GENRES[name] : t.kind === 'theme' ? THEMES[name] : undefined;
        // A tag the site doesn't have finds nothing.
        if (id === undefined) return { items: [], next: null };
        params.push([t.kind === 'genre' ? 'genres_in[]' : 'theme_ids[]', id]);
      }
      params.push([ORDERS[how?.sort ?? 'relevance'] ?? ORDERS.relevance!, 'desc']);
      return titles(params, next);
    },

    item: async (ref, kept) => {
      // A gallery kept under an older ref, or a chapter's, names its title in what it kept.
      const k = isObj(kept) ? kept : {};
      const hid = str(k.titleHid) ?? partsOf(ref).hid;
      if (!/^[A-Za-z0-9]+$/.test(hid) || (/^\d+$/.test(hid) && !str(k.titleHid))) return fail('not-found', 'not a title\'s id');
      return titled(await title(hid));
    },

    chapters: async (ref, next, kept) => {
      const { hid } = partsOf(ref);
      const slug = slugIn(kept);
      const at = isObj(next) ? next : { l: 0, p: 1 };
      const l = typeof at.l === 'number' ? at.l : 0, p = typeof at.p === 'number' ? at.p : 1;
      // The person's languages that the title has, where what was kept names the title's (a request less for each
      // it lacks); none of them, or none chosen, every language the title has.
      const had = (isObj(kept) && isObj(kept.title) ? asList(kept.title.languages) : []).filter((x): x is string => typeof x === 'string');
      let chosen = await languages();
      if (had.length) chosen = chosen.filter((c) => had.includes(c));
      if (!chosen.length) chosen = had.length ? had : asList((await title(hid)).languages).filter((x): x is string => typeof x === 'string');
      const language = chosen[l];
      if (!language) return { items: [], next: null };
      const { body } = await json(api(`/titles/${hid}/chapters`, [['language', language], ['sort', 'number'], ['order', 'desc'], ['page', p], ['limit', ROSTER_SIZE]]), [404]);
      if (!Array.isArray(body.items)) return fail('not-found', 'no such title');
      const items = body.items.map((c) => chapterOf(hid, slug, c));
      if (isObj(body.meta) && body.meta.hasNext === true) return { items, next: { l, p: p + 1 } };
      if (l + 1 < chosen.length) return { items, next: { l: l + 1, p: 1 } };
      // Volumes the site releases whole, in the chosen languages, after every chapter: asked unless what was kept
      // says the title has none.
      if (isObj(kept) && isObj(kept.title) && kept.title.hasVolumes === false) return { items, next: null };
      const { body: volumes } = await json(api(`/titles/${hid}/volumes`));
      const wanted = new Set(chosen);
      const whole = asList(volumes.items).filter((v) => isObj(v) && wanted.has(String(v.language))).map((v) => volumeOf(hid, slug, v));
      return { items: [...items, ...whole], next: null };
    },

    pages: async (ref) => {
      const { id } = partsOf(ref);
      if (!id || !/^(?:v-)?\d+$/.test(id)) return fail('not-found', 'not a chapter\'s ref');
      const { status, body } = await json(api(id.startsWith('v-') ? `/volumes/${id.slice(2)}` : `/chapters/${id}`), [404]);
      if (status === 404 || !isObj(body.data)) return fail('not-found', 'no such chapter');
      const pages = asList(body.data.pages).filter(isObj).map((p) => {
        const url = str(p.url);
        if (!url?.startsWith('https://')) return fail('changed', 'a page has no address');
        const width = num(p.width), height = num(p.height);
        return width && height ? { picture: url, width, height } : { picture: url };
      });
      if (!pages.length) return fail('not-found', 'the chapter has no pages');
      return pages;
    },

    derive: (kept) => {
      const t = isObj(kept) && isObj(kept.title) ? kept.title : null;
      if (!t || !str(t.hid)) return fail('changed', 'nothing kept to read a title from');
      return titled(t);
    },

    link: linkOf,
    reads: readsOf,

    moved: movedOf,
  };
});

// ── Galleries kept under another form of ref ──
// Today's galleries keep `{ kind: 'chapter', titleHid, chapterId, language, chapter }` (NOTES.md, Continuity), and
// are under one of two refs this source never gives: a bare number (a chapter's id in the site's earlier form, a
// volume's past OLD_VOLUME_BASE), or `{hid}~{id}` with an id of letters and digits that the site's own pages use
// now and its API answers nowhere. Neither turns into the API's id by a rule, so the gallery is found in its
// series' list in its language: by its number and kind, then the time it was posted (which the site kept), then
// the API's id where the bare number may be it, and whether it is the official release. The source's own
// chapters keep no `kind: 'chapter'`, and a title's ref is the same in every form.
function movedOf(ref: string, kept: Json): Moved | null {
  if (!isObj(kept) || kept.kind !== 'chapter') return null;
  const hid = str(kept.titleHid);
  const c = isObj(kept.chapter) ? kept.chapter : {};
  const number = typeof c.number === 'string' && c.number.trim() ? Number(c.number) : num(c.number);
  if (!hid || number === undefined || !Number.isFinite(number)) return null;
  const old = /^\d{1,12}$/.test(ref) ? Number(ref) : undefined;
  const id = partsOf(ref).id ?? '';
  const volume = old !== undefined ? old >= OLD_VOLUME_BASE : id.startsWith('v-') || c.kind === 'volume';
  const language = lang(either(kept, 'language') ?? c.language);
  const extra: Record<string, Json> = {};
  if (old !== undefined) extra.chapterId = volume ? `v-${old - OLD_VOLUME_BASE}` : String(old);
  if (!volume && typeof c.type === 'string' && c.type) extra.type = c.type;
  const posted = volume ? undefined : seconds(num(either(c, 'createdAt', 'created_at')));
  return {
    series: hid,
    match: compact({ number, kind: volume ? 'volume' as const : undefined, language, posted, extra: Object.keys(extra).length ? extra : undefined }),
  };
}
