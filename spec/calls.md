# The calls

Points **S3**. What `source.ts` writes, what it's handed, and what its frame offers.

## The module

```ts
import { defineSource } from '../../lib/index.ts';

export default defineSource((h, site) => {
  // …the calls, written here so they can use `h`…
  return { list, item, pages, derive };
});
```

`open` answers the source's calls. `h` is what the source is handed (below). `site` is the
manifest's `site`, for a site of a family.

**`open` is called afresh for each call,** never once for a frame. Each call so has handles of
its own: the library knows every request by the call that made it (its place in line, its
progress), and nothing a call set aside inside `open` is there for the next. `open` itself asks
for nothing: a handle used outside a call fails.

A source keeps nothing between calls (S1.4): no variable outside a call may carry a site's
answer from one call to the next. What's worth keeping a short while goes in `h.cache`. It lasts
as long as the host keeps the source open; the tester opens the source afresh for every case, in
replay and against the site, so a case's requests never depend on the cases run before it.

## The calls

`next` is `null` for the first part and then the source's own cursor, any JSON of at most 8,000 characters. `kept` is the
`extra` of the card or of the stored gallery the ref came from ([model.md](model.md)). Every call
is asynchronous bar the four at the end.

| Call | Answers | Owed |
|---|---|---|
| `list(kind, next, how?)` | `{ items: Card[], next }` | required |
| `search(query, next, how?)` | `{ items: Card[], next }` | where the site has a search |
| `detailsOf(cards)` | `Card[]`, in the same order | with `details: 'apart'` or `'each'` |
| `item(ref, kept?)` | `Item` | required |
| `chapters(ref, next, kept?)` | `{ items: Chapter[], next }` | a series whose `item` doesn't carry them |
| `pages(ref, kept?)` | `Page[]` | required |
| `page(picture)` | `PictureAnswer` | where a page isn't a plain address |
| `cover(picture)` | `PictureAnswer` | where a cover or thumbnail isn't a plain address |
| `thumbs(ref, next, kept?)` | `{ items: Thumb[], next }` | where the site serves a work's or a chapter's page thumbnails |
| `archive(ref, kept?)` | `{ url: Address }` | where the site offers a work as one file |
| `account()` | `{ name: string }` or `null` | with `auth`, where the site says whose account it is (for a key, whose key); left out where it names none |
| `derive(kept)` | `Item` as far as `kept` holds it, or `null` ([model.md](model.md), Kept) | required |
| `link(ref, kept?)` | an address or `null` | only where `refs.*.link` can't say it |
| `reads(address)` | `{ ref, kept?, chapter? }` or `null`: the item's ref, and the chapter's where the address is a chapter's | only where `refs.*.reads` can't say it |
| `shortId(ref)` | text | only where `refs.*.short` can't say it |
| `moved(ref, kept)` | `Moved` or `null` ([package.md](package.md), Continuity) | with `continuity.moves` |

```ts
interface Page  { picture: Picture; width?: number; height?: number }
interface Thumb { page: number; picture: Picture | { picture: Picture; x: number; y: number; w: number; h: number } }
interface How   {
  filters?: Record<string, Json>; sort?: string;
  tags?: { kind: TagKind; name: string }[];
  people?: { name: string; role: Role }[];   // a person, by a role `search.people` names
  language?: Lang;                           // one of `search.languages`
}
type Moved = string | { series: string; match: Match };   // today's ref, or what finds it in its series
interface Match {
  number: number;                  // its number
  kind?: 'volume';                 // a volume. Left out: a chapter
  language?: Lang;
  posted?: Seconds;                // when it was posted, where the gallery kept it
  extra?: Record<string, Json>;    // values its `extra` holds, where several share its number
}
```

### Lists and search

- `list(kind)` is asked by a kind the manifest's `lists` names. `how` arrives only where the
  person chose a filter or an order that isn't its default.
- A part is what the site's own page shows at once, in as few requests as the site allows.
- `search` may be asked with an empty query and `how`: the site's list under those filters.
- Tags the person typed arrive as `how.tags`, in the model's kinds, only where every one is a
  kind `search.tags` names. The source turns them into the site's own syntax, in the same one
  request.
- A person pressed or typed arrives the same way in `how.people`, with the role a search finds
  them by (one `search.people` names), and a language in `how.language`, one of
  `search.languages`. A search that can't find by what it's handed isn't asked.

Points:

- **S3.1** At least one list, and every list and ranking the site shows a visitor: its front page's parts, its menus', a "top"
  page's, on whichever of its hosts, each window of time a list of its own. `options.json` (`listings`) names each, with
  the source's list for it or why it's left out, for one of a few reasons alone ([package.md](package.md)): a list the site's staff keep by hand, or one
  whose address changes with the season, is owed like any other. A list the search has no order for is held against the
  site's own page of it by `live`. Its parts move on by `next`: no part repeats an item of an earlier
  one, and the last answers `next: null`.
- **S3.2** A ref a list or a search gives opens as an item.
- **S3.3** Search, where the site has one.
- **S3.4** Filters and orders, where the site serves them in the list's or the search's own
  request. A list's window of time (popular today, this week, this year) is an order, never a
  filter: each is a list of its own (`popular-week`), and an order of the search where that takes it.
  **Everything the site offers, together:** a person who searches by a word or a tag has every
  order and filter the site gives such a search. Where its API takes fewer than its own search page,
  the search reads the page. `options.json` lists what the site offers ([package.md](package.md)):
  each order and filter by its name there, with the manifest's id for it or why it's left out.
  - **An order that isn't one is left out** (`Random`: titles by chance, whose parts don't move on). An order the site's own page has both ways is
    owed both ways. One that is only typed, or reached by a link to the last page, is owed turned round for the newest first alone (`oldest`):
    `fromEnd` reads a paged list from its last page back. The first part costs two requests and may be a short one. Where the last page can't be asked for,
    `options.json` leaves "Oldest" out with what showed it.
  - **What is one thing has one id.** A list and an order that give the same have the same id and name; two that differ (popular now, and the most
    favourited of all time) have two.
  - **A tag typed to be left out is left out of every kind of tag** the site's search names by a prefix (`-tag: -parody: -group:`), never of people; one typed
    with its kind (`parody:x`) of that kind alone (`leftOut`).
  - **What the search box understands counts** (`words`): a word left out, an uploader, a field by its name. Most sites
    have a help page for it. What a person would look for a control for is a filter: leaving tags out is a filter of the
    kind `words` (`exclude`). Where the site has 200 tags or fewer they are options to tick, all in the filter `tags`, a group for
    each kind the site has (`genre`, `theme`, `format`, `warning`), with `exclude` where the site can leave one out.
    A number or a day the box understands (`pages:>=20`, `uploaded:<7d`) is a filter too, never left to be typed: both its ends, as one `range`.
  - **Every choice the site has is an option** (`choices`): counted where the site lists them all, each there or left out by its name with a reason. A
    language a title can be in is an option of the filter `language`, where there is one, and of `search.languages`: the first is what a person picks for a search, the second what
    the library asks for them.
  - **A number may have a most the site doesn't say.** Some searches read any number above a limit as the limit, and answer as if nothing were wrong. The greatest number a
    filter can ask is tried in a case, and the filter's `max` is the limit.
  - **Several chosen under one name ask for all of them** (the genres), wherever the site can, whichever way the site's own page starts, so ticking two
    narrows the list in every source. The filter `tags` says the ways the site has (`match`, `matchOut`), all of them first where it can. Each way, each group, and
    each group left out is shown by a case. What's one of a title alone (its type, its status, its rating)
    is always any of those chosen, and a person can choose several: the filter is a `many`, never a `one`, wherever the site can be asked for them, two in one
    request or two of its lists put together. Where it can't, `options.json` (`single`) says what showed it: two asked at once, and what came back.
    A case chooses two, and what comes back has a title of each that isn't the other: a site may take both and answer the last alone.
  - **What comes back is what was asked for.** Each filter is shown by a search that finds something: an empty answer shows nothing of it. A site may take a
    filter and ignore it, or join several by "or" (the genre, the year, a person), and answer all the same. So one case asks for a genre, a type, a language, a status and a
    year at once, as many of them as the source has, with what one title already recorded has of each. `check` holds every title a search answers against
    what was asked, wherever its card says the detail. Where the site joins by "or", the source keeps only the titles that fit all, and asks on by `next`.
  - **They come in the library's order, not the site's, laid out by the source** ([package.md](package.md), Filters), so a person finds the same
    filter in the same place whichever source they browse: what they decide first (the content rating, the type) comes first. `layout` says
    which stand side by side.
  - **A filter the site itself starts with** (a rating it hides until asked) isn't applied: the source starts with every title,
    and the person chooses. Where a list then differs from the site's page of it, that page's case says what the page starts with (`how`, [capture.md](capture.md)).
  - **Tags that no option names** can be left out too: where the options can and titles carry others, `exclude` takes them typed.
  - **An account's own settings on the site** (categories it hides, a language it filters) change what the site answers.
    Where the site lets a request lift them, a filter does. A browser's requests carry its session there, so this holds
    for a site read signed out elsewhere too.
  - **A filter changes which titles come.** A control that changes only how the site shows them (its layout, what opens
    a title) is left out in `options.json` as that. One that's of use beside another alone (any of the genres, with
    several chosen) says so in its name.
- **S3.5** Tags, people and a language in the search, where the site's search finds by them in
  its own request. Where the site has one box of text that finds by a person's name as well as by a title, the request asks for the person, and what
  was typed beside it is held against the titles of what comes back. A site that finds by a tag's id may first fetch its list of tags, once, and
  keep it (S4.6).

### Details on cards

A card may carry more than a title and a cover: page and chapter counts, tags, a language. The
manifest says how they're come by:

| `details` | Meaning |
|---|---|
| left out | The list's answer carries none |
| `inline` | The list's own answer carries them. Never a request more for them |
| `apart` | They cost a few requests for the part's cards together (names the list gives by id, looked up at once). The library shows the cards first, then asks `detailsOf` with the part's cards and fills them in, behind everything else on the source ([traffic.md](traffic.md)) |
| `each` | They cost a request a card or more: each card's own page. The library asks `detailsOf` with one card at a time, and each card shows its own as soon as they come. A host reads this word from spec 1.1 on, so the manifest's `spec` is `1.1` |

A list that answers ids alone has no title to show until each is asked: the list asks them itself, in the same call, and its details are `inline`.

- **S3.6** Details on cards, where the list's answer carries them (`inline`) or the site serves
  them at requests of their own (`apart`, or `each` where that is a request a card: a grid whose
  details come all at once after half a minute shows nothing meanwhile). Of what an item says, its tags, its people and its count
  of pages or chapters, its category and its language are on the cards too: where the list lacks one, `detailsOf` gives it, be it that one
  alone and at a request a card. A list
  that names only a series' newest chapter gives that chapter's number, whole, as
  `counts.chapters`. It is never `n/a` while an item says any of these.
  - **A card that says tags says every tag its item has.** The library decides by them what it shows, before a title is opened. A list
    that names only some of a title's leaves them out, and `detailsOf` gives them all.

### Items

`item` answers a work or a series, in the model's shape, with everything its own answer carries.

- A series gives its chapters either in `item` (where the item's own answer lists them) or
  through `chapters`, a part a request. The library asks every part and builds the roster: the
  whole series appears at once, in the chapter list's own requests.
- What the roster lacks (each chapter's page count) the library fills in afterwards by asking
  `pages`, nearest the chapter being read first, a few at a time, behind what the person waits
  for. A source writes nothing for it.

Points:

- **S3.7** `item` answers by every ref the item is reached by, and gives its lasting ref
  (S1.12). Asked by the lasting ref it costs no more requests than by another.
  - Where a chapter's address doesn't name its series, `reads` answers the chapter's own id as
    `ref`, with what says so in `kept`, and `item` opens the series by it.
- **S3.8** A series' whole roster comes in the chapter list's own requests. Never a request a
  chapter while listing.

### Pages and pictures

- `pages(ref)` answers one entry per page, in order, for a work or a chapter. Its place in the
  list is the page's number.
- **A picture that's a plain address needs no code.** Where a page's, a cover's or a thumbnail's
  `picture` is an address on a declared host, the library fetches it through the source's picture
  slots. `page` and `cover` are written only where more is needed: a picture to unscramble, an
  address that goes stale, a transfer to report.
  - It's one or the other for the whole source. A source with `page` is handed every page's
    `picture` as it answered it, whatever it is. A source without one answers addresses only.
    The same holds for `cover`, which serves covers and thumbnails.
- A page value that can go stale (an address with a token) is the source's to refresh: in
  `page`, on the status that says so, it drops what it cached, asks again once, and tries once
  more. Both requests take their turn at the gate like any other.
- `thumbs` answers a part of a work's page thumbnails, a part being what one request of the site
  gives; a chapter's the same way, by its ref, where the site has them (the chapter says `thumbs`).
  They open under its row in a series' list. A chapter that says none shows those of its pages the
  library holds. A thumbnail may be a piece of a sheet that holds several, and the library cuts it out.
- `archive` answers the address of one file holding the whole work. The library fetches it with
  progress, within a size limit, and reads its pictures out of it as the pages, in the order of
  their names; anything else in it is skipped ([host.md](host.md), L5.4). The source makes
  whatever request yields that address itself.

Points:

- **S3.9** `pages` gives one entry per page. Where the item says a page count, it's that many.
- **S3.10** Page thumbnails, where the site serves them, a work's and a chapter's: **all of
  them**. A site shows a long work's first thumbnails and the rest on further pages, so `thumbs` goes on
  by `next` until the last page's. A case proves it with a long work.
- **S3.11** A whole-work archive, where the site offers one.

### What the site's API offers

- **S3.16** A source uses the best way its site gives. Whether the site documents an API is looked for before
  anything is written, and its documentation is read whole, every request of it, not only the ones a
  reference already uses. `options.json` (`api`) says what was found ([package.md](package.md)), and three
  things always, each with why not where there is none:
  - **Several items in one request** (`several`): by their ids, or a list that carries more when asked to.
    Where there is one, a part's cards are never asked one by one (S3.6), and one request serves the most
    cards a part has, a search's too.
  - **A whole work as one file** (`file`): where there is one, `archive` gives it (S3.11).
  - **What a key or a sign-in adds** (`key`): more requests a minute, fuller answers, files, lists.

### The plain functions

`derive`, `link`, `reads`, `shortId` and `moved` make no request and wait for nothing.

- **S3.12** `derive`, `link`, `reads`, `shortId` and `moved` make no request.

### Every call

- **S3.13** A call makes the requests its case lists and no other.
- **S3.14** A call that can't answer throws an error with one of the codes
  ([traffic.md](traffic.md), Errors). A case may expect a title that isn't there or a sign-in that's lacking, never the
  site turning the source away (a check, a throttle, a ban, a quota, no answer): that proves nothing was read. It never answers an empty or half-made value in an error's
  place.
- **S3.15** Every call the source has answers against the real site, and its recordings still
  look like what the site answers.

## What a source is handed

Every handle is asynchronous.

```ts
interface Handles {
  fetch(url: Address, o?: FetchOptions): Promise<Answer>;
  picture(url: Address, o?: { see?: number[] }): Promise<PictureAnswer>;
  arrange(picture: PictureAnswer, moves: Move[]): Promise<PictureAnswer>;
  page(name: string, route: string, value?: Json): Promise<Json>;
  cache: {
    get(key: string): Promise<Json | undefined>;
    set(key: string, value: Json, seconds: number): Promise<void>;
    drop(key: string): Promise<void>;
  };
  setting(id: string): Promise<Json>;
  tell(url: Address, json: Json): void;
}

interface FetchOptions {
  method?: 'GET' | 'POST';
  json?: Json;                            // a POST's body, sent as JSON
  form?: Record<string, string>;          // …or as a form
  headers?: { accept?: string; 'x-requested-with'?: string; range?: string };
  as?: 'text' | 'json' | 'bytes';         // how to read the answer. 'text' where left out
  see?: number[];                         // statuses the source wants to see for itself
}

interface Answer {
  url: Address;                           // the final address
  status: number;
  headers: Record<string, string>;        // the few a source may read (requests.md)
  text?: string; json?: Json; bytes?: ArrayBuffer;
  total?: number;                         // the whole file's length, for a ranged read
}

interface PictureAnswer {
  bytes: ArrayBuffer;
  type: string;                           // read from the bytes
  width: number; height: number;          // read from the file's header
  took: number;                           // milliseconds the transfer took
  headers: Record<string, string>;
}

type Move = [x: number, y: number, width: number, height: number, toX: number, toY: number];
```

- **`fetch`** asks through the source's gate, at its pace ([traffic.md](traffic.md)). Only an
  answer of 2xx resolves, unless its status is in `see`. Anything else throws the code the
  library reads from the answer.
- **`picture`** asks for a picture through the picture slots. The library types it by its bytes
  and checks it's whole (L4). A status in `see` is thrown to the source at once, with nothing
  tried again.
- **An error from a handle** carries its code and, where an answer was read, its `status`.
- **`arrange`** puts a scrambled picture back. Each move draws one rectangle of the picture as
  served at another place, over the picture as served, so what no move covers stays where it is.
  The result is the same size, encoded without loss, and made off the main thread.
- **`page`** asks a site page the manifest declares ([requests.md](requests.md), Site pages).
- **`cache`** keeps a value a short while, for this source alone, in memory only: at most an
  hour, and little of it (200 values, each at most 64 KB as JSON). It's for what a site hands out for a time (a server's address, a small
  rules file).
- **`setting`** answers what the person chose for one of the manifest's `settings`. A `secret`
  is never answered: the gate sends it where the manifest says.
- **`tell`** posts JSON to a declared host and waits for nothing: outside the pace, its failure
  ignored, at most one for each picture the source fetched. It's for a site that asks its clients
  to report each picture's transfer. The tester sends none ([tester.md](tester.md)).

## What the frame offers

A source runs in a frame of its own ([host.md](host.md), The wall), the same in every host and in
the tester.

**It has:** the language's own built-ins, `URL` and `URLSearchParams`, `TextEncoder` and
`TextDecoder`, `atob` and `btoa`, `crypto.subtle` and `crypto.getRandomValues`, `DOMParser`,
`Intl`, `DecompressionStream` and `CompressionStream`, and `structuredClone`. `Date` is the
frame's clock, which in replay is the time of the recording.

**It doesn't have:** `fetch`, `XMLHttpRequest`, `WebSocket`, `EventSource`, `RTCPeerConnection`,
`sendBeacon`, timers (`setTimeout`, `setInterval`), storage of any kind, cookies, workers, a
canvas, or anything of a host's. A source that reaches for one fails in replay first.

A call that neither asks nor answers for 30 seconds is taken for hung: it fails as `changed`, and
the frame is closed.

The helpers are packed beside the source and need none of those either: reading HTML and JSON,
dates in any site's wording, language names to codes, chapter numbers out of names, people and
their roles, tag kinds, a picture's size from its bytes, and the moves for common ways of
scrambling.
