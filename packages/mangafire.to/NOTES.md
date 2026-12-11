# mangafire.to

What was learned about the site while writing this source.

## References

- Keiyoushi extensions, MangaFire (multi-language): https://github.com/keiyoushi/extensions-source/tree/main/src/all/mangafire,
  chiefly https://github.com/keiyoushi/extensions-source/blob/main/src/all/mangafire/src/eu/kanade/tachiyomi/extension/all/mangafire/MangaFire.kt
  with `Dto.kt`, `Filters.kt`, `VrfSigner.kt`, `ChallengeSolverInterceptor.kt` and `build.gradle.kts` beside it, read at
  commit `3a59f85357` (2026-12-07). Facts taken: the JSON API under `/api/` (`titles`, `titles/{hid}`,
  `titles/{hid}/chapters`, `titles/{hid}/volumes`, `chapters/{id}`, `volumes/{id}`), its parameters (`languages[]`,
  `order[…]`, `page`, `limit`, `keyword`, `types[]`, `genres_in[]`, `statuses[]`, `content_rating[]`), `meta.hasNext`
  and `meta.lastPage`, two requests a second (`rateLimit(2)`), `Accept: application/json`, a `Referer` of the site's
  home on every request (`KeiSource.headersBuilder`), the site's language codes (`es-la`, `pt-br`), the statuses'
  words, the genres' ids, and the signature `vrf` (below). Also that a 403 answering `{"error":"captcha_required"}`
  is the site's shape-picking check, passed in a browser (the `waf_pass` cookie).
- The history of that folder: https://github.com/keiyoushi/extensions-source/commits/main/src/all/mangafire. Facts
  taken: the site was rebuilt on this JSON API in July 2026 (commit `f91a65fb31`, 2026-07-08), the signature was
  added on 2026-07-26 (`eafc5c6733`) and is unchanged since; before that the site's older `ajax` API was signed by
  other means (`6a86fa9536`, 2025-10-11; `e2cc323da5`, 2025-11-04, which read the signature from a hidden page);
  pages stopped being scrambled with the rebuild (`ImageInterceptor.kt` removed in `f91a65fb31`).
- Keiyoushi's browser headers, for what an XHR sends: https://github.com/keiyoushi/extensions-source/blob/main/core/src/main/kotlin/keiyoushi/network/BrowserHeaders.kt
  and https://github.com/keiyoushi/extensions-source/blob/main/core/src/main/kotlin/keiyoushi/source/KeiSource.kt
  (no `X-Requested-With`; `Referer` the home).
- gallery-dl, MangaFire extractor: https://github.com/mikf/gallery-dl/blob/master/gallery_dl/extractor/mangafire.py
  Facts taken: the site's older addresses, `/manga/{slug}.{hid}` and `/read/{slug}.{hid}/{lang}/chapter-{n}`, so the
  title's `hid` outlived the rebuild. It still reads the older `ajax` API, which the site no longer serves.

## The signature

Every request under `/api/` carries a parameter `vrf`. It is made from the request's path after `/api` and its
parameters sorted by name, written `name=value` joined by `&` (a list's names numbered: `languages[0]`,
`languages[1]`), as UTF-8 bytes put through three rounds; in each round every byte becomes
`table[(byte ^ key[i mod key length] ^ previous output byte) & 255]`, the first "previous" being the round's own
starting byte; the result is written in URL-safe base64 without padding.

- **Where it came from:** the algorithm and the three rounds' tables, keys and starting bytes are the site's own
  client's, as `VrfSigner.kt` (above) records them. The source's code is its own; the values are the site's.
- **Why it's carried, not asked through a site page:** a request signed here is one request. A site page would load
  the site's page (its document, scripts and styles, each a request on the sources' session) before it could sign
  anything, and would have to reach into the site's bundled client to find its signer, which is as tied to the
  client's build as the tables are. The tables have held since the site's July 2026 rebuild (above). When the site
  changes them, every request answers 403 and the source fails as `unavailable`: the repair is the new rounds.

## Continuity

Today's refs, page keys and kept shapes were read from the site's continuity sheet (not part of this repository).
Galleries carry the key `mangafire.to` (this package's id), refs `{hid}` for a title, `{hid}~{id}` for a chapter
and `{hid}~v-{id}` for a volume, and page keys `mangafire://{hid}/{id}/{n}.{ext}` (`continuity.pageKey`).

- **Kept shapes.** A title's gallery keeps `{ kind: 'title', titleHid, title }`, a chapter's
  `{ kind: 'chapter', seriesSourceId, titleHid, chapterId, language, title, chapter }`, where `title` is the API's
  title with its own names (`title`, `contentRating`, `altTitles`, …) or the earlier names (`name`,
  `content_rating`, `alt_titles`). An item keeps the first shape, with the API's title as it came. `derive` and
  `item` read `titleHid` and `title` from either.
- **Older refs.** Some galleries are kept under a chapter's id alone (digits), or a volume's id plus
  900000000000, with the title's `hid` in `titleHid`. `moved` writes them as `{hid}~{id}` and `{hid}~v-{id}`.
  This takes the older ids to be the site's chapter and volume ids of today: the chapter ids the API answers now
  are the same kind of number (seven digits, as `7978879`), the volume ids are small enough to have needed the
  offset, and the site's own reader addresses before the current `/chapter/{id}` form held the same id
  (`/title/{hid}-{slug}/{id}-chapter-{n}-{lang}`, as the reference still writes them). It is not proved: the
  continuity sheet says today's code moves them by matching number, time and type instead.
- **Addresses read.** `/title/{hid}-{slug}`, its `/chapter/{id}` and `/volume/{id}`, the older
  `/title/{hid}-{slug}/{id}-chapter-{n}-{lang}`, and the site's addresses before its rebuild (`/manga/{slug}.{hid}`,
  `/read/{slug}.{hid}/{lang}/chapter-{n}`, which name no chapter's id and open the title). A title's address
  holds its slug in the same segment as its id (`29rn4-firefly-wedding`), which a template can't split, so
  `link` and `reads` are functions.

## What's odd

- **Chapters come twice.** Many numbers have an official and an unofficial release, both listed by the site
  (`type`: `official` or `unofficial`). The source lists both, as the site does, and keeps `type` in the
  chapter's `extra`: the model has no field for it, and it isn't a group's name.
- **Volumes are a list of their own** (`/titles/{hid}/volumes`), in every language at once and in one answer.
  The roster asks it once, after the last part of the chapters, and keeps the chosen languages' volumes.
- **Languages.** The site serves a title's chapters one language a request. The source reads the person's
  languages from its setting (`languages`, English by default); with none chosen, every language the title has.
  Lists and search ask for titles with chapters in those languages (`languages[]`), as the reference does.
- **Pictures are on several hosts:** covers on `s.mfcdn.nl`, pages on `*.mfcdn1.xyz` and `*.mfcdn2.xyz` (seen:
  `l1n`, `pw6`, `q73`). A page server on another domain (`mfcdn3.xyz`, say) would be refused until it's declared.
- **Cards carry details** (`type`, `status`, `year`, `rank`), so `details` is `inline`. `chapterUpdatedAt` is a
  relative wording ("1w ago") and is left out; `latestChapter` is a chapter's number, not a count.
- **Status filter ids.** The site's `on_hiatus` and `not_yet_released` aren't ids the manifest allows (an id is
  lower case, digits and hyphens), so the options are `hiatus` and `upcoming`, written as the site's words in
  the request.
- **Search by tag** finds genres and themes by their ids, from the reference's list of them (`Filters.kt`). A
  name not in it finds nothing.
- **Not found** is a 404 with `{"message": "No query results for model …"}`.
- **The check.** The site may answer 403 `{"error":"captcha_required"}` (a shape-picking test) and set a
  `waf_pass` cookie once a person passes it in a browser. The source declares the answer as a `check` sign and
  sends the sources' session to `mangafire.to`. No reference names the page where a person passes it, so no
  page earns the pass yet.
