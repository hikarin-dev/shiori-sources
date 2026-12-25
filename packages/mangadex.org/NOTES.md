# mangadex.org

What was learned about the site while writing this source.

## References

- Keiyoushi extensions, MangaDex (the reader-extension collection's source):
  https://github.com/keiyoushi/extensions-source/tree/main/src/all/mangadex, chiefly
  https://github.com/keiyoushi/extensions-source/blob/main/src/all/mangadex/src/eu/kanade/tachiyomi/extension/all/mangadex/MangaDex.kt
  (with `Dto.kt`, `Filters.kt`, `build.gradle.kts` beside it). Facts taken: the API's endpoints and
  parameters, 3 requests a second on `api.mangadex.org`, 20 titles a list page, the feed at 500 chapters a
  request, the "no group" placeholder group, an external chapter with no pages (or one replaced page) being
  unreadable, MD@Home base addresses reused for 5 minutes, the languages MangaDex serves and their codes.
- gallery-dl, MangaDex extractor: https://github.com/mikf/gallery-dl/blob/master/gallery_dl/extractor/mangadex.py
  Facts taken: `data` is the original pages (`data-saver` the reduced ones), a 429's wait is in
  `X-RateLimit-Retry-After`, a chapter with an `externalUrl` and no pages is read on the publisher's site.
- MangaDex API documentation, limits: https://api.mangadex.org/docs/2-limitations/
  About 5 requests a second an address; `GET /at-home/server/{id}` 40 a minute; `X-RateLimit-Remaining` and
  `X-RateLimit-Retry-After` (a UNIX time); a 429 for `*.mangadex.org`, then a temporary ban answered as 403;
  a `User-Agent` is required and must not be a browser's posed; `offset + limit` at most 10 000.
- MangaDex API documentation, reading a chapter: https://api.mangadex.org/docs/04-chapter/retrieving-chapter/
  Page address `{baseUrl}/data/{hash}/{file}`; the base address is good for 15 minutes, after which a 403
  says to ask `/at-home/server` again; each picture from a base address not on `mangadex.org` is reported to
  `POST https://api.mangadex.network/report` with `url`, `success`, `cached` (`X-Cache` starts `HIT`), `bytes`
  and `duration`.
- MangaDex API documentation, search: https://api.mangadex.org/docs/03-manga/search/
  `title`, `includedTags[]` by the tag's id (from `GET /manga/tag`), `status[]`, `publicationDemographic[]`;
  the list's own order is the latest uploaded chapter first; pornographic titles are hidden by default.
- MangaDex API documentation, enumerations: https://api.mangadex.org/docs/3-enumerations/
  Language code exceptions (`zh` Simplified, `zh-hk` Traditional, `pt-br`, `es-la`, `ja-ro`, `ko-ro`,
  `zh-ro`), content ratings, demographics, statuses, the orders and the relations.

## Continuity

Today's refs, page keys and kept shapes were read from the continuity sheet of the app's repository
(`plans/source-spec-research/continuity/mangadex.md`) and from the code it cites. Today's galleries carry the
source key `mangadex.org`, which is this package's id (S9.1).

## What's odd

- **A series is every language at once.** MangaDex keeps one title with its chapters in many languages. The
  source reads the person's chapter languages from a setting (`languages`, as the site's own "chapter
  languages" choice; none chosen, every one), and lists, searches and rosters ask for those alone. A title
  says which it has (`availableTranslatedLanguages`).
- **Two kinds of id look the same.** A title and a chapter are both UUIDs. Galleries people already have are
  mostly chapters (keyed by the chapter's UUID) and some titles. `item` takes either: what was kept says
  which (today's `sourceMetadata` carries `kind`, `mangaId`, `chapterId`), and a bare id is tried as a title,
  then as a chapter.
- **A chapter's address doesn't name its series.** `reads` answers the chapter's id as the ref to open, with
  `{ kind: 'chapter' }` kept, and `item` finds the series from the chapter (one request more).
- **Two qualities**, both in one answer of `/at-home/server`: `data`, the files as uploaded, which the site's reader
  shows, and `dataSaver`, lighter copies under `/data-saver/` with names of their own (the setting `quality`).
- **Pages are on MangaDex@Home nodes** whose base address is handed out per chapter by `/at-home/server`, is
  good for a while (kept 5 minutes in `h.cache`, the reference's span) and can sit on any port. A page is
  `{ chapter, file }`; `page` asks for the base address, fetches the original (`data`), on a refusal asks for a
  new base address once and tries once more, and reports each transfer as the delivery network asks.
- **Descriptions are Markdown.** Links, emphasis, rules and headings are read into plain text.
- **External chapters** (an `externalUrl` and no pages of its own) are listed with the lock `external`.
- **Volumes.** A release with a volume number and no chapter number is a whole volume (`kind: 'volume'`),
  as today's galleries treat it; it's listed after the chapters. The site has no other mark of a volume
  release. The one example found (case `chapters-volume`, Isekai Ojisan) is a collab special filed under
  volume 0 with no chapter number: the feed gives it first (it's ordered by volume) and the source lists it
  last, as "volume 0". No whole-volume release in English was found to record.
- **The feed's `includeEmptyPages` and `includeExternalUrl` are three-way.** Left out, the feed gives every
  chapter; `1` gives the empty or external ones alone (seen in this build's first recordings, which listed
  nothing but external chapters), `0` leaves them out. The source leaves both out.
- **Chapters the site has taken down** (`isUnavailable`) are left out, as the API leaves them out by default:
  the model has no lock for a chapter that is gone for good. A title can so list a language
  (`availableTranslatedLanguages`) and have no chapter in it to read.
- **The transfer report** (`api.mangadex.network/report`) answered 522 to the reports the tester sent while
  this source was first recorded. The tester has sent none since: what it reported was of a stand-in. Whether
  the site takes the report as the source writes it is first seen from a host.
- **Covers** are the original file at `uploads.mangadex.org/covers/{title}/{file}`.
- **A search takes every order the site has** (thirteen, each way of seven) with every filter, all in one request; a person is
  looked up by `GET /author?name=` first (one request more), and asked as author or artist by their id.
- **Recordings:** the scanlation groups' `contactEmail` is emptied in them; the source doesn't read it.
- **Links to other sites** (`attributes.links`) are ids or addresses by a key of the API's own. A key whose site isn't known for
  certain (`bl`) is left out. MangaUpdates' older ids are whole numbers, at another address than its newer ones.
- **Tags** are 77, in four groups, each a filter with its leave-out (`GET /manga/tag` gives their ids).
- **Popular new titles** are the most followed of the titles added in the last month (`createdAtSince`), counted in whole days, so
  that a day's requests are one.
- **The staff's lists** (Recommended, Self-Published, Seasonal) are public lists of one account of the site's own (`GET /user/{id}/list`,
  kept an hour), read that way by three public projects: https://github.com/AntsyLich/mangadex-seasonal,
  https://github.com/inkdex/general-extensions and https://github.com/AndyHazz/bookshelf.koplugin. A season's list stays when the next is
  made, so the newest is told by the season and the year in its name.
- **The most mature rating is left out unless asked for**, so every request names all four: a person sees more than the site shows a
  visitor, and the filter chooses.
- **A chapter with no pages and no address elsewhere** isn't up yet, and is left out. When one was posted is `readableAt`: `publishAt` may
  lie years off for one that is a link for good.
- **A guest who reads for a while** is asked by the site's own reader to sign in ("You have reached the read limits for guests", seen
  2026-12-25). No request of the source was refused.
- **What's left out:** stats (they cost a request of their own, and the library shows none), and the alternative "first volume" covers.
