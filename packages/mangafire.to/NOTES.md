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
- **Two families of chapter ids.** The site's own pages moved (December 2026) to a newer API of their own
  (`/api/v2`, answers encoded, signed inside an obfuscated client) whose chapter and volume ids are letters and
  digits; this source reads the JSON API under `/api/` that the reference still reads, whose ids are numbers.
  Today's galleries are kept under the newer ids (`{hid}~{letters-and-digits}`) and, older still, under a bare
  number. So this source's chapter refs are not today's, character for character (S9.2): the title's ref is,
  and every chapter's gallery is moved.
- **Moved, never guessed.** No rule turns either older id into the API's, so `moved` answers the series and a
  match for every gallery kept as today's (`kind: 'chapter'`), whatever its ref: its number, kind and language
  (the site's code read as the model's), when it was posted (`createdAt`, or `created_at`, seconds or
  milliseconds: the site kept a release's time through both changes), whether it was the official release
  (`type`), and, for a bare number, that number as the API's id (`chapterId`, a volume's as `v-` plus the
  number less 900000000000): the bare numbers are of the site's earlier JSON era, whose ids the API still
  answers, but nothing proves every one is, so the id only breaks a tie the time didn't. A gallery the list
  doesn't match stays as it is. A title's gallery (`kind: 'title'`) and the source's own chapters (no `kind`)
  answer `null`.
- **Addresses read.** `/title/{hid}-{slug}`, its `/chapter/{id}` and `/volume/{id}` with a number for an id,
  the older `/title/{hid}-{slug}/{id}-chapter-{n}-{lang}`, and the site's addresses before its rebuild
  (`/manga/{slug}.{hid}`, `/read/{slug}.{hid}/{lang}/chapter-{n}`, which name no chapter's id and open the
  title). A `/chapter/` or `/volume/` address with a newer id (letters and digits) opens its title: no answer
  of the API names that id.
- **Addresses written.** A chapter's as the reference writes it, `/title/{hid}-{slug}/{id}-chapter-{n}-{lang}`,
  where what was kept gives its number and language (else `/chapter/{id}`); a volume's `/volume/{id}`; a
  gallery not yet moved, the site's own page for its newer id. The address forms are several, and a chapter's
  needs its number and language from what was kept, so `link` and `reads` stay functions: the template `{ref}-{slug}`
  now fits a title's address, but no template says the rest.

## What's odd

- **Chapters come twice.** Many numbers have an official and an unofficial release, both listed by the site
  (`type`: `official` or `unofficial`). The source lists both, as the site does, keeps `type` in the
  chapter's `extra`, and says who released each in `groups` (`Official`, `Unofficial`), as the reference
  puts `type` in its chapters' scanlator, so the two of a number can be told apart.
- **Volumes are a list of their own** (`/titles/{hid}/volumes`), in every language at once and in one answer.
  The roster asks it once, after the last part of the chapters, and keeps the chosen languages' volumes.
- **Languages.** The site serves a title's chapters one language a request. The source reads the person's
  languages from its setting (`languages`, English by default); with none chosen, every language the title has.
  Lists and search ask for titles with chapters in those languages (`languages[]`), as the reference does.
- **Pictures are on several hosts:** covers on `s.mfcdn.nl`, pages on numbered domains: the recorded answers
  show `mfcdn1.xyz` and `mfcdn2.xyz` (servers `l1n`, `pw6`, `q73`), so the pages' host is `*.mfcdn#.xyz`.
- **Covers:** a card takes the poster at the size the site's own cards show (`medium`, 300px wide), an item
  the full one (`large`).
- **Cards carry details** (`type`, `status`, `year`, `rank`), so `details` is `inline`. `chapterUpdatedAt` is a
  relative wording ("1w ago") and is left out; `latestChapter` is a chapter's number, not a count.
- **Status filter ids** are the site's own (`on_hiatus`, `not_yet_released`).
- **Orders** are the reference's (`Filters.kt`): `relevance`, `chapter_updated_at` (latest), `views_30d`
  (popular), `created_at` (the `new` list), `score` (`rated`). It also lists `views_7d`, `views_total`,
  `follows_total`, `title` and `year`, not declared here: each would need a case of its own.
- **The chapter list** asks only the chosen languages the title has, where what was kept names them (the
  title's own languages where none of the chosen is), and asks no volumes where what was kept says the title
  has none (`hasVolumes`).
- **Search by tag** finds genres and themes by their ids, from the reference's list of them (`Filters.kt`). A
  name not in it finds nothing.
- **Not found** is a 404 with `{"message": "No query results for model …"}`.
- **The check.** The site may answer 403 `{"error":"captcha_required"}` (a shape-picking test) and set a
  `waf_pass` cookie once a person passes it in a browser. The source declares the answer as a `check` sign and
  sends the sources' session to `mangafire.to`. No reference names the page where a person passes it, so the
  sign names the site's front page, as the spec says where nothing more is known (the site's own pages ask
  its API at once, so the front page meets the same check).
