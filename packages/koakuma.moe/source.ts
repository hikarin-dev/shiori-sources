// koakuma.moe: Koakuma's galleries, one work each. Its lists and its search are the site's own documented API
// (`/api/v1/openapi.yaml`), which gives a signed-out request a gallery's title, cover, category, language and pages;
// its tags, people and pages' thumbnails are on the gallery's own page (`/g/{id}`), and its pictures' addresses in
// the reader (`/g/{id}/read/1`).
import {
  absolute, all, attr, category, compact, defineSource, fail, filled, first, keptPage, languageCode, namespaced, parse, people, seconds, text,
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

/** A gallery's page read: what this source keeps of it, and its pages' thumbnails, which aren't kept. */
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
  /** One part of the API's galleries. */
  const galleries = async (params: Record<string, string>, next: Json, how?: How): Promise<Part<Item>> => {
    const page = typeof next === 'number' && Number.isInteger(next) && next > 1 ? next : 1, url = new URL(API);
    for (const [name, value] of Object.entries(params)) url.searchParams.set(name, value);
    const chosen = how?.filters?.category;
    const bits = (Array.isArray(chosen) ? chosen : []).reduce((sum: number, c) => sum | (BITS[String(c)] ?? 0), 0);
    if (bits) url.searchParams.set('filter[cat]', String(bits));
    const language = how?.language ?? how?.filters?.language;
    if (typeof language === 'string' && language !== 'any') url.searchParams.set('filter[lang]', language);
    url.searchParams.set('page[number]', String(page));
    url.searchParams.set('page[size]', String(PART));
    const { json } = await h.fetch(url.href, { as: 'json', headers: { accept: 'application/vnd.api+json' } });
    if (!isObj(json) || !Array.isArray(json.data)) return fail('changed', 'the API\'s list has no galleries');
    const total = isObj(json.meta) && isObj(json.meta.page) ? whole(json.meta.page.total) ?? 0 : 0;
    return { items: json.data.flatMap(cardOf), next: page * PART < total && page < LAST ? page + 1 : null };
  };
  /** A gallery's page, kept a while: its card, the gallery opened and its thumbnails ask it once. A gallery the site hasn't
   *  is its 404. */
  const gallery = keptPage(h, 'g', async (ref) => galleryOf(ref, (await h.fetch(`${HOME}/g/${refOf(ref)}`)).text ?? ''));

  return {
    list: async (kind, next, how) =>
      galleries(WINDOWS[kind] ? { sort: '-popularity', 'filter[window]': WINDOWS[kind] } : { sort: '-published_at' }, next, how),
    search: async (query, next, how) => {
      const words = wordsOf(query, how);
      return galleries({ ...(words ? { 'filter[q]': words } : {}), ...(how?.sort === 'latest' || !words ? { sort: '-published_at' } : {}) }, next, how);
    },

    // The API gives a signed-out request no tags: they're on each card's own page.
    detailsOf: (cards) => filled(cards, async ({ ref }) => {
      const { people: by, tags, altTitles } = derivedOf((await gallery(ref)).kept);
      return compact({ people: by, tags, altTitles });
    }),

    item: async (ref) => {
      const { kept } = await gallery(ref);
      return { ...(derivedOf(kept) as Item), extra: kept as Json };
    },

    // The reader names every page's picture on any of its pages.
    pages: async (ref) => {
      const doc = parse((await h.fetch(`${HOME}/g/${refOf(ref)}/read/1`)).text ?? '');
      const pages = all(doc, 'a[data-reader-preview][data-src]').flatMap((a): Page[] => {
        const picture = absolute(attr(a, 'data-src'), HOME);
        return picture ? [{ picture }] : [];
      });
      return pages.length ? pages : fail('changed', 'the reader lists no page');
    },

    thumbs: async (ref) => ({ items: (await gallery(ref)).thumbs, next: null }),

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
