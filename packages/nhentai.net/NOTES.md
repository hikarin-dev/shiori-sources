# nhentai.net

What was learned about the site while writing this source.

## References

Of the three the playbook names, none stands for this site: Keiyoushi's collection has no nhentai extension
(`src/all/nhentai` is gone from `keiyoushi/extensions-source`), gallery-dl has no extractor for it any more
(`gallery_dl/extractor/` has no `nhentai.py`, and none in its history the API can find), and Kotatsu's parser
reads the site's HTML pages, not the API the site publishes. The site's own published API (v2) is the source of
truth here; its documentation lives on the site itself (`https://nhentai.net/api/v2/docs`, with `openapi.json` and
a changelog beside it), which this build didn't fetch (the site is asked only through the recorder). Its contents
were read from a public transcription and from clients that use it, as the playbook allows. Facts only, no code.

- nhentai's API v2 documentation: https://nhentai.net/api/v2/docs (Swagger UI; `openapi.json` and `changelog` beside
  it). Named here as the basis of the buckets (`published`); read through the transcription below.
- koishi-plugin-nhentai-downloader, "nhentai API v2" (MIT), a transcription of the site's `openapi.json` (version
  `2.0.0+55dd2ba`) and changelog, checked against the site on 2026-10-03:
  https://github.com/YuzuharaYuka/koishi-plugin-nhentai-downloader/blob/52f07fd598376ca0fd3b2b04b84dd6de252207e2/docs/nhentai-api-v2.md
  Facts taken: the API's root `https://nhentai.net/api/v2`; the rule that a client names itself (`AppName/version
  (contact)`) and never poses as a browser; the key as `Authorization: Key <key>`, made in the account's settings;
  the published limits by address, per IP, signed out (search 10 a minute, a gallery 20, the newest list 15, tagged
  15, related 12, popular 8; with a key about twice that), and that only a 429 carries `retry-after` and the limit's
  headers; `/config` handing out the picture servers (`image_servers`, `thumb_servers`, `i1`–`i4`, `t1`–`t4`) and the
  site's ask that clients use the `path` the API gives rather than guess one; a gallery
  (`GalleryDetailResponse`: `id`, `media_id`, `title {english, japanese, pretty}`, `cover`, `thumbnail`,
  `scanlator`, `upload_date` in seconds, `tags` with `id`, `type`, `name`, `slug`, `url`, `count`, `num_pages`,
  `num_favorites`, `pages` with `number`, `path`, `width`, `height`, `thumbnail` as a path), with `include=related`
  answering its similar galleries in the same request; a list's item (`GalleryListItem`: `id`, `media_id`,
  `english_title`, `japanese_title`, `thumbnail`, `num_pages`, `num_favorites`, `tag_ids`); a paged answer
  (`result`, `num_pages`, `per_page`, `total`); `/galleries?page=` (newest first, 25 a page); `/search?query=&sort=&page=`
  (25 a page; `query` can't be empty; sorts `date`, `popular`, `popular-today`, `popular-week`, `popular-month`) and
  its syntax (words, `"phrase"`, `-term`, `tag:"…"`, `artist:`, `language:`, `pages:>10`, `uploaded:<7d`);
  `POST /galleries/{id}/download?format=zip` (a key needed, 10 every 5 minutes) answering `{ url, expires_at }`, an
  address on a picture server that lasts about two minutes, whose zip holds `meta.json` and the pages named by their
  number and their own extension (`1.webp`, `3.png`); the CDN's own throttle (429, and short bans for clients far
  faster than a reader).
- Mihon's nhentai extension, kept in Keiyoushi's lineage by Komikku's maintainers (Apache-2.0):
  https://github.com/yuzono/cursed-manga-extensions/blob/21c69787b53f9922fd449fcc531cdef9229dd852/src/all/nhentai/src/eu/kanade/tachiyomi/extension/all/nhentai/NHentai.kt
  with `Dto.kt`, `Filters.kt` and `Utils.kt` beside it. Facts taken: its pace, one request a second to the site
  without a key and four with one (the basis of `pace`:
  https://github.com/yuzono/cursed-manga-extensions/blob/21c69787b53f9922fd449fcc531cdef9229dd852/src/all/nhentai/src/eu/kanade/tachiyomi/extension/all/nhentai/NHentai.kt#L81-L83, and of `auth.pace`); the newest list from `/galleries`, and in one
  language from the search (`language:{english|japanese|chinese}`); the popular list as a search ordered `popular`;
  pictures and thumbnails at `{server}/{path}` on a server `/config` names; the key sent only to the API's addresses;
  a 401 with a key meaning the key is wrong; `/g/{id}/` as a gallery's page; the search's sorts as it names them.
- Aidoku's nhentai source (Apache-2.0):
  https://github.com/Aidoku-Community/sources/tree/4f8922e1c939285ce6687e4af225d22d0deec093/sources/multi.nhentai
  Facts taken: `/api/v2/galleries/{id}` holds the pages since `/galleries/{id}/pages` went (its commit 9c44716);
  `/search` with `sort` `date`, `popular-today`, `popular-week`, `popular`; tags searched as `tag:"…"`, left out as
  `-tag:"…"`, and `artist:`, `group:`; a tag's `type` (`tag`, `artist`, `group`, `parody`, `character`, `category`,
  `language`) and the language tags `translated` and `rewrite`, which name no language; a page's path relative to a
  picture server; `/g/{id}` as a gallery's link.
- nhviewer-universal, `API-README.md` (MIT): https://github.com/ttdyce/nhviewer-universal/blob/127bdb0ba7a5cfd0c3c5f00214d69e51e808f29a/API-README.md
  Facts taken: the official v2 docs' address and that the key is optional, sent as `Authorization: Key …`; the
  numbered picture and thumbnail servers.
- Kotatsu's NHentaiParser (GPL-3.0), read and not followed (it reads the HTML pages):
  https://github.com/KotatsuApp/kotatsu-parsers/blob/master/src/main/kotlin/org/koitharu/kotatsu/parsers/site/galleryadults/all/NHentaiParser.kt
  Facts taken: 25 galleries a page, the sorts `popular`, `popular-today`, `popular-week`.
- The site's own `openapi.json` (version `2.0.0+566db38`), as a public client keeps a copy of it:
  https://github.com/Miuzarte/NHentai-go/blob/5522e64480494961913af46602f64dd280f5cb6a/api/openapi.json
  Facts taken: each address's published limits, signed out and with a key (`GET /galleries/{id}` 20 and 45 a minute,
  `GET /galleries` 15 and 30, `GET /search` 10 and 20, `GET /tags/ids` 15 and 15, `GET /user` 45 a key owner,
  `POST /galleries/{id}/download` as zip or cbz 10 in five minutes an IP and 10 in five minutes a key owner);
  `GET /user` answering the key's own profile (`UserMeResponse`: `id`, `username`, `slug`, …; the one first-party
  address the site lets third-party clients use) and 401 with no key; `/tags/ids` taking at most 100 ids.
- Cloudflare's documentation of how a challenge page is told apart (`cf-mitigated: challenge`):
  https://developers.cloudflare.com/cloudflare-challenges/challenge-types/challenge-pages/detect-response/
  The site is behind Cloudflare (the transcription names its 521, 522 and 524); the `check` sign is that header.

## Continuity

Today's refs, page keys and kept shapes are those `kept/nhentai.net/` and `today.json` show: the key
`nhentai.net`, the gallery's number as the ref, `sourceMetadata` holding the API's own objects (`id`, `media_id`,
`title`, `tags`, `num_pages`, `num_favorites`, `upload_date`, `pages` with `path`). An item keeps the same shape
(`extra`), so `derive` reads both, and `pages` reads the pages from what was kept with no request.

Stored pages are keyed `https://i.nhentai.net/galleries/{media_id}/{n}.{ext}`: the picture's own address, with the
gallery's `media_id`, which isn't its number. The template names it as the value the gallery keeps,
`{extra.media_id}`: an item's `extra` and today's `sourceMetadata` both hold `media_id` at their top (a string from
the API, a number in some of today's galleries; the key reads the same).

## Pace

One request a second to the site (`reference`: Mihon's extension, without a key), within the site's own published
limits, which are per address, each a bucket of its own, in this order (the first that fits holds a request): the
download (`POST /galleries/{id}/download`, 10 in five minutes, so 2 a minute), a gallery (`GET /galleries/{id}`, 20),
the newest list (`GET /galleries`, 15), the search (10), the tags' names (`/tags/ids`, 15) and the key's profile
(`/user`, 45). Pictures keep the library's three at once; the site asks only that clients don't go far faster than a
reader.

With a key (`auth.pace`, `auth.buckets`): four requests a second (Mihon's, with a key), and the site's published
limits for a key: a gallery 45, the newest list 30, the search 20, the download still 10 in five minutes (a key
owner's), the tags' names 15, the profile 45.

## What's odd

- **Lists carry tag ids, not names.** A list's item has `tag_ids` only. Cards carry their title, thumbnail, page
  count, favourites and language (by its tag's id) at once; their tags come apart (`details: 'apart'`): `detailsOf`
  asks `/tags/ids` for the whole part's ids together (100 a request, at most 3 a part, 15 requests a minute), and
  keeps the last 1000 names met (`h.cache`, an hour) so a later part asks only for those it hasn't met. A card keeps
  its ids in `extra` for that. Today's extension does the same, with its names kept in memory.
- **A person and a language in the search.** An artist is a person in the role `art`, searched as `artist:"…"`
  (`search.people`); a language is `language:english`, `japanese` or `chinese` (`search.languages`), the same terms
  the language filter writes. A group is a tag of the kind `group` (`group:"…"`), as before. The scanlator has no
  namespace in the search, so a translator can't be searched for. Cases: `search-artist` (the artist's six
  galleries, one part), `search-language` (the same request as `latest-japanese`, so nothing more asked).
- **A gallery's addresses.** `reads` takes any path under `/g/{id}` (the gallery's page, its pages', anything
  further), as today's extension reads them.
- **The search can't be asked with no words.** With none (a list, or a search of filters only) the source asks
  `pages:>0`, the site's own syntax for every gallery.
- **Lists and filters.** The newest list is `/galleries`; the popular ones (now, this week, this month, all time)
  and any list with a filter chosen are the search in that order. Filters are terms of the same search: a language
  (`language:english`), a category (`category:manga`: the site has three, `/tags/category` says, and the names of the
  others its galleries once had find nothing, 2026-12-25), the least and the most pages (`pages:>=50`), the
  least and the most favourites (`favorites:>=1000 favorites:<=1010`, both taken, 2026-12-26), when it was posted, and tags left out (comma-separated: under `-tag:`,
  `-parody:`, `-character:` and `-group:`, or the one typed before it). Oldest first is the search by date from its last page back (`num_pages`; page 26,754 answers, 2026-12-26). The search counts a date back from now (`uploaded:<=240h`)
  and reads any number over 5000 as 5000 (`favorites:>=20000` finds what `>=5000` does; an age of more hours is asked in days), 2026-12-25. A gallery the person's blacklist hides (`blacklisted`, with a key) is
  left out of a part.
- **Category and rating.** The category is the site's category tag (`artistcg` is `artist cg`, `asianporn`
  `asian porn`, declared), and `non-h` is `misc`, as today's galleries have it. The site is for adults, so every
  gallery is rated `pornographic` but a `non-h` one, `suggestive`: today's rule (the shared one for adult
  archives).
- **Titles.** `title.english` is the gallery's title in Latin letters (often Japanese written so, with the circle
  and language in brackets), `title.japanese` the original's; the first is the title, the second an alternative in
  Japanese. `pretty` is the first without its brackets and is left out.
- **Pictures' servers** come from `/config` (kept an hour) and a picture is asked on one of them, picked by its
  path, so the same picture is always asked of the same server. A server that refuses a picture (403, 404) is
  dropped: `/config` is asked once more and the picture tried once more.
- **`scanlator`** is who translated it, where the site says: a person with the role `translator`.
- **Popular.** The front page's "Popular Now" is five galleries of its own (`/galleries/popular`), the list `popular-now`: not the first of
  `popular-today`, which is the source's `popular`. The other orders are a week, a
  month and all time. The popular orders end after 20 pages (500 galleries): the site's `num_pages` says so, and the
  last part answers `next: null`.
- **Doubled extensions.** A cover's and some thumbnails' paths end `.webp.webp` (`cover.webp.webp`, `2t.webp.webp`);
  the site serves them so, and they're asked as given (recorded: both answer a webp).
- **Languages.** The site has sixteen language tags (`/tags/language`), and its search finds galleries by five: Japanese, Chinese, English,
  Ukrainian (6) and Arabic (2). A gallery tagged `translated` may keep the original's `japanese` beside its own (all the Ukrainian ones do): the other
  is its language. One with two languages and no `translated` has the first the site names.
- **A card's language** is read from its `tag_ids`, by the site's language tags (145695 Ukrainian and 141693 Arabic by `/tags/language`; 12227 English, 6346 Japanese,
  seen in the recorded galleries' tags; 29963 Chinese, as nhviewer-universal's notes name it and the recorded
  `/tags/ids` answer confirms). `translated` (17249) and `rewrite` name no language: they're kept as tags of the kind
  `other`, as today's galleries keep them among their tags.
- **The parody `original`** is the site's word for a work that parodies nothing; it's kept as the site gives it.
- **Covers and thumbnails are larger than the API says** (a cover listed 350×496 came 700×992): the API's sizes are
  layout sizes. Pages' sizes are their own and are given as `pageHints` and with each page.
- **A gallery's file needs a key.** `POST /galleries/{id}/download?format=zip` answers 401 `{"error":"Authentication
  required"}` signed out (recorded), read as `sign-in`. With a key it answers a signed address on a picture server
  that lasts about two minutes; the zip's pages are named `{n}.{ext}`, beside a `meta.json`.

## What the site has that this source doesn't use

- `/galleries/tagged?tag_id=` (a tag's galleries by its id, in the same five orders): the search's `tag:"…"` finds
  the same by name in one request, so a tag's id is never needed.
- `/galleries/{id}/comments`, `/galleries/random`, `/galleries/popular` (the front page's few "popular now",
  unpaged: the `popular-today` search pages the same order).
- With a key: favourites, and `cbz` and `torrent` files (the archive asks a `zip`: the pages and a `meta.json`,
  which the library skips; today's extension asks a `cbz`, the same pages with a `ComicInfo.xml`). None of the rest
  is a thing the model has.

## What waits

- **The API key.** Declared (`auth` of the kind `key`, the setting `key`, sent as `Authorization: Key …` to
  `nhentai.net` only). It unlocks the whole-gallery file (`archive`, S3.11) and higher limits (`limits`); `account`
  (S7.2) says whose it is. Both cases ran signed in on the real site on 2026-12-22 and answered the same; signed out,
  `archive` fails as `sign-in` and `account()` is `null` (`/user` answers 401). Not yet tried on the real site: the
  app downloading and unpacking a whole file.
