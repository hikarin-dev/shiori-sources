// koakuma.moe: Koakuma's galleries, one work each. Its lists are the site's own documented API
// (`/api/v1/openapi.yaml`), which gives a signed-out request a gallery's title, cover, category, language and pages;
// its search is the site's own search page (`/browse`), which has every order and filter where the API takes words in
// two orders alone; its cards' tags and people are the API's too, a whole part's galleries asked by their numbers at once;
// a gallery opened and its pages' thumbnails are its own page's (`/g/{id}`), and its pictures' addresses the reader's
// (`/g/{id}/read/1`).
import {
  absolute, all, attr, category, compact, defineSource, fail, first, keptPage, languageCode, namespaced, parse, people, seconds, text,
  type Derived, type How, type Item, type Json, type Page, type Part, type Read, type Tag, type TagKind,
} from '../../lib/index.ts';

const HOME = 'https://koakuma.moe';
const API = `${HOME}/api/v1/galleries`;
const PART = 24;                // galleries a part, as the site's own lists show
const LAST = 10_000;            // the API's last page

// A category's bit in `filter[cat]`, by the filter's options; and the model's words for them.
const BITS: Record<string, number> = { manga: 1, doujinshi: 2, artistcg: 4, nonh: 8, cosplay: 16 };
const KINDS = ['doujinshi', 'manga', 'artist cg', 'cosplay'];
// The popular lists' windows (`filter[window]`), by the lists' ids.
const WINDOWS: Record<string, string> = { popular: 'week', 'popular-day': 'day', 'popular-month': 'month', 'popular-halfyear': 'halfyear', 'popular-year': 'year' };
// The search page's orders (`sort`), by the search's.
const ORDERS: Record<string, string> = {
  relevance: 'best', latest: 'newest', oldest: 'oldest', views: 'views', favourites: 'favorites', rated: 'rating', pages: 'pages', title: 'title', 'title-desc': 'title-desc',
};
// The site's three collections, each a bit of `part`; and what its search page shows alone (`only`) or hides (`hide`).
const COLLECTIONS: Record<string, number> = { koharu: 1, sukebe: 2, koakuma: 4 };
const ONLY: Record<string, string> = { expunged: 'expunged', removed: 'source_removed', torrent: 'torrent' };
// The model's kinds of tag as the site's namespaces, for a search.
const SEARCHED: Partial<Record<TagKind, string>> = {
  tag: 'tag', 'tag:female': 'female', 'tag:male': 'male', 'tag:mixed': 'mixed', parody: 'parody', character: 'character', group: 'group', cosplayer: 'cosplayer', other: 'other',
};

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown): string | undefined => (typeof v === 'string' && v ? v : undefined);
const whole = (v: unknown): number | undefined => { const n = Number(v); return Number.isInteger(n) && n > 0 ? n : undefined; };
const idIn = (address: string | null | undefined) => /^\/g\/(\d+)(?:\/|$)/.exec(URL.parse(address ?? '', HOME)?.pathname ?? '')?.[1];

/** What a kept record says of its gallery: what its page said, in the site's own words (`galleryOf`). */
function derivedOf(k: Obj): Derived {
  const tags: Tag[] = [], artists: string[] = [];
  for (const one of Array.isArray(k.tags) ? k.tags : []) {
    const said = str(one), name = said?.slice(said.indexOf(':') + 1);
    if (!said || !name) continue;
    if (said.startsWith('artist:')) artists.push(name);
    else if (!said.startsWith('language:')) { const t = namespaced(said); if (t) tags.push(t); }
  }
  const pages = whole(k.pages), title = str(k.title), other = str(k.alt);
  return compact<Derived>({
    ref: str(k.id), title, altTitles: other && other !== title ? [{ text: other }] : undefined, cover: str(k.cover),
    people: people(artists, ['art']), tags, category: category(str(k.category), KINDS),
    language: languageCode(str(k.language)), posted: seconds(str(k.posted)),
    counts: pages ? { pages } : undefined, thumbs: pages ? true : undefined,
    related: (Array.isArray(k.versions) ? k.versions : []).filter(isObj).flatMap((v) => {
      const ref = str(v.id);
      return ref ? [compact({ ref, relation: 'translation' as const, title: str(v.title), language: languageCode(str(v.language)) })] : [];
    }),
  });
}

/** One gallery of the API's as a card. */
function cardOf(entry: unknown): Item[] {
  const a = isObj(entry) && isObj(entry.attributes) ? entry.attributes : null;
  const ref = isObj(entry) ? str(entry.id) : undefined, title = text(a?.title);
  if (!a || !ref || !title) return [];
  const pages = whole(a.pages);
  return [compact<Item>({
    ref, title, cover: absolute(isObj(a.cover) ? str(a.cover.url) : undefined, HOME),
    category: category(isObj(a.category) ? str(a.category.name) : undefined, KINDS),
    language: languageCode(isObj(a.language) ? str(a.language.name) : undefined),
    posted: seconds(str(a.published_at)), counts: pages ? { pages } : undefined,
  })];
}

/** What the API's answer to several galleries says of each, as a gallery's page is kept (`galleryOf`), by its number. */
function detailedOf(json: Obj): Map<string, Obj> {
  const names = new Map<string, string>();
  for (const one of Array.isArray(json.included) ? json.included : []) {
    const a = isObj(one) && one.type === 'tags' && isObj(one.attributes) ? one.attributes : null, space = str(a?.namespace), name = str(a?.name);
    if (a && space && name && space !== 'uploader') names.set(String((one as Obj).id), `${space}:${name}`);
  }
  const found = new Map<string, Obj>();
  for (const one of Array.isArray(json.data) ? json.data : []) {
    if (!isObj(one) || !str(one.id) || !isObj(one.attributes)) continue;
    const a = one.attributes, its = isObj(one.relationships) && isObj(one.relationships.tags) ? one.relationships.tags.data : null;
    found.set(str(one.id)!, compact<Obj>({
      title: text(a.title), alt: text(a.subtitle), language: isObj(a.language) ? str(a.language.name) : undefined,
      tags: (Array.isArray(its) ? its : []).flatMap((t) => (isObj(t) ? names.get(String(t.id)) ?? [] : [])),
    }));
  }
  return found;
}

/** One gallery of the search page's as a card. */
function foundOf(card: Element): Item[] {
  const link = first(card, 'h2 a[href^="/g/"]'), ref = idIn(attr(link, 'href')), title = text(link?.textContent);
  if (!ref || !title) return [];
  const pages = whole(all(card, 'span').map((el) => /^([\d,]+) pages?$/.exec(text(el.textContent) ?? '')?.[1]).find(Boolean)?.replace(/,/g, ''));
  return [compact<Item>({
    ref, title, cover: absolute(attr(first(card, 'figure img'), 'src'), HOME),
    category: category(text(first(card, 'a[href^="/categories/"]')?.textContent), KINDS),
    posted: seconds(attr(first(card, 'time[datetime]'), 'datetime')), counts: pages ? { pages } : undefined,
  })];
}

/** A gallery's page read: what this source keeps of it, and the thumbnails on it (a part of its pages'), which aren't kept. */
function galleryOf(ref: string, html: string): { kept: Obj; thumbs: { page: number; picture: string }[] } {
  const doc = parse(html), head = first(doc, '#gallery-head');
  const title = text(first(doc, '#gallery-title')?.textContent);
  if (!title || !head) return fail('changed', 'a gallery\'s page has no title');
  const tags = all(doc, '#gallery-tags ul[data-namespace] a[title]').flatMap((a) => text(attr(a, 'title')) ?? []).filter((t) => !t.startsWith('uploader:'));
  const thumbs = all(doc, `a[href^="/g/${ref}/read/"] figure img`).flatMap((img) => {
    const page = whole(/\/read\/(\d+)$/.exec(attr(img.closest('a'), 'href') ?? '')?.[1]), picture = absolute(attr(img, 'src'), HOME);
    return page && picture && text(first(img.closest('a')!, 'figcaption')?.textContent) ? [{ page, picture }] : [];
  });
  return {
    kept: compact<Obj>({
      id: ref, title, alt: text(first(head, 'h1 + div[lang]')?.textContent),
      cover: absolute(attr(first(doc, `a[href="/g/${ref}/read/1"] img`), 'src'), HOME),
      category: text(first(head, 'a[href^="/categories/"]')?.textContent),
      language: tags.find((t) => t.startsWith('language:') && languageCode(t.slice(9)))?.slice(9),
      tags, pages: whole(/^([\d,]+) pages?$/.exec(attr(first(head, '[title$=" pages"], [title="1 page"]'), 'title') ?? '')?.[1]?.replace(/,/g, '')),
      posted: attr(first(head, 'time[datetime]'), 'datetime'),
      // Its other versions, each a gallery of its own, its language the flag's name.
      versions: all(doc, '[aria-labelledby="versions-title"] li').flatMap((row) => {
        const link = first(row, 'a[href^="/g/"]'), id = idIn(attr(link, 'href'));
        return id && id !== ref ? [compact({ id, title: text(link?.textContent), language: attr(first(row, 'svg[data-flag]'), 'aria-label') })] : [];
      }),
    }),
    thumbs,
  };
}

/** The search's words: the query, then each tag and person in the site's syntax (`female:"glasses"`), then tags left out. */
function wordsOf(query: string, how?: How): string {
  const quoted = (space: string, name: string) => `${space}:"${name.replace(/["$]/g, '')}$"`;
  const terms = [text(query) ?? ''];
  for (const t of how?.tags ?? []) { const space = SEARCHED[t.kind], name = text(t.name); if (space && name) terms.push(quoted(space, name)); }
  for (const p of how?.people ?? []) { const name = text(p.name); if (p.role === 'art' && name) terms.push(quoted('artist', name)); }
  const out = how?.filters?.exclude;
  for (const one of typeof out === 'string' ? out.split(',') : []) {
    const [, space, name] = /^\s*-*(?:([a-z]+):)?(.*?)\s*$/.exec(one)!;
    if (name) terms.push(space ? `-${quoted(space, name)}` : `-"${name.replace(/"/g, '')}"`);
  }
  return terms.filter(Boolean).join(' ');
}

const refOf = (ref: string) => (/^\d+$/.test(ref) ? ref : fail('not-found', 'a gallery\'s ref is its number'));

export default defineSource((h) => {
  const chosen = (how: How | undefined, id: string): string[] => { const v = how?.filters?.[id]; return Array.isArray(v) ? v.map(String) : []; };
  const bitsOf = (ids: string[], bits: Record<string, number>) => ids.reduce((sum, id) => sum | (bits[id] ?? 0), 0);
  // (`none`: a gallery with no text, which has a code of its own there.)
  const languagesOf = (how?: How) => [...(how?.language ? [how.language] : []), ...chosen(how, 'language').map((l) => (l === 'none' ? 'zxx' : l))].join(',');
  const partOf = (next: Json) => (typeof next === 'number' && Number.isInteger(next) && next > 1 ? next : 1);

  /** One part of a list: the API's galleries. */
  const galleries = async (params: Record<string, string>, next: Json, how?: How): Promise<Part<Item>> => {
    const page = partOf(next), url = new URL(API);
    for (const [name, value] of Object.entries(params)) url.searchParams.set(name, value);
    const cat = bitsOf(chosen(how, 'category'), BITS), part = bitsOf(chosen(how, 'collection'), COLLECTIONS), lang = languagesOf(how);
    if (cat) url.searchParams.set('filter[cat]', String(cat));
    if (part) url.searchParams.set('filter[part]', String(part));
    if (lang) url.searchParams.set('filter[lang]', lang);
    url.searchParams.set('page[number]', String(page));
    url.searchParams.set('page[size]', String(PART));
    const { json } = await h.fetch(url.href, { as: 'json', headers: { accept: 'application/vnd.api+json' } });
    if (!isObj(json) || !Array.isArray(json.data)) return fail('changed', 'the API\'s list has no galleries');
    const total = isObj(json.meta) && isObj(json.meta.page) ? whole(json.meta.page.total) ?? 0 : 0;
    return { items: json.data.flatMap(cardOf), next: page * PART < total && page < LAST ? page + 1 : null };
  };
  /** One part of a search: the site's own search page, asked as its form asks. */
  const found = async (query: string, next: Json, how?: How): Promise<Part<Item>> => {
    const page = partOf(next), url = new URL(`${HOME}/browse`), words = wordsOf(query, how);
    const cat = bitsOf(chosen(how, 'category'), BITS), part = bitsOf(chosen(how, 'collection'), COLLECTIONS), lang = languagesOf(how);
    url.searchParams.set('q', words);
    // (With no words nothing matches better than another: the site's own order is the newest.)
    url.searchParams.set('sort', ORDERS[how?.sort === 'relevance' && !words ? 'latest' : how?.sort ?? (words ? 'relevance' : 'latest')] ?? 'newest');
    if (cat) url.searchParams.set('cat', String(cat));
    if (part) url.searchParams.set('part', String(part));
    if (lang) url.searchParams.set('lang', lang);
    for (const id of chosen(how, 'only')) if (ONLY[id]) url.searchParams.append('only', ONLY[id]);
    for (const id of chosen(how, 'hide')) url.searchParams.append('hide', id);
    if (page > 1) url.searchParams.set('page', String(page));
    const doc = parse((await h.fetch(url.href)).text ?? ''), cards = all(doc, 'article[data-gallery-card]');
    // (Its page for nothing found has its search still, and no gallery.)
    if (!cards.length && !first(doc, 'form[action="/browse"]')) return fail('changed', 'the search page isn\'t as expected');
    return { items: cards.flatMap(foundOf), next: cards.length && first(doc, 'a[rel~="next"][href*="page="]') ? page + 1 : null };
  };
  /** A gallery's page, kept a while: the gallery opened and its thumbnails ask it once. A gallery the site hasn't
   *  is its 404. */
  const gallery = keptPage(h, 'g', async (ref) => galleryOf(ref, (await h.fetch(`${HOME}/g/${refOf(ref)}`)).text ?? ''));

  return {
    list: async (kind, next, how) =>
      galleries(WINDOWS[kind] ? { sort: '-popularity', 'filter[window]': WINDOWS[kind] } : { sort: '-published_at' }, next, how),
    search: async (query, next, how) => found(query, next, how),

    // No list says a gallery's tags, nor the search page its language: the API says them of up to 48 galleries at once,
    // asked by their numbers. A list's part has 24, a search's 48.
    detailsOf: async (cards) => {
      const url = new URL(API);
      url.searchParams.set('filter[id]', cards.map(({ ref }) => refOf(ref)).join(','));
      url.searchParams.set('include', 'tags');
      const { json } = await h.fetch(url.href, { as: 'json', headers: { accept: 'application/vnd.api+json' } });
      if (!isObj(json) || !Array.isArray(json.data)) return fail('changed', 'the API\'s answer to several galleries has none');
      const found = detailedOf(json);
      return cards.map((card) => {
        const kept = found.get(card.ref);
        if (!kept) return card;
        const { people: by, tags, altTitles, language } = derivedOf(kept);
        return { ...card, ...compact({ people: by, tags, altTitles, language }) };
      });
    },

    item: async (ref) => {
      const { kept } = await gallery(ref);
      return { ...(derivedOf(kept) as Item), extra: kept as Json };
    },

    // The reader names every page's picture on any of its pages, in the site's lighter copies; the files as uploaded are
    // named by the gallery's download page, all of them at once too.
    pages: async (ref) => {
      if (await h.setting('quality') === 'original') {
        const said = first(parse((await h.fetch(`${HOME}/g/${refOf(ref)}/download`)).text ?? ''), '#download-data')?.textContent;
        let data: unknown;
        try { data = JSON.parse(said ?? ''); } catch { return fail('changed', 'the download page names no files'); }
        const files = (isObj(data) && Array.isArray(data.pages) ? data.pages : []).map((p: unknown) => (isObj(p) && isObj(p.original) ? absolute(str(p.original.url), HOME) : undefined));
        return files.length && files.every((f) => f !== undefined) ? files.map((picture) => ({ picture })) : fail('changed', 'the download page names no original for a page');
      }
      const doc = parse((await h.fetch(`${HOME}/g/${refOf(ref)}/read/1`)).text ?? '');
      const pages = all(doc, 'a[data-reader-preview][data-src]').flatMap((a): Page[] => {
        const picture = absolute(attr(a, 'data-src'), HOME);
        return picture ? [{ picture }] : [];
      });
      return pages.length ? pages : fail('changed', 'the reader lists no page');
    },

    // A gallery's page shows its first pages' thumbnails (24), and each further page of it the next ones.
    thumbs: async (ref, next) => {
      const page = partOf(next);
      const { kept, thumbs } = page === 1 ? await gallery(ref) : galleryOf(ref, (await h.fetch(`${HOME}/g/${refOf(ref)}?page=${page}`)).text ?? '');
      return { items: thumbs, next: thumbs.length && thumbs.at(-1)!.page < (whole(kept.pages) ?? 0) ? page + 1 : null };
    },

    derive: (had) => {
      if (!isObj(had)) return null;
      const derived = derivedOf(had);
      return Object.keys(derived).length ? { ...derived, extra: had as Json } : null;
    },

    reads: (address): Read | null => {
      const url = URL.parse(address);
      const ref = url && /^(?:www\.)?koakuma\.moe$/i.test(url.hostname) ? idIn(url.href) : undefined;
      return ref ? { ref } : null;
    },
  };
});
