// hentainexus.com: HentaiNexus's galleries (English, one work each) from the site's own HTML pages: the front page
// and its search (`/?q=`), the popular page, a gallery's page (`/view/{id}`) and its reader (`/read/{id}`), whose
// page list the reader's script carries encoded (decoded here: see `readerList`).
import {
  absolute, all, attr, compact, defineSource, fail, filled, first, fromEnd, keptPage, leftOut, parse, plain, rangeIn, seconds,
  tag, text, type Category, type Derived, type How, type Item, type Json, type Page, type Part, type Read, type Tag, type TagKind,
} from '../../lib/index.ts';

const HOME = 'https://hentainexus.com';
const HOST = 'hentainexus.com';
const DOWNLOADS = 'downloads.hentainexus.com';

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown): string | undefined => (typeof v === 'string' && v ? v : undefined);
const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((s): s is string => typeof s === 'string' && s !== '') : []);
const num = (v: unknown): number | undefined => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);

// A gallery's rows that name tags, by the row's label on its page, as the model's kinds.
const TAG_ROWS: Record<string, TagKind> = {
  Circle: 'group', Event: 'event', Magazine: 'magazine', Publisher: 'publisher', Parody: 'parody', Book: 'other',
  Tags: 'tag',
};
// Its tags that say what kind of work it is, as the model's categories.
const KINDS: [string, Category][] = [['doujin', 'doujinshi'], ['western', 'western'], ['cg set', 'artist cg'], ['light novel', 'novel']];
// The search's prefix for each kind of tag it finds by (the site's own links on a gallery's page say each).
const PREFIXES: Partial<Record<TagKind, string>> = {
  tag: 'tag', group: 'circle', event: 'event', magazine: 'magazine', publisher: 'publisher', parody: 'parody',
};

// ── The reader's page list ──
//
// The reader page hands its page list to the site's reader script as one base64 text (`initReader("…", …)`).
// What it holds is the list as JSON, scrambled by a stream cipher of the site's own. The facts of it are the
// references' (NOTES.md); the code is this source's own:
//  1. the text's first bytes are masked with the site's host name, byte by byte;
//  2. the first 64 bytes, so unmasked, are the key; the rest is the list;
//  3. a checksum of the key (a CRC-like shift, 0x0c its feedback) picks the cipher's step, one of the first
//     eight primes;
//  4. the key sets a 256-entry table as RC4's key schedule does;
//  5. each byte of the list is XORed with the next byte of a Spritz-like keystream drawn from that table.
// Only the list is scrambled: the pictures it names are served as they are.
const PRIMES = [2, 3, 5, 7, 11, 13, 17, 19];
const KEY_LENGTH = 64;

function readerList(encoded: string): unknown {
  let bytes: Uint8Array;
  try { bytes = Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0)); } catch { return fail('changed', 'the reader\'s list isn\'t base64'); }
  if (bytes.length <= KEY_LENGTH) return fail('changed', 'the reader\'s list is too short');
  for (let i = 0; i < HOST.length; i++) bytes[i]! ^= HOST.charCodeAt(i);
  const key = bytes.subarray(0, KEY_LENGTH);

  let check = 0;
  for (const b of key) {
    check ^= b;
    for (let bit = 0; bit < 8; bit++) check = check & 1 ? (check >>> 1) ^ 0x0c : check >>> 1;
  }
  const step = PRIMES[check & 7]!;

  const table = Array.from({ length: 256 }, (_, i) => i);
  const swap = (a: number, b: number) => { const t = table[a]!; table[a] = table[b]!; table[b] = t; };
  for (let i = 0, j = 0; i < 256; i++) {
    j = (j + table[i]! + key[i % KEY_LENGTH]!) & 255;
    swap(i, j);
  }

  const out = new Uint8Array(bytes.length - KEY_LENGTH);
  let i = 0, j = 0, k = 0, z = 0;
  for (let n = 0; n < out.length; n++) {
    i = (i + step) & 255;
    j = (k + table[(j + table[i]!) & 255]!) & 255;
    k = (k + i + table[i]!) & 255;
    swap(i, j);
    z = table[(j + table[(i + table[(z + k) & 255]!) & 255]!) & 255]!;
    out[n] = bytes[n + KEY_LENGTH]! ^ z;
  }
  try { return JSON.parse(new TextDecoder().decode(out)); } catch { return fail('changed', 'the reader\'s list isn\'t JSON'); }
}

// ── Pages of the site ──

/** A list's or a search's page: its cards, and the next page while the site links one. */
function partOf(html: string, page: number): Part<Item> & { pages: number } {
  const doc = parse(html);
  const items = all(doc, '.container .columns .column').flatMap((el): Item[] => {
    const ref = /^\/view\/(\d+)$/.exec(attr(first(el, 'a'), 'href') ?? '')?.[1];
    const title = text(first(el, '.card-header-title')?.textContent);
    if (!ref || !title) return [];
    return [compact<Item>({ ref, title, cover: absolute(attr(first(el, '.card-image img'), 'src'), HOME) })];
  });
  // (The last of the pages it links; on the last page itself none is later.)
  const pages = Math.max(page, ...all(doc, 'a[href*="/page/"]').map((a) => Number(/\/page\/(\d+)/.exec(attr(a, 'href') ?? '')?.[1] ?? 0)));
  return { items, next: first(doc, 'a.pagination-next[href]') ? page + 1 : null, pages };
}

/** The values the site's link in a row names: each link's own words, without its count. */
const linked = (cell: Element): string[] =>
  all(cell, 'a').flatMap((a) => {
    const name = text([...a.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join(' '));
    return name ? [name.replace(/\s*\([\d,]+\)$/, '')] : [];
  });

/** A gallery's page read: what this source keeps of it (`extra`, in the site's own terms), and its pages'
 *  thumbnails, which aren't kept (their addresses are long, and a gallery may have hundreds). */
function galleryOf(ref: string, html: string): { kept: Obj; thumbs: string[] } {
  const doc = parse(html);
  const title = text(first(doc, 'h1.title')?.textContent);
  if (!title) return fail('changed', 'a gallery\'s page has no title');
  const rows: Record<string, string[]> = {};
  let description: string | undefined, pages: number | undefined, favorites: number | undefined, published: string | undefined;
  for (const tr of all(doc, 'table.view-page-details tr')) {
    const label = text(first(tr, 'td.viewcolumn')?.textContent);
    const cell = all(tr, 'td')[1];
    if (!label || !cell) continue;
    const words = text(cell.textContent);
    if (label === 'Description') description = plain(cell);
    else if (label === 'Pages') pages = Number(words?.replace(/,/g, '')) || undefined;
    else if (label === 'Favorites') favorites = Number(words?.replace(/,/g, '')) || undefined;
    else if (label === 'Published') published = words;
    else if (label === 'Tags') rows.Tags = all(cell, '.tag a').flatMap((a) => text(a.textContent)?.replace(/\s*\([\d,]+\)$/, '') ?? []);
    else { const names = linked(cell); rows[label] = names.length ? names : words ? [words] : []; }
  }
  const thumbs = all(doc, `a[href^="/read/${ref}/"] img`).flatMap((img) => absolute(attr(img, 'src'), HOME) ?? []);
  const kept = compact<Obj>({
    id: ref, title, thumbnail: absolute(attr(first(doc, 'figure.image img'), 'src'), HOME), description, rows,
    pages, favorites, published, thumbs: thumbs.length || undefined,
  });
  return { kept, thumbs };
}

/** The item a kept record holds, as far as it holds it: an item's `extra`, or what today's galleries keep
 *  (`id`, `thumbnail`, `description`). */
function derivedOf(k: Obj): Derived {
  const rows = isObj(k.rows) ? k.rows : {};
  const row = (label: string) => strings(rows[label]);
  const tags: Tag[] = Object.entries(TAG_ROWS).flatMap(([label, kind]) => row(label).map((n) => tag(kind, n)).filter((t) => t !== undefined));
  const people = [
    ...row('Artist').map((name) => ({ name, roles: ['art' as const] })),
    ...row('Author').map((name) => ({ name, roles: ['story' as const] })),
  ];
  const pages = num(k.pages), favorites = num(k.favorites);
  return compact<Derived>({
    ref: str(k.id), title: str(k.title), description: str(k.description), cover: str(k.thumbnail),
    // (Its tag for a work with nothing explicit; everything else it has is, as the manifest's default says.)
    rating: row('Tags').includes('non-h') ? 'suggestive' : undefined,
    people, tags, category: KINDS.find(([word]) => row('Tags').includes(word))?.[1], posted: seconds(str(k.published)),
    counts: pages ? { pages } : undefined,
    thumbs: num(k.thumbs) ? true : undefined,
    stats: favorites ? { favourites: favorites } : undefined,
  });
}

/** The search's words for what the person chose: tags and people by the site's prefixes, a filter's terms. */
function termsOf(how?: How): string[] {
  const quoted = (s: string) => (/\s/.test(s) ? `"${s}"` : s);
  const terms: string[] = [];
  for (const t of how?.tags ?? []) {
    const prefix = PREFIXES[t.kind], name = text(t.name)?.replace(/"/g, '');
    if (prefix && name) terms.push(`${prefix}:${quoted(name)}`);
  }
  for (const p of how?.people ?? []) {
    const name = text(p.name)?.replace(/"/g, '');
    const prefix = p.role === 'art' ? 'artist' : p.role === 'story' ? 'author' : undefined;
    if (prefix && name) terms.push(`${prefix}:${quoted(name)}`);
  }
  const pages = rangeIn(how, 'pages'), liked = rangeIn(how, 'favourites');
  if (pages.from) terms.push(`pages:>=${pages.from}`);
  if (pages.to) terms.push(`pages:<=${pages.to}`);
  if (liked.from) terms.push(`favorites:>=${liked.from}`);
  if (liked.to) terms.push(`favorites:<=${liked.to}`);
  for (const { space, name } of leftOut(how)) for (const prefix of space ? [space] : Object.values(PREFIXES)) terms.push(`-${prefix}:${quoted(name)}`);
  if (how?.sort === 'favourites') terms.push('sort:popular');
  return terms;
}

const pageOf = (next: Json) => (typeof next === 'number' && Number.isInteger(next) && next > 1 ? next : 1);
const refOf = (ref: string) => (/^\d+$/.test(ref) ? ref : fail('not-found', 'a gallery\'s ref is its number'));

export default defineSource((h) => {
  /** One page of the front page's list, or of a search with `query`. */
  const listed = async (query: string, next: Json, oldest = false): Promise<Part<Item>> => {
    const read = async (page: number) => {
      const answer = await h.fetch(`${HOME}${page > 1 ? `/page/${page}` : '/'}${query ? `?${new URLSearchParams({ q: query })}` : ''}`);
      return partOf(answer.text ?? '', page);
    };
    if (oldest) return fromEnd(next, read);
    const { items, next: more } = await read(pageOf(next));
    return { items, next: more };
  };

  /** A gallery's page, read, and kept a while: its card, the gallery opened and its thumbnails ask it once. A gallery the
   *  site hasn't is its 404. */
  const gallery = keptPage(h, 'g', async (ref) => galleryOf(ref, (await h.fetch(`${HOME}/view/${refOf(ref)}`)).text ?? ''));

  return {
    list: async (kind, next, how) => {
      if (kind === 'popular') {
        // The site's "Popular" page: its galleries popular now, one page with no next.
        const answer = await h.fetch(`${HOME}/explore/hot`);
        return { items: partOf(answer.text ?? '', 1).items, next: null };
      }
      const terms = termsOf({ ...how, sort: kind });
      return listed(terms.join(' '), next);
    },

    search: async (query, next, how) => listed([text(query), ...termsOf(how)].filter(Boolean).join(' '), next, how?.sort === 'oldest'),

    // A list gives a gallery's title and cover alone: the rest is on each card's own page.
    detailsOf: (cards) => filled(cards, async ({ ref }) => {
      const { people, tags, counts, posted, rating, category } = derivedOf((await gallery(ref)).kept);
      return compact({ people, tags, counts, posted, rating, category });
    }),

    item: async (ref) => {
      const { kept } = await gallery(ref);
      return { ...(derivedOf(kept) as Item), extra: kept as Json };
    },

    // The reader's list: each page's original where the account is given it, else the full-size WebP.
    pages: async (ref) => {
      const html = (await h.fetch(`${HOME}/read/${refOf(ref)}`)).text ?? '';
      const encoded = /initReader\(\s*"([A-Za-z0-9+/=]+)"/.exec(html)?.[1];
      if (!encoded) return fail('changed', 'the reader has no page list');
      const list = readerList(encoded);
      if (!Array.isArray(list)) return fail('changed', 'the reader\'s list isn\'t a list');
      const pages = list.filter((e): e is Obj => isObj(e) && e.type === 'image').map((e): Page => {
        const picture = absolute(str(e.image_source) ?? str(e.image_fallback), HOME);
        return picture ? { picture } : fail('changed', 'a page has no picture');
      });
      return pages.length ? pages : fail('changed', 'the reader lists no page');
    },

    // Every page's thumbnail, on the gallery's own page.
    thumbs: async (ref) => {
      const { thumbs } = await gallery(ref);
      return { items: thumbs.map((picture, i) => ({ page: i + 1, picture })), next: null };
    },

    // The gallery as one file, for an account (the site's "Download"). `/zip/{id}` redirects to the file on the
    // downloads host under a pass of the account's own; signed out it sends the person to the sign-in page (a sign in
    // the manifest). The redirect is seen and not followed, so nothing of the file is asked here (and were the file
    // served at once, only its first byte); the answer is `/zip/{id}` itself, so the library's fetch, whenever it
    // comes, follows a pass of its own.
    archive: async (ref) => {
      const zip = `${HOME}/zip/${refOf(ref)}`;
      const answer = await h.fetch(zip, { see: [302, 303], headers: { range: 'bytes=0-0' }, as: 'bytes' });
      if (answer.status === 302 || answer.status === 303) {
        const to = URL.parse(answer.headers.location ?? '', zip);
        return to?.hostname === DOWNLOADS ? { url: zip } : fail('changed', 'the download leads somewhere unknown');
      }
      if (/^text\/html/i.test(answer.headers['content-type'] ?? '')) return fail('changed', 'the download answered a page, not a file');
      return { url: zip };
    },

    // Who is signed in: the name the site's menu shows in place of its "Login" link.
    account: async () => {
      const doc = parse((await h.fetch(`${HOME}/`)).text ?? '');
      const end = first(doc, '.navbar-end');
      if (!end) return fail('changed', 'the site\'s menu isn\'t as expected');
      if (first(end, 'a[href^="/login"]')) return null;
      const name = text(first(end, '.navbar-link')?.textContent);
      return name ? { name } : fail('changed', 'the site\'s menu names no one');
    },

    derive: (had) => {
      if (!isObj(had)) return null;
      const derived = derivedOf(had);
      return Object.keys(derived).length ? { ...derived, extra: had as Json } : null;
    },

    reads: (address): Read | null => {
      const url = URL.parse(address);
      if (!url || !/^(?:www\.)?hentainexus\.com$/i.test(url.hostname)) return null;
      // A gallery's page, its reader, and the reader at one of its pages.
      const m = /^\/(?:view|read)\/(\d+)(?:\/[^/]*)?\/?$/.exec(url.pathname);
      return m ? { ref: m[1]! } : null;
    },
  };
});
