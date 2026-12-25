# The model

Points **S2**. The shapes a source answers in, for every kind of site.

A source answers in these shapes and nothing else. The helpers turn a site's own words into them
(a language's name into its code, "3 hours ago" into seconds, a status in any language into the
model's word), so `source.ts` mostly picks values out of a page and hands them to a helper. The
library's host half then checks every answer against this file before the app sees it (L3).

**Draft until the calibration ends, then frozen.** From the freeze a field or a word can be
added. None is renamed, retyped or removed.

## An item

A work or a series. Every field but `ref` and `title` is optional, and **a field the site doesn't
give is left out**.

```ts
interface Item {
  ref: string;                               // its lasting ref (package.md, Refs)
  title: Text;                               // by language
  altTitles?: { lang?: Lang; text: string }[];
  description?: Text;                        // plain text; paragraphs split by a blank line
  cover?: Picture;
  people?: { name: string; roles?: Role[] }[];
  tags?: { kind: TagKind; name: string }[];
  category?: Category;
  rating?: Rating;
  status?: 'ongoing' | 'completed' | 'hiatus' | 'cancelled';
  years?: { start?: number; end?: number };
  posted?: Seconds;                          // a work: when it was posted. A series: its first release
  updated?: Seconds;                         // the site's own "last updated"
  language?: Lang;                           // a work: the language it's served in
  languages?: Lang[];                        // a series: every language it has chapters in (S2.5)
  original?: Lang;                           // the language it was made in
  counts?: { pages?: number; chapters?: number; volumes?: number };
  direction?: 'rtl' | 'ltr' | 'vertical';    // the reader's first setting for it
  schedule?: Weekday[];                      // 'mon' … 'sun'
  links?: { site: string; id?: string; url: Address }[];        // its page on other sites
  related?: { ref: string; relation: Relation; title?: string; language?: Lang }[];
  uploader?: string;
  chapters?: Chapter[];                      // a series, where the item's own answer lists them
  pageHints?: { width: number; height: number }[];              // a work, where its answer has them
  thumbs?: boolean;                          // a work whose pages have thumbnails (calls.md)
  stats?: Stats;                             // for a card in Browse. Never stored as a field
  extra?: Json;                              // what the source keeps of its own answer
}

interface Chapter {
  ref: string;
  kind?: 'volume';                           // a release of its own, listed apart from chapters
  number?: number;                           // the site's own number, decimals kept (23.5)
  volume?: number;                           // the volume an ordinary chapter belongs to
  title?: string;
  posted?: Seconds;
  groups?: string[];                         // who released it
  language?: Lang;
  pages?: number;                            // where the list itself says
  lock?: { kind: LockKind; freeAt?: Seconds };
  thumbnail?: Picture;
  thumbs?: boolean;                          // its pages have thumbnails (`thumbs` by its ref: calls.md)
  extra?: Json;
}

type Text     = string | Record<Lang, string>;
type Seconds  = number;                      // since 1970, UTC
type Picture  = Address | Json;              // an address the library fetches, or a value for `cover()` / `page()`
type Role     = 'story' | 'art' | 'author' | 'original' | 'translator';
type TagKind  = 'tag' | 'tag:female' | 'tag:male' | 'tag:mixed' | 'genre' | 'theme' | 'demographic'
              | 'format' | 'parody' | 'character' | 'group' | 'cosplayer' | 'magazine' | 'publisher'
              | 'event' | 'location' | 'other';
type Category = 'manga' | 'doujinshi' | 'manhwa' | 'manhua' | 'novel' | 'artist cg' | 'game cg'
              | 'image set' | 'cosplay' | 'western' | 'anime' | 'misc'
              | string;                      // …or a word the source declares (below)
type Rating   = 'safe' | 'suggestive'
              | string;                      // …or a word the source declares, ranking above these
type Relation = 'similar' | 'translation' | 'newer' | 'older' | 'prequel' | 'sequel' | 'other';
type LockKind = 'paid' | 'rental' | 'sign-in' | 'early' | 'external';
type Stats    = { score?: number; votes?: number; favourites?: number; views?: number; rank?: number };
```

**A card** is an item as a list or a search gives it: the same shape, with whatever of it the
list's own answer carries. It needs `ref` and `title`.

## What the fields mean

- **`title` and `description` are by language.** `{ en: '…', ja: '…', 'ja-Latn': '…' }`, where
  `ja-Latn` is Japanese in Latin letters. Plain text stands for one title in the language
  `defaults.title` names, or in no known language where it names none. The app picks which to
  show and makes its own short title.
- **`people` carry roles.** `story`, `art`, `author` (made it, with no more said), `original`
  (made the work this one is drawn from) and `translator`. A person the site gives no role has
  none. A search may find by a person in a role, and by a language
  ([calls.md](calls.md), Lists and search).
- **`tags` have kinds.** A source that knows a tag's kind says it. The app parses nothing out of
  a name.
- **`updated` is when something new came out.** Many sites date a series' record too (`updated_at`, made when it was added or
  last edited): that isn't it. Where the site gives no other date, it is the newest chapter's, if the same answer names one.
- **A studio, an imprint or a platform is a `publisher` tag,** and never a person.
- **`category` says what kind of work it is or where it comes from.** There's no "webtoon"
  category: a webtoon is a `manhwa` (or whatever its origin is) with the format tag `long strip`
  and the direction `vertical`. A site that says it by its tags alone (`western`, `doujin`, `light novel`) has it from them.
- **`related`** names other items of the same source:
  - `similar`: the site recommends it beside this one;
  - `translation`: the same work in another version the site keeps apart from this one: another language, or the
    same one by another translator. It says its `language`. A source leaves the item itself out (S2.12);
  - `newer`, `older`: another upload of the same work;
  - `prequel`, `sequel`: story order;
  - `other`: anything else. The site's own word stays in `extra`.
- **`pageHints` give a page's shape, never its size.** They're for laying pages out before they
  load. A source answers the site's numbers as they are (a thumbnail's will do), and nothing
  reads them as pixels.
- **`lock`** marks a chapter the person can't open now: `paid`, `rental`, `sign-in` (free once
  signed in), `early` (paid now, free later) or `external` (read on another site).
  - `freeAt` is a hint for when to look again. A chapter opens when the source's list says so,
    never because a time has passed. So a date known only to the day is fine.
- **A `translation`'s ref is opened with no more than the ref.** Where the site needs a token beside it, `item` finds the
  title by the ref alone.
- **`stats`** change all the time, so they're for a card in Browse only. `score` is as the site gives it, on the site's own scale. Nothing stores them as
  fields. A source that wants them later keeps them in `extra`.
- **`years`** is when a title came out. A work's is `start` alone, where the site says it beside the day it was posted.
- **`extra`** is the source's own bag: what it needs to read its answer again. The raw answer
  where that's small, else the values it took, in the site's own terms. At most 128 KB as JSON:
  past that it keeps what a later call needs most (what finds the pages again first), and leaves
  the rest to be asked again.
  - It's handed back to the source as `kept` with every later call on the item ([calls.md](calls.md)),
    so what the site needs beside the ref (a token) lives here.
  - A card may carry a small one, for what opening the item needs.

## Categories and ratings a source declares

The app ships the categories and ratings written out above, and no other. The rest exist only
once a source that offers them is installed: the source declares the word in its manifest
(`words`, [package.md](package.md)), and its answers may then carry it.

| List | Word | Name | Ranks |
|---|---|---|---|
| category | `asian porn` | Asian Porn | |
| rating | `erotica` | Erotica | above `suggestive` |
| rating | `pornographic` | Pornographic | above `erotica` |

`suggestive` is for a site's word for undress and innuendo (ecchi). `erotica` is only for a site that sets sex that isn't
shown apart from sex that is, and `pornographic` is the rest: shown sex, and a site's one plain mark for adults ("18+", "Adult").

- **This table is where such a word is spelled.** A source declares a word of this table, by its
  spelling and its name here, so every source says one thing one way. A word no source has
  needed yet is added here first.
- **The words stay what they were.** Nothing about what a category or a rating means changes.
  Only where the word is written changes: in the sources that bring it, never in the app.
- A chapter's `lock.kind` is always written by a source. Read by a library that doesn't know
  the kind, the lock has none.

## What's never in an answer

- **S2.1** Every answer fits the shapes above. (A field the library doesn't know is dropped, not
  refused: L3.2.)
- **S2.2** Absence is absence. No empty text, no empty list, no `0` for a count the site doesn't
  give, no "unknown", "N/A" or "-", and no guess.
- **S2.3** Text is text. No markup and no character entities: `<b>`, `&amp;` and `&#39;` are read
  into what they stand for before the answer leaves. A site's own words in angle brackets
  (`<Name>`) aren't markup, and stay.
- **S2.4** Languages are codes, times are seconds, and every word that comes from a list above is
  one of that list's.

## Chapters

- **S2.5** A series lists every chapter the site lists, each with a ref of its own, no ref twice.
  Every release of a chapter is one, with its `language` and `groups`: the library shows them as the
  series' versions. Where a site keeps one series in many languages, the list is the chapters in the
  languages the person chose, and all of them where they chose none, as by default. The choice is the
  source's setting `languages`, of the kind `many`, its options the codes its chapters say, in small
  letters. The item says every language it has (`languages`): with none chosen the library asks for
  the one the person reads first, lists the others, and asks for each as it is picked. A series with
  no chapter in the languages chosen lists the ones it has, never nothing, each saying its `language`. A case
  shows it: `chapters` of such a series, with `settings` choosing a language it lacks.
  - A site may answer one language alone unless asked for all: with none chosen, a series' whole roster has a chapter in
    every language the item says it has. One the site names with no chapter to be had is said in `options.json`
    (`languages`).
  - They come in the order they're read, the first chapter first, whichever end the site's own page starts from: reading
    from the start, the next chapter and a download of the first go by this order, and the library turns it round for
    the eye. A site that lists the last first is asked for the other order, else its parts are taken from the last.
- **S2.6** `number` is the site's own chapter number as a number, decimals kept. Where the site
  gives none and the name plainly holds one, the helper reads it from the name. Else it's left
  out.
- **S2.7** A volume the site publishes as a release of its own is a chapter with `kind: 'volume'`,
  listed after the chapters. `volume` is another thing: the volume an ordinary chapter belongs
  to.
- **S2.8** A chapter the person can't open is listed with its `lock`, never hidden. The library
  asks for no locked chapter's pages (L5.5), so a source answers none.
- **S2.9** A chapter the site lists before it's out is left out. No one can open it by any
  means, which makes it a different thing from a locked one.
- **S2.12** A title's other versions are told wherever its site links them. The library lists them under the
  title, so a person sees what there is without going to the site, and loads one when it's picked.
  - Where a series' chapters come in several languages or by several groups, each chapter says its `language` and
    `groups` (S2.5).
  - Where each version is a work of its own ("other versions", "translations", a list of languages on its page), `item`
    answers the others in `related` as `translation`, each with its `language`.
  - What the site says of them on the page the item is read from costs no request more. Languages it names by a flag or
    a word are read from there.
  - A work uploaded twice with nothing on the site joining the two is two works. A source never guesses by title.

- **S2.13** Everything the site says of a title that the model has a place for is given, and nothing it says of every title alike: some sites write the
  same paragraph, or the same "similar" list (their newest), on each. Two unlike titles' pages read side by side show it. A title's page is opened whole, and
  the API's answer read whole, and each detail in them is given: the uploader's words, the votes, the links to other
  sites, what is like it, the other uploads. (One that costs a request of its own for every title opened is given only where the
  library shows it, as it shows a `translation`.) What the source doesn't give is named in `options.json` (`fields`,
  [package.md](package.md)) with what was opened to know the site doesn't say it.

## Kept, and `derive`

A gallery stores its item's `extra`, with the versions of the source and of the model that last
read it. When either moves on, the library runs the source's `derive(kept)` over what's stored,
with no request, and writes the fields the model gained. That's how an addition to the model
reaches the galleries people already have.

A chapter's gallery keeps the chapter's own `extra`, which is what a call on the chapter is
handed back, and its series' beside it, since the chapter's title, tags and people are the
series'. A package in a working folder has no version: the gallery records none for it.

**What `derive` may assume of a kept record:** that it is JSON, and nothing more. It's what this
source's `item` kept in some version of it, or, for a source people already have galleries from,
a shape today's code kept (`kept/<id>/` has one record of each). Either may lack any field: an
older version kept less, and today's code kept what it needed then. Derive is handed the record
alone, never the gallery's other fields (its address, its title, its ref).

- **It answers what the record holds.** A field the record lacks is left out of the answer,
  `ref` and `title` among them, and the gallery keeps its own value for each field left out. It
  never guesses one, and never asks for one (S3.12).
- **A record that holds nothing it can read** (none of the shapes it knows) answers `null`:
  nothing is gained, and the gallery stays as it is.
- **It never fails.** `changed` says the source needs a fix, and a record kept long ago isn't the
  source's fault; so no case expects derive to fail.

- **S2.10** `extra` holds what `derive` needs to answer the item again, within its size.
- **S2.11** `derive(extra)` of an item answers that same item, field for field, and makes no
  request (its own `extra` included, bar its `stats`, and its `chapters`, which are each a gallery of their own). Of any kept record it answers what the record holds, or `null`, and never fails: a record of an older shape
  gives its `extra` back as it stands.

## A list of words can grow

A relation, a lock kind, a tag kind, a role, a category and a status are each a list, and a later
version may add a word to any of them. The library reads a word it doesn't know as the list's
general one (L3.3):

| List | A word it doesn't know reads as |
|---|---|
| relation | `other` |
| tag kind | `other` |
| lock kind | locked, with no kind |
| role | a person with no role |
| category | `misc` |
| status | left out ("Upcoming" is none of the four: the filter still offers it) |

A rating isn't in this table: one the library doesn't know, and the source didn't declare,
doesn't fit.

So a source written against a newer version still works on a library one step behind.
