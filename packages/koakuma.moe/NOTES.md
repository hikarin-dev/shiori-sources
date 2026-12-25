# koakuma.moe

What was learned about the site while writing this source (2026-12-21 to 2026-12-24).

## References

- The site's own description of its API, version 1, `https://koakuma.moe/api/v1/openapi.yaml` (its pages: `https://koakuma.moe/api/docs`), asked once
  through the recorder. Facts taken: `GET /galleries` with `page[number]` (to 10,000), `page[size]` (to 48), `sort` (`-published_at`,
  `-popularity`), `filter[window]` (`day`, `week`, `month`, `halfyear`, `year`, for popularity alone), `filter[q]` (never with
  popularity), `filter[cat]` (Manga 1, Doujinshi 2, Artist CG 4, Non-H 8, Cosplay 16) and `filter[lang]` (ISO 639 codes, by commas);
  what a gallery is there; that a signed-out list is given no tags; `filter[id]` (to 48) and `include=tags`, which are; its limits, 120 requests a minute for one address and a
  search every 3 seconds (the basis of the bucket); 429 with `Retry-After`; and its errors `/api/v1/problems/age-gate` and
  `/api/v1/problems/human-check` (two of the `check` signs).
- Keiyoushi's Koakuma extension (Apache-2.0), at commit `df1599af46777c1c63f36341fd3fe30560feeb8b`:
  https://github.com/keiyoushi/extensions-source/blob/df1599af46777c1c63f36341fd3fe30560feeb8b/src/all/koakuma/src/eu/kanade/tachiyomi/extension/all/koakuma/Koakuma.kt#L69-L71
  Facts taken: two requests a second (the basis of `pace`); the reader at `/g/{id}/read/1`, whose previews
  (`a[data-reader-preview][data-src]`) name every page's picture; its daily check, a form posted to `/clearance`.

## What's odd

- **Three things may stand before a page.** A check that passes by itself in a real page ("re not a bot!"), kept in the browser's
  session, so the source declares a page of the site that earns it. An 18+ page (a form posted to `/age`), and in the reader a check
  once a day (a form posted to `/clearance`): a person passes those two, on the site, and the source says so.
- **A list of the API's gives no tags signed out; galleries asked by their numbers do.** `GET /galleries?filter[id]=` takes up to 48 and
  needs no key; with `include=tags` it says every tag of each, its people, its other title and its language. It isn't counted as a search.
  So a part's cards are one request (`details: apart`): 24 of a list's, 48 of the search's. The tags came out the same as the
  galleries' own pages' (2026-12-24). A gallery that is gone or merged is left out of the answer, and its card stays as it was.
  (Until 1.3 this said there was no such request, and each card's page was asked: the API's description hadn't been read whole.)
- **A key adds nothing a source reads** (the same description): 240 requests a minute for 120, and the member's own favourites, history,
  ratings, followed tags and saved searches. No request gives an address of a page's picture, or a gallery as one file.
- **A search reads the site's own search page** (`/browse?q=`), not the API: the page takes nine orders and its categories,
  languages, collections and "only show" with any words, where the API takes few of them and no popularity with words (2026-12-24).
  The lists stay the API's. The search's own help lists its words for numbers and days (`pages:`, `favorites:`, `rating:`, `uploaded:`): each is
  a filter. `uploaded:<=2025-01-15` and `>=2025-01-15` both take the whole of that day, in UTC (recorded 2026-12-25).
- **A gallery's page shows its first 24 thumbnails**, and the rest at `?page={n}`, 24 a page: `thumbs` goes on by them.
- **Popular** is a list for each of the API's windows (`filter[window]`), this week's the site's own first.
- **A gallery's language** in the API is a flag's code (`jp`), not a language's: its name is read.
- **A gallery's other versions** (other translations of it) are on its page, "Other versions": each a gallery of its own, with
  its title, pages and language (the flag's name), and each links the others back. The API's `related-list` says no more.
- **A gallery replaced by a newer version** links the older one ("Previous version"); one merged into another answers 301 with
  the other's address.
- **The site took over from two older ones** (`niyaniya.moe`, `hdoujin.org`). An older address of theirs (`/g/{id}/{key}`) answered 404
  here, so galleries kept from them keep their own source.
- **A search is limited where it arrives**: once every 3 seconds, and the first request of a session is slower to arrive than the next,
  so 3 and 3.5 seconds between two were refused (429). The bucket keeps 5.
- **A tag is found by its beginning** (`female:"glass"`), and by its exact name alone with `$` at its end, inside the quotes: outside
  them the site answers 400. A tag pressed is asked with it. The site's own list of its search's words is in each of its pages
  (`#site-search-keywords`).
- **The Download page packs its file in the browser**, page by page: there is no file to fetch. It names every page's
  file twice in `#download-data`, `original` as uploaded and `optimized`, a visitor's too: the setting `quality`. The
  reader shows Optimized unless a person changes it, so that is the default, and is read from the reader's page as before.
- **The reader** lays out every page at once, each `alt="Page {n}"`, with an empty drawing for `src` till its turn comes.
- **Its pages refuse to be framed** (`frame-ancestors`), but for its check's.
- Uploaders' names and ids were cleared from the recordings by hand. The source gives an uploader's name, as the site's page shows it, and never their id.
