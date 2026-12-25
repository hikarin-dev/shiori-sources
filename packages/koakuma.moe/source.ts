// koakuma.moe: Koakuma's galleries, one work each. Its lists are the site's own documented API
// (`/api/v1/openapi.yaml`), which gives a signed-out request a gallery's title, cover, category, language and pages;
// its search is the site's own search page (`/browse`), which has every order and filter where the API takes words in
// two orders alone; its cards' tags and people are the API's too, a whole part's galleries asked by their numbers at once;
// a gallery opened and its pages' thumbnails are its own page's (`/g/{id}`), and its pictures' addresses the reader's
// (`/g/{id}/read/1`).
import {
  absolute, all, attr, category, compact, count, defineSource, fail, first, keptPage, languageCode, namespaced, parse, people, plain, seconds, text,
  type Derived, type How, type Item, type Json, type Page, type Part, type Rating, type Read, type Relation, type Tag, type TagKind,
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
  tag: 'tag', 'tag:female': 'female', 'tag:male': 'male', 'tag:mixed': 'mixed', parody: 'parody', character: 'character', group: 'group', cosplayer: 'cosplayer', magazine: 'magazine', location: 'location', other: 'other',
};
// What the site keeps its own books by, and what is a field of the model: no tags of the work.
const NO_TAGS = new Set(['uploader', 'reclass', 'temp']);
const WORDLESS = new Set(['speechless', 'textless narrative']);

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown): string | undefined => (typeof v === 'string' && v ? v : undefined);
const whole = (v: unknown): number | undefined => { const n = Number(v); return Number.isInteger(n) && n > 0 ? n : undefined; };
const idIn = (address: string | null | undefined) => /^\/g\/(\d+)(?:\/|$)/.exec(URL.parse(address ?? '', HOME)?.pathname ?? '')?.[1];

/** A language by its name there; a work with no text has a code of its own. */
const spoken = (name: string | undefined) => (name && WORDLESS.has(name) ? 'zxx' : languageCode(name));
/** The site takes no explicit picture in its Non-H category, and everything else it has is for adults. */
const ratingOf = (kind: string | undefined): Rating | undefined => (!kind ? undefined : /^non-h$/i.test(kind) ? 'suggestive' : 'pornographic');

/** What a kept record says of its gallery: what its page said, in the site's own words (`galleryOf`). */
function derivedOf(k: Obj): Derived {
  const tags: Tag[] = [], artists: string[] = [];
  for (const one of Array.isArray(k.tags) ? k.tags : []) {
    const said = str(one), name = said?.slice(said.indexOf(':') + 1);
    if (!said || !name) continue;
    if (said.startsWith('artist:')) artists.push(name);
    else if (!said.startsWith('language:') && !NO_TAGS.has(said.slice(0, said.indexOf(':')))) { const t = namespaced(said); if (t) tags.push(t); }
  }
  const pages = whole(k.pages), title = str(k.title), other = str(k.alt), shapes = Array.isArray(k.shapes) ? k.shapes as [number, number][] : [];
  const near = (list: unknown) => (Array.isArray(list) ? list : []).filter(isObj);
  return compact<Derived>({
    ref: str(k.id), title, altTitles: other && other !== title ? [compact({ lang: str(k.altLang), text: other })] : undefined, cover: str(k.cover), description: str(k.description),
    people: people(artists, ['art']), tags, category: category(str(k.category), KINDS), rating: ratingOf(str(k.category)),
    language: spoken(str(k.language)), posted: seconds(str(k.posted)),
    counts: pages ? { pages } : undefined, thumbs: pages ? true : undefined,
    uploader: str(k.uploader), links: near(k.links) as { site: string; url: string }[],
    pageHints: shapes.map(([width, height]) => ({ width, height })),
    related: [...near(k.versions).map((v): Obj => ({ ...v, relation: 'translation' })), ...near(k.beside)].flatMap((v) => {
      const ref = str(v.id);
      return ref ? [compact({ ref, relation: v.relation as Relation, title: str(v.title), language: languageCode(str(v.language)) })] : [];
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
    category: category(isObj(a.category) ? str(a.category.name) : undefined, KINDS), rating: ratingOf(isObj(a.category) ? str(a.category.name) : undefined),
    language: spoken(isObj(a.language) ? str(a.language.name) : undefined),
    posted: seconds(str(a.published_at)), counts: pages ? { pages } : undefined,
  })];
}

/** What the API's answer to several galleries says of each, by its number: as a gallery's page is kept (`galleryOf`), and its readers' rating. */
function detailedOf(json: Obj): Map<string, { kept: Obj; stats: Item['stats'] }> {
  const names = new Map<string, string>();
  for (const one of Array.isArray(json.included) ? json.included : []) {
    const a = isObj(one) && one.type === 'tags' && isObj(one.attributes) ? one.attributes : null, space = str(a?.namespace), name = str(a?.name);
    if (a && space && name) names.set(String((one as Obj).id), `${space}:${name}`);
  }
  const found = new Map<string, { kept: Obj; stats: Item['stats'] }>();
  for (const one of Array.isArray(json.data) ? json.data : []) {
    if (!isObj(one) || !str(one.id) || !isObj(one.attributes)) continue;
    const a = one.attributes, its = isObj(one.relationships) && isObj(one.relationships.tags) ? one.relationships.tags.data : null;
    const rated = isObj(a.rating) ? a.rating : {};
    found.set(str(one.id)!, { stats: compact({ score: Number(rated.average) || undefined, votes: whole(rated.count) }), kept: compact<Obj>({
      title: text(a.title), alt: text(a.subtitle), category: isObj(a.category) ? str(a.category.name) : undefined, language: isObj(a.language) ? str(a.language.name) : undefined,
      tags: (Array.isArray(its) ? its : []).flatMap((t) => (isObj(t) ? names.get(String(t.id)) ?? [] : [])),
    }) });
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
    category: category(text(first(card, 'a[href^="/categories/"]')?.textContent), KINDS), rating: ratingOf(text(first(card, 'a[href^="/categories/"]')?.textContent)),
    posted: seconds(attr(first(card, 'time[datetime]'), 'datetime')), counts: pages ? { pages } : undefined,
  })];
}

/** A gallery's page read: what this source keeps of it, and the thumbnails on it (a part of its pages'), which aren't kept. */
function galleryOf(ref: string, html: string): { kept: Obj; stats: NonNullable<Item['stats']>; thumbs: { page: number; picture: string }[] } {
  const doc = parse(html), head = first(doc, '#gallery-head');
  const title = text(first(doc, '#gallery-title')?.textContent);
  if (!title || !head) return fail('changed', 'a gallery\'s page has no title');
  const tags = all(doc, '#gallery-tags ul[data-namespace] a[title]').flatMap((a) => text(attr(a, 'title')) ?? []);
  const shapes: [number, number][] = [];
  const thumbs = all(doc, `a[href^="/g/${ref}/read/"] figure img`).flatMap((img) => {
    const page = whole(/\/read\/(\d+)$/.exec(attr(img.closest('a'), 'href') ?? '')?.[1]), picture = absolute(attr(img, 'src'), HOME);
    if (!page || !picture || !text(first(img.closest('a')!, 'figcaption')?.textContent)) return [];
    const [w, h] = [whole(attr(img, 'width')), whole(attr(img, 'height'))];
    if (w && h && shapes.length === page - 1) shapes.push([w, h]);
    return [{ page, picture }];
  });
  const rated = plain(first(doc, '[data-rating-summary]')) ?? '', alt = first(head, 'h1 + div[lang]');
  const uploader = all(doc, '#gallery-box dt').find((dt) => text(dt.textContent) === 'Uploader')?.nextElementSibling;
  const versions = all(doc, '[aria-labelledby="versions-title"] li').flatMap((row) => {
    const link = first(row, 'a[href^="/g/"]'), id = idIn(attr(link, 'href'));
    return id && id !== ref ? [compact({ id, title: text(link?.textContent), language: attr(first(row, 'svg[data-flag]'), 'aria-label') })] : [];
  });
  return {
    kept: compact<Obj>({
      id: ref, title, alt: text(alt?.textContent), altLang: attr(alt, 'lang'),
      cover: absolute(attr(first(doc, `a[href="/g/${ref}/read/1"] img`), 'src'), HOME),
      category: text(first(head, 'a[href^="/categories/"]')?.textContent),
      language: tags.find((t) => t.startsWith('language:') && spoken(t.slice(9)))?.slice(9),
      tags, pages: whole(/^([\d,]+) pages?$/.exec(attr(first(head, '[title$=" pages"], [title="1 page"]'), 'title') ?? '')?.[1]?.replace(/,/g, '')),
      posted: attr(first(head, 'time[datetime]'), 'datetime'),
      // Its other versions, each a gallery of its own, its language the flag's name.
      versions,
      uploader: text(first(uploader, 'a')?.textContent), description: plain(first(doc, 'article[data-description] [data-prose]')),
      links: all(doc, '#gallery-tags dt[data-links] + dd a').flatMap((a) => { const site = text(a.textContent), url = absolute(attr(a, 'href'), HOME); return site && url ? [{ site, url }] : []; }),
      shapes, beside: besideOf(doc, ref, versions.map((v) => v.id)),
    }),
    stats: compact({ score: Number(/^[\d.]+/.exec(rated)?.[0]) || undefined, votes: count(/([\d,]+) ratings?/.exec(rated)?.[1]), favourites: count(attr(first(doc, 'dd[data-stat="favorites"]'), 'title')) }),
    thumbs,
  };
}

/** What the page links beside this gallery and its versions: its other uploads, its series in order, and what is like it. */
function besideOf(doc: Document, ref: string, versions: string[]): Obj[] {
  const met = new Set([ref, ...versions]), out: Obj[] = [];
  const add = (link: Element | null, relation: Relation, title = text(link?.textContent)) => {
    const id = idIn(attr(link, 'href'));
    if (id && !met.has(id)) { met.add(id); out.push(compact({ id, relation, title })); }
  };
  // The upload this one updated is a link in its head; the one to read instead, one in a notice above it.
  for (const a of all(doc, '#gallery-head a[href^="/g/"]')) add(a, 'older');
  for (const a of all(doc, 'main [data-alert] a[href^="/g/"]')) add(a, 'newer');
  // Its series, in the order it's read, a volume that holds several of its parts above them.
  const rows = all(doc, 'section[aria-labelledby="related-title"] li:not([aria-hidden])'), here = rows.find((row) => first(row, ':scope > [aria-current]'));
  rows.forEach((row, i) => {
    const link = first(row, ':scope > a[href^="/g/"], :scope > div a[href^="/g/"]'), holds = !here || row.contains(here) || here.contains(row);
    add(link, holds ? 'other' : i < rows.indexOf(here) ? 'prequel' : 'sequel', text((first(link ?? row, '[data-row-number] + span') ?? link)?.textContent));
  });
  for (const card of all(doc, 'main article[data-gallery-card]')) add(first(card, 'h2 a[href^="/g/"]'), 'similar');
  return out;
}

// The least pages and the least rating, by the filters' options.
const LEAST_PAGES: Record<string, number> = { 'min-20': 20, 'min-50': 50, 'min-100': 100, 'min-200': 200 };
const LEAST_STARS: Record<string, number> = { two: 2, three: 3, four: 4, five: 5 };

/**
 * The search's words: the query, each tag and person in the site's syntax (`female:"glasses"`), the tags left out, and the numbers
 * and days chosen (`pages:>=50`; `uploaded:<=2025-01-15` takes the whole of that day).
 */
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
  const { pages, stars, after, before, favourites, ...typed } = how?.filters ?? {};
  const day = (value: unknown) => /^\s*(\d{4}-\d{2}-\d{2})\s*$/.exec(String(value))?.[1], most = whole(typed['pages-most']), liked = whole(favourites);
  if (day(after)) terms.push(`uploaded:>=${day(after)}`);
  if (day(before)) terms.push(`uploaded:<=${day(before)}`);
  if (LEAST_PAGES[String(pages)]) terms.push(`pages:>=${LEAST_PAGES[String(pages)]}`);
  if (most) terms.push(`pages:<=${most}`);
  if (LEAST_STARS[String(stars)]) terms.push(`rating:>=${LEAST_STARS[String(stars)]}`);
  if (liked) terms.push(`favorites:>=${liked}`);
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
        const got = found.get(card.ref);
        if (!got) return card;
        const { people: by, tags, altTitles, language } = derivedOf(got.kept);
        return { ...card, ...compact({ people: by, tags, altTitles, language, stats: got.stats }) };
      });
    },

    item: async (ref) => {
      const { kept, stats } = await gallery(ref);
      return compact({ ...(derivedOf(kept) as Item), stats, extra: kept as Json });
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
