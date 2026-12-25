# toongod.org

What was learned about the site while writing this source: from the spec, the references below and the site's own answers
through the recorder. How people's galleries keep its titles and chapters (their refs, their page keys, what they
kept) is from Shiori's own earlier module for the site.

## References

Each gives facts (addresses, parameters, fields), never code.

- Keiyoushi extensions, ToonGod (Apache-2.0):
  https://github.com/keiyoushi/extensions-source/blob/main/src/en/toongod/src/eu/kanade/tachiyomi/extension/en/toongod/ToonGod.kt,
  read 2026-12-24. Facts taken: the site runs the Madara theme; its series are under `/webtoons/`; its dates are written
  `d MMM yyyy`; no pace is set, so this source keeps the library's own.
- Keiyoushi's Madara theme, the code the extension above is built on (Apache-2.0):
  https://github.com/keiyoushi/extensions-source/blob/main/lib-multisrc/madara/src/eu/kanade/tachiyomi/multisrc/madara/MadaraBase.kt,
  read the same day. Facts taken: the search page `/?s=…&post_type=wp-manga` with `genre[]`, `op`, `author`, `artist`,
  `release`, `adult`, `status[]` and `m_orderby`, and `/page/{n}/` before the query for a further part; the rows of a
  series' page (`.post-content_item`); its chapters (`li.wp-manga-chapter`); a chapter's pictures (`data-src`).

## What the site's answers show

Read from this source's recordings (`recordings/toongod.org`).

- **Cloudflare's check** stands before every page of the site ("Just a moment…", 403). A real page of a browser passes it by
  itself in a few seconds, with nothing to press, in a hidden frame too. A window of Shiori Desktop doesn't
  (2026-12-10). So the source declares a page that earns a pass, and `needs` `check`.
  - It passes only where the page's own requests leave as the page sent them: with their `Referer` and `Origin` changed
    it never cleared (2026-12-24).
- **Oldest first** is no order of the site's: its `new-manga` order is read from its last page (which the first links) back, each turned round. Two years at once
  (`release[]=2022&release[]=2023`) are ignored, so the year is one (2026-12-26).
- **Every list is the search page with no words.** It holds the same series in the same order as the site's own list pages
  (`/webtoon/?m_orderby=latest`, asked once to compare: 118 parts of 18 in both), and gives each one's other names, people,
  genres, status and year besides, but not its type (Manga, Manhwa, Manhua: the series' own page alone says it) nor how many
  chapters it has. So each card's series page is asked for the two (`details: each`; the owner, 2026-12-24); until it comes, the
  count is the number of the newest chapter the card names, whole.
- **Several genres** are asked together with `op=1`, the site's "having all selected genres": a second genre narrows a list.
  Its own default is any of them, the tags filter's `match` here.
- **Genres, a person and a year asked together** give the series that have any of them: the theme joins the three by "or"
  (its `madara_get_search_args`), and its answers show it. Each row says its own, so those that lack one are left out here: a part may hold few series
  or none, and still go on. (Found by a second build of this source, 2026-12-25.)
- **The box understands** a word left out (`-word`) and a phrase in quotes, as WordPress does.
- **Covers.** A list's picture is a small copy that says its size in its name (`-193x278`); the file without it is the full
  one, the same address the series' own page gives (`og:image`).
- **The summary** stands among paragraphs the site writes for search engines, after a heading of its own and before a
  line that names the series again by its link. Only what stands between is kept.
- **Other names** are on one line, split by commas or ` / `. A title with a comma of its own is split at ` / ` alone.
- **A new chapter's date** is written as how long ago ("15 minutes ago"); it is counted back from the hour, so that a chapter's
  time stays as it was when its series is read again.
- **Chapter names** are "Chapter {n}", sometimes with more ("Chapter 65 - Season 1 END"), which is the chapter's title.
- **Its tags** are the 38 genres its search filters by. A typed tag outside them finds nothing.
- **Its votes, views and bookmarks** are on a series' own page alone ("out of 476", "it has 5.6M views", "5.1K Users bookmarked"), short
  for the large ones. A card says its score.
- **The series like it** are those under "You may also like", which share something with it and are others each time. The list called
  "Similar" beside the summary is no such thing: it's the site's four newest, the same on every series.

- **The icon is drawn for the package** (S1.17): the site's own is behind its check, and its `/favicon.ico` only leads there, so the app
  never showed it.
