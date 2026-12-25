// tools/scaffold.ts — a new package for an author to start from: a manifest whose every value still to give
// says so, a source whose required calls fail as `changed` until they're written, the reading of the site's own
// pages, an empty `cases/`, and the notes' headings. Nothing in it passes the schema, the lint or the tester until the author fills it in.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ID, SPEC } from './host.ts';
import { PLACEHOLDER } from './lint.ts';

const KINDS = ['works', 'series', 'both'] as const;
const fill = (what: string) => `${PLACEHOLDER}: ${what}`;

function manifestOf(id: string, kind: typeof KINDS[number], family: Record<string, unknown> | null, name?: string): Record<string, unknown> {
  const own = {
    spec: SPEC,
    id,
    name: fill('the site\'s name, as it is shown everywhere'),
    home: fill('the site\'s front page, an https address'),
    icon: fill('the site\'s own icon, at a lasting address; for a site with none, a small mark drawn as an SVG data: address'),
  };
  if (family) {
    return {
      ...own, family: name,
      ...(family.kind !== kind ? { kind } : {}),
      hosts: [fill('every host its requests reach, as "example.org" or a rule')],
      site: { [PLACEHOLDER]: `its own values for what differs from the family (families/${name}/family.json)` },
    };
  }
  const ref = { link: fill('the address of its page, as "{home}/g/{ref}"'), reads: [fill('the addresses that are its page')] };
  return {
    ...own,
    kind,
    adult: fill('true or false'),
    languages: [fill('the languages it serves works in, as "en"')],
    hosts: [fill('every host its requests reach, as "example.org" or a rule')],
    pace: { basis: { from: fill('published, reference, measured or default (traffic.md)') } },
    lists: [fill('its lists, as "latest" or { "id", "name" }')],
    refs: { item: ref, ...(kind === 'works' ? {} : { chapter: { ...ref, of: fill('its series\' ref, as "{ref}"') } }) },
    gives: [],
  };
}

function sourceOf(id: string, kind: typeof KINDS[number]): string {
  return `// ${id}: ${fill('what this source reads, in a line.')}
// Each call fails as \`changed\` until it's written (spec/calls.md). \`open\` is handed \`(h, site)\`: name them
// once a call needs them.
import { defineSource, fail } from '../../lib/index.ts';

export default defineSource(() => ({
  // list(kind, next, how?): one part of a list the manifest names, as { items, next }.
  list: async () => fail('changed', '${fill('list is not written yet')}'),
  // item(ref, kept?): the ${kind === 'works' ? 'work' : kind === 'series' ? 'series' : 'work or series'}, with everything its own answer carries.
  item: async () => fail('changed', '${fill('item is not written yet')}'),
${kind === 'works' ? '' : '  // chapters(ref, next, kept?) goes here where `item` doesn\'t carry a series\' chapters.\n'}  // pages(ref, kept?): one entry per page, in order.
  pages: async () => fail('changed', '${fill('pages is not written yet')}'),
  // derive(kept): the item again from what it kept, with no request.
  derive: () => fail('changed', '${fill('derive is not written yet')}'),
}));
`;
}

const captureOf = (id: string) => `// ${id}: ${fill('what the site\'s own reader and lists look like, in a line.')}
// Read as a person browses the site in their own browser (spec/capture.md). For a site with no web pages
// people read on, delete this file and mark S11.1 and S11.2 in the manifest's \`na\`.
import { defineCapture } from '../../lib/index.ts';

export default defineCapture(() => ({
  pictures: '${fill('the page pictures of its reader, as a CSS selector')}',
  // page(img): the page's number, from 1, or what only that page's picture holds.
  page: () => null,
  // listed(): the ref and title of each gallery the page lists, null on a page that isn't a list.
  listed: () => null,
}));
`;

// Every order and filter the site's own search and lists offer, each by what the source has of it (spec/calls.md, S3.4).
const OPTIONS = {
  seen: [fill('the address of each page of the site its orders and filters were read from')],
  orders: { [fill('an order, by its name on the site')]: fill('the id of the manifest\'s sort for it, or { "left": "why it is left out" }') },
  filters: { [fill('a filter, by its name on the site')]: fill('the id of the manifest\'s filter for it, or { "left": "why it is left out" }') },
  choices: { [fill('a filter whose options are the site\'s own words: type, category, language, genre, theme, status…')]: { count: fill('how many the site has, counted where it lists them all'), at: fill('that address'), left: { [fill('one the source leaves out, by its name there')]: fill('why') } } },
  listings: { [fill('a list or ranking the site shows a visitor, by its name there: its front page\'s, each "Front page: …", its menus\', a "top" page\'s, each window of time')]: fill('the id of the manifest\'s list or order for it, or { "left": "why it is left out", "because": "own, other, chance, filter or unnamed" }') },
  words: { [fill('what the search box understands beside plain words, as it is typed: "-word", "uploader:"')]: fill('the manifest\'s filter, tags, people or languages for it, "typed" where the person types it, or { "left": "why" }; where it takes plain words alone, the whole is { "left": "what was read to know it" }') },
  reader: { [fill('a way the site\'s reader shows pages, by its name there: a strip, page by page, a volume')]: fill('the case of cases/pages/ that shows it') },
  fields: { [fill('a detail of the model the source doesn\'t give (spec/package.md, options.json), several by commas')]: fill('what was opened to know the site doesn\'t say it') },
  versions: fill('how the site gives a title\'s other versions: "item", "chapters", or { "left": "what was opened to know it has none" }'),
  quality: { [fill('a quality its pictures come in, by its name on the site')]: fill('the id of the option of the setting `quality` for it, or { "left": "why it is left out" }; where there is one alone, the whole is { "left": "what was opened to know it" }') },
  api: {
    docs: [fill('the address of the API\'s documentation, read whole; where there is none, { "left": "where it was looked for" }')],
    client: [fill('where there is no documentation: the address of a script of the site\'s own that names its requests, read with `ask`')],
    requests: { [fill('a request, by its name there')]: fill('the source\'s call that makes it, or { "left": "why it is left out" }') },
    several: fill('the request that answers several items at once, or { "left": "why there is none" }'),
    file: fill('the request that gives a whole work as one file, or { "left": "why there is none" }'),
    key: fill('what a key or a sign-in adds, or { "left": "why the source has none" }'),
  },
};

const NOTES = (id: string) => `# ${id}

What was learned about the site while writing this source.

## References

Each reference the source was researched from, one to an item, with its address.

- ${fill('a reference\'s name: its https address')}

## What's odd

- ${fill('what about the site is odd, and how the source deals with it')}
`;

/**
 * Writes `packages/<id>/` under `root` and answers the files written, from `root`. Refuses an id that isn't
 * valid, a package that's there already, and a family that isn't. A `NOTES.md` written while researching is
 * kept as it is.
 */
export function scaffold(root: string, id: string, o: { kind: 'works' | 'series' | 'both'; family?: string }): string[] {
  if (!ID.test(id)) throw new Error(`"${id}" isn't an id: it fits ${ID}`);
  if (!KINDS.includes(o.kind)) throw new Error(`"${String(o.kind)}" isn't a kind: works, series or both`);
  let family: Record<string, unknown> | null = null;
  if (o.family !== undefined) {
    const file = join(root, 'families', o.family, 'family.json');
    if (!ID.test(o.family) || !existsSync(file)) throw new Error(`there is no family "${o.family}"`);
    family = JSON.parse(readFileSync(file, 'utf8')) as Record<string, unknown>;
  }
  const dir = join(root, 'packages', id);
  const there = existsSync(dir) ? readdirSync(dir) : [];
  if (there.some((name) => name !== 'NOTES.md')) throw new Error(`packages/${id} is there already`);

  const written: string[] = [];
  const write = (name: string, text: string) => {
    writeFileSync(join(dir, name), text);
    written.push(`packages/${id}/${name}`);
  };
  mkdirSync(join(dir, 'cases'), { recursive: true });
  write('manifest.json', `${JSON.stringify(manifestOf(id, o.kind, family, o.family), null, 2)}\n`);
  write('options.json', `${JSON.stringify(OPTIONS, null, 2)}\n`);
  if (!family) {
    write('source.ts', sourceOf(id, o.kind));
    write('capture.ts', captureOf(id));
  }
  written.push(`packages/${id}/cases/`);
  if (!there.includes('NOTES.md')) write('NOTES.md', NOTES(id));
  return written;
}
