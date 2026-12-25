# omegascans.org

What was learned about the site while writing this source. Built clean room: from the spec, the references
below and the site's own answers through the recorder, never from earlier Shiori code for the site (only the
continuity sheet of how people's galleries keep its titles and chapters).

## References

Each gives facts (addresses, parameters, limits, fields), never code.

- Keiyoushi extensions, Omega Scans (Apache-2.0):
  https://github.com/keiyoushi/extensions-source/blob/main/src/en/omegascans/src/eu/kanade/tachiyomi/extension/en/omegascans/OmegaScans.kt,
  with its build file https://github.com/keiyoushi/extensions-source/blob/main/src/en/omegascans/build.gradle.kts,
  read at commit `845bdcac2c` (2026-12-12). Facts taken: the site runs the HeanCMS theme; one request a second
  to the API's host (`rateLimit(1)` on `api.omegascans.org`), the pace this source keeps; sign-in is offered
  for paid chapters only; the site is marked NSFW.
- Keiyoushi's HeanCMS theme, the code the extension above is built on (Apache-2.0):
  https://github.com/keiyoushi/extensions-source/blob/main/lib-multisrc/heancms/src/eu/kanade/tachiyomi/multisrc/heancms/HeanCms.kt
  and https://github.com/keiyoushi/extensions-source/blob/main/lib-multisrc/heancms/src/eu/kanade/tachiyomi/multisrc/heancms/HeanCmsDto.kt,
  https://github.com/keiyoushi/extensions-source/blob/main/lib-multisrc/heancms/src/eu/kanade/tachiyomi/multisrc/heancms/HeanCmsFilters.kt,
  same commit, and its history (https://github.com/keiyoushi/extensions-source/commits/main/lib-multisrc/heancms,
  chiefly `3cb4b7b7f4`, which sends `Origin` and `Referer` with every request). Facts taken: the API is the
  site's host with `api.` in front; `GET /query` with `query_string`, `status` (`All`, `Ongoing`, `Hiatus`,
  `Dropped`, `Completed`), `order` (`asc`, `desc`), `orderBy` (`title`, `total_views`, `latest`,
  `created_at`), `series_type=Comic`, `page`, `perPage=12`, `tags_ids` (`[1,2]`) and `adult=true`, answering
  `data` and `meta.current_page`/`meta.last_page`; `GET /tags` for the filter's tags; `GET /series/{slug}`
  (`id`, `series_slug`, `title`, `alternative_names` split by `|`, `author`, `studio`, `description` as HTML,
  `status`, `thumbnail`, `tags`, `rating`, `ratings_count`, `release_schedule`, `release_year`);
  `GET /chapter/query?series_id=…&page=…&perPage=1000` for a series' chapters (`chapter_name`,
  `chapter_title`, `chapter_slug`, `chapter_thumbnail`, `created_at`, `price`), a chapter with a `price` being
  paid and one dated after now being left out; `GET /chapter/{series}/{chapter}` for a chapter's pages
  (`chapter.chapter_data.images`, `paywall`), a relative picture address being on the API's host; the
  `Origin` and `Referer` of the site's front page on every request, pictures included; `POST /login` (email
  and password, a bearer token) for paid chapters, which this source doesn't use.
- Kotatsu parsers, HeanCMS (GPL-3.0):
  https://github.com/KotatsuApp/kotatsu-parsers/blob/master/src/main/kotlin/org/koitharu/kotatsu/parsers/site/heancms/HeanCms.kt
  and https://github.com/KotatsuApp/kotatsu-parsers/blob/master/src/main/kotlin/org/koitharu/kotatsu/parsers/site/heancms/en/OmegaScans.kt,
  read at commit `4d1e521aef` (2026-12-12). Facts taken: the same `/query` and `/chapter/query` (with both
  directions of every order), the statuses, the site's comics page carrying its filter's tags in its page data,
  a series' public address `/series/{slug}` and a chapter's `/series/{series}/{chapter}`.
- HaruNeko, HeanCMS and Omega Scans (Unlicense):
  https://github.com/manga-download/haruneko/blob/master/web/src/engine/websites/templates/HeanCMS.ts,
  https://github.com/manga-download/haruneko/blob/master/web/src/engine/websites/OmegaScans.ts and
  https://github.com/manga-download/haruneko/blob/master/web/src/engine/websites/OmegaScans_e2e.ts, read at
  commit `a4cdac0a0c` (2026-12-12). Facts taken: `adult=true` lists adult titles alone and `adult=false`
  all-ages ones alone (the API's earlier version ignored it); the site has novels beside its comics
  (`series_type` `Novel`); a chapter's pictures were `chapter_data.files[].url`, or a list beside the chapter
  (`data`), in the API's earlier answers, and a relative one is on the API's host where `storage` is `local`;
  a chapter that answers `paywall` can't be read; the API is sent the `Referer` of the site's front page.
- gallery-dl has no extractor for the site (https://github.com/mikf/gallery-dl/tree/master/gallery_dl/extractor,
  2026-12-12), and the site publishes no documentation of its API.

## What the site's answers show

Read from this source's recordings (`recordings/omegascans.org`).

- **Pictures are on `media.omegascans.org`,** absolute addresses in every answer (`storage: "s3"`): covers
  (`.webp`), chapter thumbnails and pages (`.jpg`).
- **Paid and early chapters.** A chapter sold for coins has a `price` above 0 in the chapter list, and a
  `free_at`: for an early-access chapter, the time it becomes free (Chapter 18 of `i-possessed-the-body-of-a-
  delinquent-girl`: `price` 12, posted 2026-12-12, `free_at` 2026-12-15, "free_timer" 3 days). Once freed its
  `price` is 0. Free chapters carry a `free_at` too, at or before their posting, which says nothing. So a
  chapter with a price is listed with the lock `early` and its `freeAt` where `free_at` is still to come, and
  `paid` otherwise; its pages are never asked. A list's entry splits a series' latest chapters into
  `free_chapters` and `paid_chapters` the same way.
- **Chapters listed before they're out.** The reference leaves out a chapter dated after now. Some series
  release chapters on a timer (`drip_interval_hours`, one a day for `big-shot`), and the site gives them dated
  when each comes out; no recorded list holds one dated after the time it was asked. The source leaves such a
  chapter out all the same.
- **Tags.** The site's comics page shows five tags to filter by, the same five `GET /tags` answers; its own client also asks
  `/tags?all=true`, which answers all 47 (read in its scripts, `api.client` in `options.json`, 2026-12-25). Two of them, `cam` and
  `Short Story`, are on novels alone. Several are joined by "and". A typed tag outside them finds nothing.
- **Its one search box finds an author and a studio by name,** as well as a title. A list's entry names neither, so what is typed
  beside a person or a studio is held against the titles of what the site answers for the name.
- **`updated_at` is when a series' record was edited.** A list's entry names the series' newest chapters (`free_chapters`,
  `paid_chapters`): the last of them is `updated`. The order "Updated at" is the site's own, by `updated_at`.
- **Chapters come in one request,** `/chapter/all/{slug}`, by the series' slug; `/chapter/query` needs the series' number.
- **Every order goes both ways** (`order=asc`, `desc`), as the site's comics page has them, each with the status and the tags.
- **`adult` is ignored.** `adult=false` answered exactly what `adult=true` did, the same series in the same order
  (`/query?…orderBy=total_views…&adult=false`, recorded beside `popular-1`'s). The references' account of it
  (adult titles alone, all-ages ones alone) is of the API's earlier version, so there is no content filter: the
  source sends `adult=true`, as the reference does, and gives no rating (the site as a whole is `adult`).
- **Chapter names** are "Chapter {n}", sometimes with more: "Chapter 80 - END", "Chapter 80.5 - Review",
  "Chapter 22.5 [Hiatus]". The number is read from the name (the chapter list carries no number of its own; a
  list's entry has `index`, the chapter's own answer too), and the title is what the name says beyond it
  ("END", "Review", "Hiatus"), then `chapter_title` where the site gives one.
- **Novels** (`series_type: "Novel"`) are left out: their chapters are text, and a source answers pictures.
  Lists and searches ask for comics alone, the way the references do.
- **People and studio.** `author` names the makers with no roles, several split by `/` ("Gyeong Seola /
  Feelja"): each is a person with the role `author`. `studio` is the publisher the scans are of (TopToon),
  a `publisher` tag.
- **The work's first language** is told only by its other names: one written in Korean letters makes the work
  Korean (`original: ko`, a `manhwa`, read top to bottom), one in kana Japanese (`manga`). Otherwise the work
  is a `manhwa` read top to bottom, as today's galleries keep every one of this site's works (the owner's
  review, 2026-12-12); its first language is then not given.
- **What a list's entry carries**: its title, other names, description, cover, status,
  schedule, chapter count (`meta.chapters_count`), views and score. Tags and people only come with the series, so
  they are asked a series a card (`/series/{slug}`) and `details` is `each` (the owner, 2026-12-22).
- **A chapter's own answer names who bought it** (`who_bought`: other readers' account ids and roles). The
  recorder keeps answers whole, so `recordings/omegascans.org/get-api-omegascans-org-chapter-…` holds those ids
  as the site gave them to anyone.
- **The front page's trending** series are `/trending?type=daily` and `weekly`: ten each, novels among them, with their bookmarks
  (`meta.who_bookmarked_count`) and no score.
- **"Official"** is the lists' own request with `partner=true`, the newest first (read in that page's script, 2026-12-25). The menu's
  "Event" is badges for members, and "For You" is made from a person's own history.
