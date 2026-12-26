# The package

Points **S1** (the package), **S9** (continuity) and **S10** (families).

## What a package is

One folder, `packages/<id>/`, written by an author:

| File | What it is | Needed |
|---|---|---|
| `manifest.json` | Everything that can be said as data. Strict JSON, so a host and the tester read it without running code | always |
| `source.ts` | The site's own parsing: one module, written against what it's handed and the helpers ([calls.md](calls.md)) | always, bar a site of a family |
| `site.ts` | For a site of a family: the few calls it must replace (Families) | only where data can't say it |
| `page.ts` | Functions that run inside the site's own page ([requests.md](requests.md), Site pages) | only for a source that declares `pages` with `run` |
| `capture.ts` | What the site's own pages show, as a person browses them ([capture.md](capture.md)) | wherever the site has a reader or lists worth reading |
| `cases/` | The source's own cases ([tester.md](tester.md)) | always |
| `options.json` | Everything the site offers, each by what the source has of it: orders, filters, lists, the search box's words, details, the reader's ways, versions, qualities, its API's requests (below) | always |
| `NOTES.md` | What was learned about the site: the references read, with their addresses, and what's odd | always |
| `live.json` | The record of the last run against the real site ([tester.md](tester.md)) | before its first release |

**`options.json`** is for `check` alone, and isn't published. Its orders and filters are written from the
site's own search page and lists, opened and read, not from its API's documentation, which often takes
fewer. Its `api` is written from that documentation, read whole:

```json
{
  "seen": ["https://example.org/search"],
  "orders": { "Most viewed": "popular", "Random": { "left": "it has no parts that move on" } },
  "filters": { "Genres": "genre", "Author": "people", "Uploader": { "left": "why" } },
  "lists": { "featured": "why the site's search can't be in this list's order" },
  "choices": { "genre": { "count": 38, "at": "https://example.org/genres", "left": { "AI Art": "the site's own count of it is 0" } } },
  "listings": { "Front page: Trending": "trending", "Top 100: all time": "top-all", "Random": { "left": "why", "because": "chance" } },
  "tags": { "count": 5400, "at": "https://example.org/tags" },
  "words": { "-word": "exclude", "\"a phrase\"": "typed", "uploader:": "uploader" },
  "reader": { "Strip": "reader", "Page by page": "reader-paged", "A volume": "reader-volume" },
  "fields": { "description, uploader": "a title's page and the API's answer say neither (https://example.org/work/12)" },
  "versions": "item",
  "quality": { "Original": "original", "Optimized": "optimized" },
  "api": {
    "docs": ["https://example.org/api/docs"],
    "requests": {
      "GET /works": "list",
      "GET /works?ids=": "detailsOf",
      "POST /works/{id}/download": "archive",
      "GET /works/{id}/comments": { "left": "why" }
    },
    "several": "GET /works?ids=",
    "file": "POST /works/{id}/download",
    "key": "the file, and twice the requests a minute"
  }
}
```

Each is named as the site names it, with the id of the manifest's sort or filter (or `tags`,
`people`, `languages` of its `search`, or `setting:<id>`). `lists` is for a list that isn't an order
of the search too. `check` fails what's missing on either side (S3.4).

`listings` is every list and ranking the site shows a visitor (S3.1), by its name there: its front page's parts, its
menus', a "top" or "popular" page's, each window of time by itself. Each is the manifest's list or the search's order
that is it, or `{ "left": …, "because": … }`, `because` one of these and nothing else:

| `because` | The list |
|---|---|
| `own` | is an account's own, members make it, or it is made for each visitor of what they read |
| `other` | holds no title whose pages are pictures: people, names of tags, files, novels |
| `chance` | is titles by chance |
| `filter` | is what a filter of the source gives |
| `unnamed` | is covers the site picks itself (its banners), under no heading and with no page of their own |

One that is none of them is owed, however it is made: a list the staff pick by hand, one that changes with the season, one
whose request only the site's own scripts name (`read` writes down what they asked for). A list the manifest has is one of
the `listings`. One the search has no order for has a page case that shows it (`list`, [capture.md](capture.md)): `live` asks
the source for it and opens the site's page in the same run, and most of its first ten titles have to be there, in that order.

What the front page shows is named so, "Front page: Popular Now", each part of it, or "Front page" alone and left out where it lists no title. Each
one that is the source's is held against the front page itself: a page case at the site's home address, with `list` and, where the page shows
several, `within`. A row that shows some of a page of its own, in another order, has that page's path in its name, "Front page: Recommended
(/titles/recommended)", and is held against that page. A name says nothing sure: "Popular Now" was taken for the search's "popular today", and was another five titles.

`unshown` is each list no page of the source's own site shows, by its id, with where it is shown instead (a sister site's
toplists, by their address) or what was opened: nothing can be held against it.

`tags` is how many tags the site has, or more than how many (`count`), and the address that lists them (`at`): for a source
whose `exclude` is typed. With 200 or fewer they're ticked instead (S3.4).

`choices` is how many choices the site itself has of each filter, and each group of tags, whose options are its own words (S3.4): `type`, `category`, `language`,
`original`, `genre`, `theme`, `format`, `warning`, `demographic`, `status`. `count` is counted where the site lists them all (`at`): an address of its API
that answers its tags, its languages, or the page whose control shows every one. Never from the options written, nor from a reference. `left` is each
the source leaves out, by its name there, with the reason (a language no title is found in). The filter's options (its own `any` or `all` aside) and those left out
make up the count, or `check` fails. The longest list the site gives anywhere is the one counted: a control may show five of
the forty its own scripts ask for (`/tags`, and `/tags?all=true`). A recorded title with a genre, theme, format, warning or demographic that is neither an option
nor left out shows the count was short, and fails.

`single` is each filter of the kind `one` among `rating`, `type`, `category`, `language`, `original`, `demographic` and `status`, by its id, with what
showed that the site can't be asked for several (S3.4): two asked at once, and the answer. Every other of these is a `many`.
So is each `number` among `year`, `chapters`, `pages` and `favourites`, with what showed that both ends can't be asked for: every other is a `range`.

`words` is what the site's search box understands beside plain words (S3.4), as a person types it there: a word left
out, a phrase, a person who uploaded, a field by its name. It's read from the search's own help page. Each is the
manifest's filter for it, or `tags`, `people` or `languages`; `typed` where it reaches the site as the person types it and
no control is worth having; or `{ "left": … }`. A field that is a number or a day (pages, favourites, the score, when it was posted) is
always worth one, and `typed` fails for it: `pages`, `favourites`, `stars`, `posted`. Where the box takes plain words alone the whole is `{ "left": … }`.

`reader` is each way the site's own reader shows pages (S11.1): a strip, page by page, a volume. Each has other
elements, so each names the case of `cases/pages/` that shows it.

`fields` is each detail of the model the source doesn't give (S2.13), several by commas where one reason holds, with
what was opened to know the site doesn't say it. A detail in `gives` isn't here, and one in neither fails. The details
a source answers for, volumes, locks and thumbnails having points of their own (one that `defaults` says for the whole site, its
language, rating or direction, needs no answer):

| Of | Details |
|---|---|
| every source | `altTitles` `description` `cover` `people` `tags` `category` `rating` `original` `updated` `direction` `links` `related` `stats.score` `stats.votes` `stats.favourites` `stats.views` |
| works | `language` `posted` `uploader` `counts.pages` `pageHints` |
| series | `languages` `status` `years` `schedule` `counts.chapters` `chapter.number` `chapter.title` `chapter.posted` `chapter.groups` `chapter.language` `chapter.volume` `chapter.pages` `chapter.thumbnail` |

`languages`, `{ "left": …, "titles": […] }`, is only for a site that names a language on a title with no chapter in it to be had:
what showed that, and the refs of the titles it was seen on (S2.5). It excuses those titles alone.

`unfound` is each point the site may well have an example of, by its id, where none was found: what was looked through. The
point then reads `n/a`, "no example was found", and never that the site has none ([tester.md](tester.md), Verdicts).

`versions` is how the site gives a title's other versions (S2.12), by the call that tells them: `item` where each is
a work of its own the title's page links, `chapters` where a series' chapters come in several languages or by several
groups. `{ "left": … }` says what was opened to know it has none.

`quality` is each quality the site gives its pictures in (S6.4: another size or another compression; one picture in two formats of one size is no choice,
and the format the library's kept galleries have stays), by its name there, with the option of the setting
`quality` that is it, or `{ "left": … }`. For a site with one alone, the whole is `{ "left": … }`: what was opened to
know it (the reader and its settings, a gallery's download page, the API).

`api` is what the site's API can do for a source (S3.16):

- `docs`: its documentation's addresses. Where the site publishes none, `{ "left": … }` says where it was
  looked for.
- `client`, where there is no documentation: the addresses of the site's own scripts the requests below were read in. A site's
  client names every request it makes, those no page showed among them. `{ "left": … }` says why it has none to read.
- `requests`: every request that reads something, by its name there, with the source's call that makes it or why
  it's left out. Requests that only write, or are for the site's staff, may be one entry together. A site with no API
  names the pages it reads.
- `several` and `file`: the request that answers several items at once, and the one that gives a whole work as one
  file, by their names in `requests`; `key`: what a key or a sign-in adds, where the manifest declares `auth`.
  Each is `{ "left": … }` where there is none, with what was read to know it.

**Code is written in TypeScript,** against the library's own types: the model, the manifest and
the handles are the same declarations the library reads answers with. So a source that answers
the wrong shape fails the type check, before anything runs. Only what Node can run as it stands
is used (no `enum`, no `namespace`), and an import names its file in full: `'../../lib/index.ts'`.

What reaches a host is **the published package**, made by the release job alone
([tester.md](tester.md)), and it holds JavaScript: the manifest with a few fields the job
computes, `source.js` (the source's module bundled with the helpers it uses and its family's
code, its types taken out), `page.js` (`page.ts`, the same way: one script that leaves its
functions in a single object, listed in the index with its hash where a site page has `run`),
`capture.js` (`capture.ts` and the source's own module, the same way, where the package has one; `capture.ts` itself
imports nothing of `source.ts`: a line both need is written in each),
and `report.json`.

`source.js` is one plain script, not a module: run in a frame, it leaves the source's `open` at
`source`. So every host loads it the same way, as text written into the frame's own page, with no
address to fetch it from and nothing to import.

- **S1.1** The manifest fits the schema below: every needed field present, each of the right
  shape, and no field the schema doesn't know.
- **S1.2** The package holds only the files named above, `source.ts` is one module whose
  default export is `open` ([calls.md](calls.md)), and every code file passes the type check.
- **S1.3** `source.ts`, `site.ts`, `page.ts` and `capture.ts` pass the lint: no `fetch` or other way to send a
  request, no timers, no storage, no API of a host, no dynamic `import`, and no evaluating of text
  (`eval`, `new Function`). One reading is `page.ts`'s alone: in the site's page it may read the
  site's own `localStorage` and `sessionStorage` (`getItem`, `key`, `length`), to hand back a value
  the site keeps there, such as a token its check left. It never writes them, and the source
  itself reads no storage at all: reading what the site keeps is the site's state, not the
  source keeping anything. `capture.ts` reads the page's elements and address, and besides the
  above sends no message and listens to nothing.
- **S1.4** A source keeps nothing between calls. Each call gives the same answer in a fresh frame
  as in a used one, a moment later too. A time written as how long ago ("2 days ago") is counted back from the clock
  brought down to the hour (`now`, of the helper `seconds`), or the same page answers another second each time.
- **S1.5** `NOTES.md` names each reference the source was researched from, with its address.

## The manifest

Types are written as TypeScript. These few are used in every file:

```ts
type Json        = null | boolean | number | string | Json[] | { [key: string]: Json };
type Lang        = string;        // a BCP 47 code: 'en', 'ja', 'ja-Latn', 'zh-Hans'
type Address     = string;        // an absolute https address
type HostPattern = string;        // Hosts, below
type Weekday     = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';
interface Named  { name: string; names?: Record<Lang, string> }
//  `name` is in English or in Latin letters. `names` is for the languages that write it otherwise.
```

The manifest:

```ts
interface Manifest {
  // Identity
  spec: string;                    // the spec it was written against: "1.0"
  id: string;                      // its key, for ever
  name: string;                    // shown everywhere, readable in every language
  names?: Record<Lang, string>;
  home: Address;                   // the site's front page
  icon?: Address;                  // the site's own icon, at a lasting address; for a site with none, a small mark drawn
                                   // for the package, as an SVG in base64 (`data:image/svg+xml;base64,…`). Shown beside the source's name
  kind: 'works' | 'series' | 'both';
  adult: boolean;                  // for Safe Mode
  languages: Lang[];               // the languages it serves works in
  family?: string;                 // a site of a family: the family's id
  site?: Record<string, Json>;     // …and its own values for that family

  // Requests (requests.md, traffic.md)
  hosts: (HostPattern | HostRule)[];
  signs?: Sign[];
  pace: Pace;
  buckets?: Bucket[];
  shares?: string;
  rates?: Rates;
  pages?: SitePage[];

  // What it answers (calls.md, model.md)
  lists: List[];
  search?: Search;
  filters?: Filter[];
  layout?: string[][];             // the filters' rows, by their ids: one in a row, or two side by side (spec 1.2)
  details?: 'inline' | 'apart' | 'each';   // how a card's details come (calls.md); 'each' from spec 1.1 on
  refs: { item: RefRule; chapter?: RefRule };
  defaults?: Defaults;
  words?: Words;                   // the categories and ratings it adds to the app's own
  gives: string[];                 // the model's fields the site gives

  // The person (requests.md)
  auth?: Auth;
  settings?: Setting[];

  // Bookkeeping
  continuity?: Continuity;
  na?: Record<string, { reason: string; evidence: string }>;   // by point id
}
```

Each group's types are in the file that owns its rules. The ones that belong here:

```ts
type List = string | (Named & { id: string });
//  A string is a kind the app has a word for: 'popular', 'latest', 'ongoing', 'completed', 'new'.
//  Anything else is a list the site names itself, shown by that name.

interface Search {
  tags?: TagKind[];                // kinds of tag its search finds by, in the same one request
  people?: Role[];                 // the roles a person is found by, the same way
  languages?: Lang[];              // the languages a work is found in, the same way
  sorts?: List[];                  // its orders, the first the one the site uses by itself
}

interface Filter extends Partial<Named> {
  id: string;
  kind: 'one' | 'many' | 'toggle' | 'text' | 'number' | 'date' | 'range' | 'words' | 'tags';   // the last five from spec 1.2
  on?: string[];                   // 'search' and list ids. None: the search's
  options?: Option[];              // for 'one' and 'many'
  default?: Json;                  // for 'one', 'many', 'toggle' and 'text'
  // from spec 1.2
  look?: 'segments' | 'search';    // 'one' as a row of buttons; 'one' or 'many' as a box to search
  columns?: number;                // of options to tick, the most on a line: 1 to 6
  of?: 'number' | 'year' | 'date'; // what a range is of, always said there; a number is one of the first two
  min?: number; max?: number;      // the least and the most the site takes, of a number or a range of them
  groups?: (Named & { id: string; options: Option[] })[];   // a tags filter's options, by the kind of tag; no id twice in all of them
  exclude?: true;                  // a tags filter's: a tag can be left out too
  match?: ('all' | 'any')[];       // the ways it joins several tags chosen, its usual one first
  matchOut?: ('all' | 'any')[];    // the ways it takes several left out: a title with any of them goes, or only one with all
}
type Option = string | (Named & { id: string; hint?: string });   // an id is one word, as every id; `hint`: what it is, in a line under its name

interface Defaults {               // true of everything the source has, and only that
  category?: Category;
  rating?: Rating;
  language?: Lang;
  original?: Lang;
  direction?: 'rtl' | 'ltr' | 'vertical';
  title?: Lang;                    // the language of a title given as plain text
}
```

```ts
type Word = Named & { id: string };   // the word its answers carry, and the name to show for it
interface Words {
  category?: Word[];
  rating?: Word[];                 // in order, mildest first
}
```

- **`words` is how the lists of categories and ratings grow.** The app ships a few of each
  ([model.md](model.md)) and none that an app store would object to. A source that gives another
  declares it here, and the app knows the word from then on, by the name the source gave. So the
  app's own code carries no word its sources didn't bring.
  - A word is the spec's: its spelling and its name are in the model's list of words a source
    may declare, so two sources never name one thing two ways.
  - A rating a source declares ranks above every rating the app ships, and the declared ones
    rank in the order written. So the app can hide it without knowing the word.
- **`gives` names fields of the model:** an item's by their names (`cover`, `tags`, `people`,
  …), the counts and the stats one by one (`counts.pages`, `stats.score`), and a chapter's as
  `chapter.number`, `chapter.posted` and so on (`chapters` too, where the item carries them). `ref`, `title` and `extra` are never listed.

- **An id of the source's own** (a list's, a filter's, an option's, a setting's, a page's, a
  route's) is one word: lower case letters, digits, `-` and `_`, starting with a letter, at most
  40 characters. A site's own value written with an underscore (`on_hiatus`) is one word, and an
  option takes it as it is.

- **`adult` says the site as a whole is for adults:** most of what it lists is. A site of mixed
  content says `false` and gives each item its `rating`, and the rating is what hides an item.

- **S1.6** `id` is the package's folder name, fits `^[a-z0-9][a-z0-9.-]{1,62}$`, and never
  changes once released.
- **S1.7** `defaults` holds only values of the model, and an item's own value replaces a default.
  A default is a declaration about the whole site, never a guess about one item. A site for adults that rates no title has the
  `rating` it is as a whole (`pornographic`), though a few of its titles are milder.
- **S1.8** `gives` is exactly the set of model fields the source's cases fill. A field declared
  and never filled fails, and so does a field filled and not declared.
- **S1.9** Every point marked "not applicable" is in `na` with a reason and its evidence: the
  address or the reference that shows the site lacks the thing. A reader can open it: an address, a case, or a
  file of this repository, never a working note.
- **S1.16** A category or a rating outside the app's own is declared in `words`, by the spec's
  spelling and name for it.
- **S1.17** It has an `icon`: the site's own, or for a site with none the mark drawn for the package. The app asks for it
  by its address alone, with no cookies, and follows no redirect: one behind a check or led elsewhere never shows, so
  that site's is drawn. `live` asks for it that way.

A filter and an order are owed only where the site serves the filtered answer in the same single
request as the list or search itself, or where the answer already fetched carries what it filters
by. Their kinds, values and defaults are today's:

A filter is the search's, or `on` the lists it names, with `search` among them wherever the site's search takes it too.
A list offers every filter of the search beside its own: one chosen that the list hasn't makes it the search of nothing
with all that is chosen. A list with a filter the search hasn't offers its own alone, as the two can't be asked together, so
that hides the rest there: only where the site's search truly can't take it.

| `kind` | The control | Its value | Its default |
|---|---|---|---|
| `one` | one of `options`: a drop-down, or its `look` | an option's id | the first option, unless `default` names one |
| `many` | any of `options`: boxes to tick, or its `look` | the ids chosen, in their order | none |
| `toggle` | on or off | `true` or `false` | `false` |
| `text` | words, in the site's own terms | the words, trimmed | `''` |
| `number` | a number: at least so many, or with `of: "year"` that year | a number between `min` and `max` | none |
| `date` | a day, its name saying which side of it | `'2025-01-31'` | none |
| `range` | two of them: at least and at most, or from and to | `{ from?, to? }`, both counted in, numbers or days | none |
| `words` | words typed one by one, the library's tags suggested | the words, a list. In `exclude` one may name its kind (`female:glasses`); alone (`glasses`) it leaves out that tag of every kind, never a word of a title | none |
| `tags` | every tag in `groups`, each to have or (`exclude`) to leave out, found by typing too | `{ in?, out?, match?, matchOut? }`: options' ids, and how several join where the person chose another way than the first | none |

What is at its default isn't handed over at all, so a source reads what is there and needs no word for "any" but in a `one`.
Days are in UTC.

**Every source gives its filters in one order, by the same ids and of the same kinds** (S3.4), whatever the site calls them or
how it asks: what a person decides first comes first, then what narrows less or is used less. `check` holds the manifest to it.

| | In this order | What they are |
|---|---|---|
| 1. What it is | `rating`, `type`, `category`, `collection` | the content rating (or adult content, yes or no); manga, manhwa…; doujinshi, artist CG…; a part of the site (a `hint` says what each holds) |
| 2. Its language | `language`, `original` | what it can be read in; what it was made in |
| 3. What it's about | `tags`, `demographic`, `exclude` | its tags to tick, its groups the kinds the site has: genre, theme, format (long strip, anthology, oneshot…), warning (gore, violence); who it was drawn for, only where the site asks that apart from its genres (else it is a group of `tags`); tags left out, typed: where the site has over 200, or has more than the options name |
| 4. When | `status`, `year`, `posted` | ongoing, completed…; the years it's from, or the one; when it was posted, a range of days |
| 5. How long | `chapters`, `pages` | a range; a number where the site takes the least alone |
| 6. How it's liked | `stars`, `favourites`, `hot` | the least score; at least so many favourites; what is read most now |
| 7. Who posted it | `uploader` | by name |
| 8. What else it has or lacks | `only`, `hide` | boxes to tick: show only those that… (expunged, with a torrent), leave out those that… (duplicates); and any filter this table doesn't name |
| 9. The account's own settings | `lift` | boxes to tick: which of the filters a person set on the site don't count here (its language, uploader, tags) |

**The control follows the question, not the site's markup**, so the same thing is asked the same way in every source:

- **Boxes under one name, or that answer one question, are one filter of the kind `many`:** its name is the question
  ("Show only", "Disable custom filters for"), its options the boxes, each by the site's own word and no longer ("Language", not
  "Lift my own language filter on the site"). Never a `toggle` for each: `check` refuses more than one.
- **A `toggle` is one box that stands alone:** no other answers its question.
- **A choice that shuts out the others is `one`,** a drop-down on the site or not. With seven short options or fewer it is a row
  of buttons (`look: "segments"`); where they don't fit, on a phone, the library makes it a drop-down by itself.
- **A tag is one box, never two.** One that can be left out has `exclude: true`: a press has it, another leaves it out. How several
  join is `match` and `matchOut`, only with the ways the site truly has, **across all the groups**: a site that takes "any" of
  its genres and "any" of its themes and joins the two by "and" has no `any` of the filter. `check` holds the answers to it.
- **Names by the dozen are found by typing:** more than 20 options in a `one` or a `many` (languages) take `look: "search"`. Tags need no such look: their box has one.
- **Two ends of one measure are one `range`,** never a filter each, and never typed as words. A site's own steps ("50+ pages") are
  a range too, where its request takes any number. A site that takes one end alone still gives both: a list with the newest first starts at
  the later day and stops (`next: null`) at the first title before the earlier one.
- **A range answers any two ends a person gives.** Many sites refuse some (two close together, a most under 10) and say nothing was
  found. Try them: ends at most 20 apart, the least and the most there can be. Where one is refused, ask the site for wider and leave out
  what doesn't fit by the number its card says. `check` wants a case with both ends close together that finds something (`pages.narrow`).
- **A search that takes languages has the filter `language`** (`check` refuses one without). Its options' ids are the site's own words or the model's codes, as
  the source likes: `search.languages` has the codes. A person reaches `search.languages` only by pressing
  a language on a title. Where both name one, a title in any of them is answered.
- **A name says the thing alone** ("Pages", "Posted", "Leave out tags"): never how to type it, nor "at least", which the control says.

**The window is laid out by the source** (`layout`), so a site's filters look as its people know them: a list of rows, each a
filter's id or two of them side by side.

- The rows come in the table's order, by the first filter of each. The second is whichever goes well beside it.
- Two stand together where both are short: ranges, a number, a day, words, a box to search, a row of up to five buttons, up to four
  boxes to tick. Tags and a longer list have a row of their own.
- `columns` is how many boxes stand on a line, for a list the site is known by (ten categories in two lines of five), or one that comes out
  even: four statuses by four. None: four, five for tags. The library puts fewer on a line where the words don't fit.
- `layout` and `columns` are all a source says of the look. The type, the colours and the controls are the library's.

A filter takes the id the table has for what it does, though the site calls it something else (its name says the site's word).
One it has none for takes an id of its own, and stands at the end of the eighth. A filter's options come as a person looks through them: a scale
from its mild end (`safe` first), a long list of names by the alphabet, languages and categories the most common first, and
"none" or "other" last.

### What the release job adds

The published manifest carries these too. An author never writes them:

| Field | What it is |
|---|---|
| `version` | `1` for the first release under the spec's major, then `1.1`, `1.2`, … each time its files differ from the last published ones: every fix or addition is a `.x`. The next major (`2`) is the spec's own, for every source at once. The release job counts it, so no one forgets to raise it, and packing again after a helper changes raises it by itself. (The first packages say it as a whole number, `1`.) |
| `calls` | The calls `source.ts` has, read from the module, so a host knows them without running it |
| `needs` | What it asks of a host beyond requests: `page` where it declares `pages`; `check`, a host whose site pages pass the site's check, where one of them says `check` (Site pages) |
| `sourceHash` | SHA-256 over the authored files, by which the live record is matched to the code it ran against |

A host reads a published manifest with the library's check for one: these four fields, each of
its kind, and the rest held to the schema an author's manifest is. A manifest in a working folder
is its author's, and has none of the four.

## Hosts

`hosts` lists every host the source's requests reach, and the host of each address the manifest
itself names (S1.11). An entry is a pattern, or a rule that
carries a pattern with what requests to it need ([requests.md](requests.md)).

A **host pattern**:

- is a host name in lower case: `api.example.org`;
- may start with `*.` for one or more whole labels in front: `*.example.org` fits
  `a.example.org` and `a.b.example.org`, and never `example.org` itself;
- may hold one `*` inside a label for any run of letters, digits and hyphens, an empty run
  included: `img*.example.org` fits `img.example.org` and `img12.example.org`;
- writes its last two labels in full, so a pattern never covers a domain someone else can
  register;
- bar one `#`, for a site that spreads its servers over numbered domains: in the label before the
  last, beside at least three letters of that label written in full, it stands for a number of
  one to three digits. `*.cdn#.net` fits `a.cdn1.net` and `a.cdn27.net`, never `a.cdn.net` or
  `a.cdnx.net`. A numbered domain the site hasn't taken could be someone else's, so a `#` is
  declared only where the site's own answers show two or more of its numbers;
- may end with a port, `:8443`, or `:*` for any. With none it's 443 alone.

Requests are `https` only.

- **S1.10** Every request a source makes goes to a host its manifest declares, the hosts an
  answer names (a picture server handed out per request) included.
- **S1.11** Each pattern writes its last two labels in full (bar one `#`), and every address the
  manifest itself names (`home`, `icon`, a page's `url`, `auth.page`, a sign's `page`) is on a
  declared host.

A host an answer names and no pattern covers is refused by the gate (L1.1), so S1.10 fails where
it matters: in `live`, which records every host a request reached.

## Refs

A source names each item and each chapter with a **ref**: a string of its own, opaque to everyone
else. Identity in the library is the pair (the source's `id`, the ref).

```ts
interface RefRule {
  shape?: string;      // the ref's parts, where it has some: "{title}~{chapter}"
  of?: string;         // a chapter's: its series' ref, made of those parts: "{title}"
  link?: string;       // the address of its own page at the site, as a template
  reads?: string[];    // patterns of the addresses that are its page
  short?: string;      // its short id, as a template. Left out: the ref itself
}
```

- **Templates and patterns** are text with holes, `{name}`. A hole's name is `ref`, a part named
  in `shape`, `home` (the manifest's, with no slash at the end), or a name of the source's own.
  - A hole fits one path segment or one parameter's value. `{name:8}` takes the first 8
    characters.
  - Where a segment holds several holes, each but the last stops at the first text that follows
    it: `{ref}-{slug}` reads `ab12-some-title` as `ab12` and `some-title`. Where the first part
    may itself hold that text, `reads` is written in code.
  - A name of the source's own (say `{token}`) is something the site needs beside the ref.
    `reads` takes it from the address and it travels with the ref as **kept** ([calls.md](calls.md));
    `link` fills it in from there.
  - A pattern fits whatever the scheme, a leading `www.`, a slash at the end, the fragment and
    any parameter it doesn't name.
- **A chapter's address opens its series.** `refs.chapter.reads` fits a chapter's page, and `of`
  says which series it belongs to, so a pasted chapter link opens that series' item.
- **The short id** is what's shown wherever an id is shown. It's read from the ref alone, with no
  request, and it's only shown: identity is always the ref.
- **Where a template can't say it,** `source.ts` exports `link(ref, kept)`, `reads(address)` or
  `shortId(ref)` in its place: plain functions that make no request ([calls.md](calls.md)).

Points:

- **S1.12** One lasting ref per item. An item reached by several refs answers its lasting one,
  and answers the same when asked by it. Where the site itself gives an item another id later, an
  item asked with what a gallery kept answers the ref that gallery is kept under (S9.2).
- **S1.13** A ref is the site's own id for the thing: at most 128 characters, starting with a
  letter or a digit, of letters, digits and `. _ ~ : -`. It's never an address, never holds
  anything that changes (a page number, a token that expires, a server's name), and is never 13
  or more digits alone, which is the app's own id space. (An existing source's refs stay as they
  are: S9.2.)
- **S1.14** Every ref has a short id of at most 24 characters from `[A-Za-z0-9_-]`, never an
  address. Where the site's id is longer, the short id is its first 8 characters. (A name in an address is an id like any
  other, whole up to 24: code says so, `shortId`, where a template can't.)
- **S1.15** A source whose items have addresses of their own gives `link` and `reads`.
  `reads(link(ref))` is `ref`, for every ref, and `link` answers an address a person can open.

## Families

Many sites run the same software. A **family** is one `source.ts` and one set of cases for every
site on it: `families/<family>/`, with a `family.json` holding the manifest fields its sites
share.

- **A site of a family is a manifest.** It names its `family` and gives what's its own: `id`,
  `name`, `home`, `hosts`, and `site`, its values for what differs (a list's path, a label's
  selector).
  - Its other fields come from `family.json`. A field the site's manifest writes replaces the
    family's whole; only `site` is joined key by key.
  - The family's templates may use `{home}`, so a link or a page's address needs nothing written
    per site.
- **Each site is still a source of its own:** its own id, pace, settings, report and published
  package. The release job packs the family's code into each.
- **Where data can't say it, a small `site.ts`:** its default export is a function like `open`,
  handed the family's own calls as a third argument, and it answers only the calls it replaces.
  It's held to the same lint and the same tester.
- **The family's code is each site's own:** the lint of a site (and its `check`) reads its
  family's folder too, and `lint <family>` reads that folder alone.
- **Cases:** the family's cases (`families/<family>/cases/`) run for each of its sites, with that
  site's values put in.
  - A family's case says its call and its arguments (and `proves`, `signedIn`, `settings`). In
    any text of its arguments `{home}` is the site's home, with no slash at its end, and
    `{site.<name>}` a value of its `site`; a text that is one such hole alone takes the value as
    it is. So a link, a pasted address or a kept record is written once for every site.
  - What a case asks and gives is each site's, since a site's recordings and answers are its
    own. `record <site>` writes the site's record of a family's case into the site's `cases/`,
    under the same name, and replay runs that. A site's record may add `signedIn`, where the
    site needs a sign-in the family doesn't. On a site that shows nothing signed out (`auth.unlocks` has `all`)
    each runs signed in by itself, but one that proves the site says so (S7.4).
  - A family's case not yet recorded for a site is left out of its replay and its `live`, and
    waits to be recorded.
  - A site has cases of its own besides, for what only it has (its own galleries, its account).

Points:

- **S10.1** A site of a family is a manifest, plus a `site.ts` only for calls its values can't
  express: never a `source.ts` of its own, and never a `site.ts` that replaces every call. The
  report counts the calls a site replaces (`replaces`), read from `site.ts` as written: the keys
  of the object its function answers.
- **S10.2** The family's cases pass for the site with its own values: each is recorded for the
  site, asks what the family's asks with the site's values put in, and passes.
- **S10.3** The site passes `live` by itself: its own run against its own site, whose live record
  carries the point. A family's pass proves nothing about a site.

## Continuity

People have galleries from the sources that exist today. A source that replaces one must find
them, and never make them a second time.

```ts
interface Continuity {
  pageKey?: string;    // the template of its stored pages' keys, where it isn't the library's
  moves?: boolean;     // it has `moved(ref, kept)` for refs kept under an older form
}
```

- **The stored page key** is how a stored page is found again and skipped. The library's own is
  `{id}://{ref}/{n}.{ext}`, where a ref with a `shape` is written as its parts in order, with a
  slash between them. An existing
  source declares the template its galleries already use. A key always ends `/{n}.{ext}`: the
  page's number in its work or chapter, and the picture's real type.
  - Where today's key holds something that isn't the ref (a number the site gives the gallery's
    files, say), the template names it as a value the gallery keeps: `{extra.name}`, the value
    under `name` at the top of the `extra` the library stores with the gallery (a chapter's own,
    for a chapter's pages), text or a number. Only the page key may name one. A gallery that keeps
    no such value has no key, and its pages aren't stored.
- **`moved(ref, kept)`** answers where a gallery kept under an older form lives now, or `null`.
  It's a plain function with no request. The library runs it once over that source's galleries.
  - `null` says the gallery is where it lives: its ref is today's. An older form always moves.
  - Where a rule turns the older ref into today's, it answers today's ref.
  - Where only the site's list can say (the site gave its chapters new ids, and the old one is
    in none of today's answers), it answers the series and what finds the chapter in it:
    `{ series, match }` ([calls.md](calls.md)). The library matches it when it next lists that
    series' chapters. Of those of its number and kind (and language, where `match` says one), it
    takes the one posted at `posted`, else the one whose `extra` holds every value `match.extra`
    names, else the first. The gallery takes that chapter's ref and keeps its pages.
  - A match in a language the person didn't choose is in none of their lists. For it the library
    lists that series once, for the move alone, with `languages` set to that one language (S2.5),
    and keeps nothing of that list but the ref the match finds. A language `languages` doesn't
    offer can't be listed, and its gallery stays.
  - A gallery waiting on a match is settled before anything asks for its pages, since its older
    ref may no longer answer. Where it's opened or downloaded before its series is next listed,
    the library lists that series and matches first, then asks `pages` by the ref it then has.
  - A gallery that nothing matches stays as it is, and so does one whose match already has a
    gallery, its own or one moved before it. Nothing is ever made a second time.

Points:

- **S9.1** `id` is today's source key, as it is. A package whose `home` is a site in `today.json`
  under another key fails.
- **S9.2** Refs are the refs today's galleries are kept under, character for character. Every
  chapter ref an answer gives fits the form `today.json` gives for the site's stored chapters.
- **S9.3** Where an older form of ref exists, `moved` gives today's for it, or what finds it in
  its series' list. A case proves each form, and a match is held to that series' chapter list as
  a case recorded it. A case answering `null` asks by a ref a case's answer gives.
- **S9.4** Stored pages are found: `continuity.pageKey` makes the keys today's galleries have.
  The key made for the stored page `today.json` gives for the site, with the values it gives for
  what that gallery keeps, is that page's, character for character.
- **S9.5** What a later call needs and a gallery keeps today (a token, a key in its address) is
  read from where it's kept today.
- **S9.6** `derive` reads each shape today's galleries keep, one record of each being in `kept/<id>/`
  ([model.md](model.md)): a case each, asked with that record as it stands, answering what that shape holds (a shape with no
  title answers none).

These hold from the first gallery a rebuilt source stores.

**`kept/<id>/<shape>.json`** is one record of each shape people's galleries of a site keep, from the owner. An author never
writes one: a shape made up would prove nothing.

**`seen.json`**, at the repository's root, is what the owner has seen of a site by hand, by the source's id: `signIn: "cookies"`
where its sign-in page lets no one in from Shiori Desktop's window, `check: "browser"` where its check never clears there,
each with the day and what was seen. Its manifest has to agree (S4.7, S7.1). An author asks the owner, and never writes it from a guess.

**`today.json`**, at the repository's root, says which sources people already have: for each
key galleries carry today, the site's home, one stored page's key with the ref and the page
it's of (`page`: `of`, `ref`, `n`, `ext`, `key`, and `extra`, the values that gallery keeps where
its key holds one, by the names the template gives them), and, for a site of series, `chapter`:
the form of a stored chapter's ref, a regular expression a ref fits whole (a shape, never a real
gallery's ref). It's read from today's code.
A source's author never writes it. A source is one people already have when the file names its
id or its home, and these points are owed by it alone.
