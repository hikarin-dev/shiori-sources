# mangafire.to

What was learned about the site while writing this source.

## References

- Keiyoushi extensions, MangaFire: https://github.com/keiyoushi/extensions-source/tree/main/src/all/mangafire,
  chiefly https://github.com/keiyoushi/extensions-source/blob/main/src/all/mangafire/src/eu/kanade/tachiyomi/extension/all/mangafire/MangaFire.kt,
  read at commit `3a59f85357` (2026-12-07), and its history
  (https://github.com/keiyoushi/extensions-source/commits/main/src/all/mangafire). Facts taken: two requests a
  second (`rateLimit(2)`), the shape-picking check (`{"error":"captcha_required"}`, a 403, passed in a browser), the
  site's rebuild on a JSON API in July 2026 and that pages stopped being scrambled then. It still reads the
  site's earlier `/api/` (numeric chapter ids), not `/api/v2`.
- gallery-dl, MangaFire extractor: https://github.com/mikf/gallery-dl/blob/master/gallery_dl/extractor/mangafire.py
  Facts taken: the site's older addresses, `/manga/{slug}.{hid}` and `/read/{slug}.{hid}/{lang}/chapter-{n}`.

## Today's code

This build is not clean room (the owner's choice, 2026-12-12): the code today's galleries were made with, which
has no public address and is not part of this repository, was read, not copied. Facts taken: the site's current
API is `/api/v2`, signed inside an obfuscated virtual machine of the site's client, its answers encoded (`application/octet-stream`) and decoded by
that same client; how the client is found in the site's page (below); the paths `titles`, `titles/{id}`,
`titles/{id}/chapters`, `titles/{id}/volumes`, `chapters/{id}`, `volumes/{id}` and `tags`; their parameters as
the site's own Browse page sends them (`keyword`, `order[field]`, `genres_in[]`, `genres_ex[]`, `theme_ids[]`,
`demographics[]`, `types[]`, `statuses[]`, `content_ratings[]`, `languages[]`, `authors[]`, `artists[]`,
`year_from`, `min_chap`, `genres_mode`, `theme_mode`, `page`, `limit`); the orders' fields (`chapter_updated_at`,
`views_30d`, `views_7d`, `views_total`, `trending`, `created_at`, `relevance`, `score`, `follows_total`, `title`,
`year`); the ids of the genres, formats, themes and demographics (the site's own `filter-options`); the language
codes (`es-la`, `pt-br`); the refs and page keys galleries carry; every release of a chapter;
and how a gallery kept under the earlier ids is found again.

## The site's own client, in its page

The API answers only requests its own client made, and both halves of that (the signature, the encoded answers)
change with the site's builds: an exported signer and plain JSON from `/api` in July 2026; a signer inside an
obfuscated machine and encoded answers from `/api/v2` in December 2026. This source re-derives none of it. It
asks the site's own client, in a hidden page of the site (`pages`: `site`, the front page, `run: api`,
`at: start`, one route `get`).

- **Finding the client.** `page.ts` is put in before the page's own scripts. Axios, the site's HTTP library, gives
  every client it makes its own `interceptors` by plain assignment in its constructor, so a setter for that one name
  on `Object.prototype` sees each client the page makes, whatever its bundle calls it. The setter is taken away
  when the page is first asked (it has loaded by then: an exchange is answered only once it has), so the page's
  own objects are as they'd be. The API's client is the one with a base address and request steps of its own
  (scored: `/api` in its base first, then its steps).
- **Asking.** `get` takes `{ path, params }`, a path the source reads (the page refuses any other) and plain values.
  It checks the client is held first (which sends nothing and may be asked any number of times), then sends once,
  and answers `{ status, type, data }`: the decoded body, or what an error answer carried. Where no client is held
  it fails, saying how many clients it saw and what the page is titled, so a page showing the site's check in
  place of itself is told apart from a client made another way.
- **What a request costs.** Each exchange is one request at the gate, at the source's pace. The page itself is
  loaded once a session and closed when the source closes. It loads only from the declared hosts: its document,
  scripts, styles and API calls from `mangafire.to`, the front page's posters from `s.mfcdn.nl`; the fonts,
  analytics and counters it asks of other hosts are refused before they leave. A load costs about 28 requests on a
  cold cache and about 11 with its scripts and styles cached (the live runs of 2026-12-12), where it cost about 30
  before, five other hosts among them. The development runner keeps the page open across a run's cases, as the app
  keeps it across a source's calls, so a run costs its exchanges and one load: the whole live run was 59 requests
  for 44 cases (633 for 43 when every case loaded the page again).
- **Why a page and not a carried signer (S5.2).** The earlier build carried the `/api/` signer's tables; `/api/`'s
  chapter ids are numbers, and people's galleries are kept under `/api/v2`'s. `/api/v2`'s signer runs inside an
  obfuscated machine that changes with the site's builds, and its answers are encoded: carrying both would be a copy
  of the client, wrong at the site's next build. The page costs a load a session, and keeps working through
  builds that change the signer or the encoding, as long as the site's client is made by axios.
- **When it breaks:** `get` failing "the site's API client wasn't found" means the client is no longer made that
  way; `changed` on an answer means a field moved; every id `not-found` means the ids changed again.

## Continuity

Galleries carry the key `mangafire.to`, refs `{hid}` for a title, `{hid}~{id}` for a chapter and `{hid}~v-{id}` for
a volume, with `/api/v2`'s ids, and page keys `mangafire://{hid}/{id}/{n}.{ext}` (`continuity.pageKey`). This
source gives the same refs, character for character.

- **Ids.** `/api/v2`'s chapter and volume ids are 5 to 7 letters and digits, and some are digits alone
  (`29rn4~6030779`, chapter 61 of Firefly Wedding). `today.json`'s form of a stored chapter's ref asks for a letter
  in the id, so S9.2 fails on those: the form is narrower than the ids galleries are kept under.
- **Kept shapes.** A title's gallery keeps `{ kind: 'title', titleHid, title }`, a chapter's
  `{ kind: 'chapter', seriesSourceId, titleHid, chapterId, language, title, chapter }`, where `title` is the title
  as it was read: today's API's names (`id`, `alt_titles`, `content_rating`, `has_volumes`, `synopsis_html`), or the
  camel-cased ones galleries kept (`hid`, `altTitles`, `contentRating`, `hasVolumes`), or the earlier ones (`name`).
  An item keeps the first shape, with the title as `/api/v2` gave it. `derive` and `item` read every one.
- **Moved.** A chapter kept under a bare number (1 to 12 digits) is of the site's earlier API, whose ids no answer
  of today's names and no rule turns into today's; a volume's is 900000000000 plus its id. `moved` answers its
  series and a match: its number, kind and language, when it was posted (`createdAt` or `created_at`, seconds or
  milliseconds: the site kept a release's time through both changes), and whether it was the official release
  (`type`, in `extra`). A release whose kind isn't there any more matches the first of its number. Every other ref (today's form) answers `null`.
- **Addresses read.** `/title/{hid}-{slug}`, its `/chapter/{id}` and `/volume/{id}` (today's ids, digits alone
  among them), the earlier `/title/{hid}-{slug}/{id}-chapter-{n}-{lang}` (opens the series: nothing names its
  chapter now), and the addresses before the July rebuild (`/manga/{slug}.{hid}`, `/read/{slug}.{hid}/…`, which
  open the title).
- **Addresses written.** `/title/{hid}-{slug}` (the slug where what was kept gives it), `/chapter/{id}` and
  `/volume/{id}` under it, as the site's own pages write them.

## What's odd

- **Releases.** Many numbers have an official and a fan release (`type`: `official`, `unofficial`). The roster
  lists every one (the owner, 2026-12-24; until then one of each number), `groups` saying which (`Official`,
  `Unofficial`), so the library shows them as versions. The site lists a title's chapters by number, highest first
  unless asked with `order=asc`, as the source asks, of its volumes too (spec S2.5); `order[number]` is refused.
- **Volumes** are a list of their own (`/titles/{hid}/volumes`), asked as chapters are (without `language`
  it answers English alone) after every chapter. A volume here gathers its chapters' pages: volume 1 of Firefly
  Wedding is chapters 1 to 5.1, 283 pages, the same pictures. Its cover is the chapter's `thumbnail`, and each
  chapter says its volume (`volume`).
- **Languages.** The site serves a title's chapters in one language or, as its own client asks (`language=all`, 2026-12-26), in all of them at once,
  200 a request. One language wanted is asked alone; of several, all are asked and those kept. The source reads the person's
  languages from its setting (`languages`; none chosen, every one); with none of them the title has, every language it
  has. A title says which it has (`languages`). Lists and search ask for titles with chapters in those languages (`languages[]`), or in those of the filter `language` where the person chose some; a search by a language
  asks that one alone.
- **Pictures are on several hosts:** covers on `s.mfcdn.nl`, pages on numbered domains (`l1n.mfcdn2.xyz` here,
  `mfcdn1.xyz` too before), so the pages' host is `*.mfcdn#.xyz`.
- **Covers:** a card takes the poster at the size the site's own cards show (`medium`, 300px wide), an item the
  full one (`large`).
- **Cards' details are `each`.** A list gives `type`, `status`, `content_rating`, `year`, `rank` and `rated_avg`, but
  no tags or people: those are asked a title a card (`/titles/{hid}`), as today's source does. A title of `type`
  `other` has no category. The type says the language a title is made in (its settings call manhwa "Korean comics"): `original`. `latest_chapter` is the newest chapter's number, not a count; whole, it stands for the
  chapter count on a card, as the site's own cards and today's source show it (the owner, 2026-12-22: cards as
  today's source has them).
- **Item.** `/api/v2` gives the description (`synopsis_html`), alt titles, authors and artists, genres, themes,
  demographics, formats and the site's own tags (each `{ id, name }`), links (`[{ site, url }]`), the score and
  its votes (`rating: { average, count }`), follows and rank. It doesn't give a title's view counts, and its list
  entries give no tags or people.
- **Lists** are the site's orders: latest (chapter updated), popular (30 days), popular this week, of all time,
  trending, new (added; turned round, `order[created_at]=asc`, for the oldest first, 2026-12-26). 30 titles a part, as the site's own pages ask: a part's details are then 30 requests.
- **Search** finds by words, by genre, format, theme and demographic (by the ids above), by the site's own tags and
  by a person (an author for `story`, an artist for `art`), each name looked up by `/tags?keyword=` (one request,
  kept an hour), and by a language. A name the site doesn't have finds nothing. With no words, relevance is the
  latest order, as the site's page has it. Several genres or themes chosen are all required (`*_mode=and`), as the
  site's page asks; its switch to any of them is the tags filter's `match`.
- **Filters,** the content rating and type first, as in the Settings window its gear opens over any page, then in its Browse
  page's order: genres (and formats), themes and demographics chosen and left out, one filter of tags in three groups (all it leaves out goes
  as `genres_ex[]`, whichever they are: its own script sends the three so; `genres_in[]` takes a theme's and a demographic's id as well,
  recorded 2026-12-26, so what is chosen goes there whole and one `genres_mode` joins it across the groups, which its own page's
  separate modes don't), type, status, content rating, a first and a
  last year, a least and a most number of chapters. The site's order by rank is an order too. Their option ids are the names in lower case; the site's ids are in the
  source.
- **Not found** is a 404 with `{"message": "No query results for model [App\\Models\\Title] …"}`.
- **The check.** The site may answer 403 `{"error":"captcha_required"}` (a shape-picking test) and set a
  `waf_pass` cookie once a person passes it in a browser. The manifest's signs read the page's answers
  (`{ status, type, data }`) as the library reads a request's: a 403 whose text says captcha, challenge or verif(y),
  or a 403 with a page of HTML, is the `check` error, naming the site's front page, where the person passes it; a
  429 is `throttled`. The source reads the rest itself: a 404 is `not-found`, anything else outside 2xx
  `unavailable`.
- **Tags beyond its genres** (some 470) are left out by name, typed (`exclude`): each looked up as a tag searched for is, and sent in `genres_ex[]`.
- **Its front page's rankings** ("Most Recent Popular", "Most Follows, New Comics", each by day, week and month) are `/titles/top`, one part
  each, which takes no words but a rating (`content_ratings[]`) and a type (`types[]`). Unasked, they leave `erotica` and `pornographic` out, as the front page does
  (its page cases' `how`): the source asks for all four, as a source starts with every title. Its Browse page has a "Hot" switch, which its lists and searches take (`hot`). The front page's Latest Updates is
  the latest with that switch on (its request has `sort=hot`), and not the list `latest`.
- **Titles like another** cost a request of their own per title, and the library doesn't show them: left out (2026-12-25).
- **Read top to bottom** where the site's own formats say "Long Strip".
