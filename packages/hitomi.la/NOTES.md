# hitomi.la

What was learned about the site while writing this source.

## References

Of the three the playbook names, only Kotatsu's parser stands today. Keiyoushi's extension is gone from its
collection (it was removed for legal reasons, issue 14260) and is read at its last commit; gallery-dl's extractor
was taken out of the repository and its history. node-hitomi, a public client library, stands in beside them (facts
only, as the playbook allows).

- Kotatsu, HitomiLaParser:
  https://github.com/KotatsuApp/kotatsu-parsers/blob/master/src/main/kotlin/org/koitharu/kotatsu/parsers/site/all/HitomiLaParser.kt
  Facts taken: the files the site's pages read on `ltn.gold-usergeneratedcontent.net` (`{area}/{tag}-{language}.nozomi`,
  `index-{language}.nozomi`, `popular/{today|week|month|year}-{language}.nozomi`, `galleries/{id}.js`,
  `galleriesindex/version`, `galleriesindex/galleries.{version}.index` and `.data`); a list part as a byte range of
  100 bytes (25 numbers of 4 bytes, big-endian); the word index: a word's key is the first 4 bytes of its SHA-256, a
  node is 464 bytes (keys, data offsets and lengths, 17 child addresses), the data is a count then the numbers;
  `female:`/`male:` terms are lists under `tag/`, `language:` is the language's own list; gg.js read as text for
  `var o`, `case N:`, `o = N; break;` and `b`, asked again after a minute; a picture's id from the last three
  characters of its hash; covers at `{a|b}tn.…/webpbigtn/{x}/{yy}/{hash}.webp`, page previews at
  `…/webpsmallsmalltn/…`, and the site's own rewriting of thumbnail addresses (`rewrite_tn_paths`), whose pattern
  takes `webp` + `small`/`big` + `tn`.
- Keiyoushi, Hitomi (last commit before its removal):
  https://github.com/keiyoushi/extensions-source/blob/0231fdbaa5ec585ae2189199e6740ce8af0506c3/src/all/hitomi/src/eu/kanade/tachiyomi/extension/all/hitomi/Hitomi.kt
  with `HitomiDto.kt`, `Filters.kt` and `HitomiFactory.kt` beside it. Facts taken: 25 cards a part, each card read
  from the gallery's own `galleries/{id}.js` ("as Mihon does"), all of a part's asked together
  (https://github.com/keiyoushi/extensions-source/blob/0231fdbaa5ec585ae2189199e6740ce8af0506c3/src/all/hitomi/src/eu/kanade/tachiyomi/extension/all/hitomi/Hitomi.kt#L494-L511)
  on a client with no rate limit of its own (line 57), so OkHttp's default of five at once to a host; requests
  carry the referer `https://hitomi.la/`; the site's languages by name; its sorts (date added, date published,
  popular today, week, month, year) and its kinds of work (`type:`), as `Filters.kt` lists them; a search in an
  order other than date added starts from that order's own list and is narrowed by each term; a search of words
  alone is kept to a language by the language's list; a term the site doesn't know answers 404; the gallery's
  fields (`title`, `japanese_title`, `type`, `language`, `date`, `tags` with `female`/`male`, `artists`, `groups`,
  `parodys`, `characters`, `files` with `hash`, `name`, `width`, `height`); the date as `yyyy-MM-dd HH:mm:ss` and a
  zone; picture addresses as `{a|w}{1+n}.…/{b}{id}/{hash}.{avif|webp}`; animated pages served as webp.
- Keiyoushi pull request 7440, "refresh expiring page URLs": https://github.com/keiyoushi/extensions-source/pull/7440
  (page addresses go stale: `b` in gg.js changes). Pull request 8204: https://github.com/keiyoushi/extensions-source/pull/8204
  (the old address forms no longer work; JXL addresses don't either: issue 4030,
  https://github.com/keiyoushi/extensions-source/issues/4030).
- node-hitomi, `Image.resolveUrl`: https://github.com/H2Owater425/node-hitomi/blob/main/source/structures/media.ts
  Facts taken: a full-size page is `{w|a}{1|2}.gold-usergeneratedcontent.net/{b}{id}/{hash}.{webp|avif}`; webp is
  there for every picture (`hasWebp` "always true"), avif where `hasavif` says, JXL never; thumbnails are
  `{webp|avif}{small|big}tn/{x}/{yy}/{hash}.{ext}` (`ThumbnailSize`: `small`, `smallbig` for avif, `big`).
- node-hitomi issue 46: https://github.com/H2Owater425/node-hitomi/issues/46 (since 2022 the site serves webp for
  every picture and avif for some; the original files are gone; no accounts).
- gallery-dl: its Hitomi extractor was removed from the repository after a takedown; nothing to read
  (https://github.com/mikf/gallery-dl, `gallery_dl/extractor/` has no `hitomi.py`).

Beside these, Shiori's earlier Hitomi support was read (its notes and tests, 2026-12-11): what of it still holds is
below ("Kept from the earlier support"). The file names of ordered lists (`{area}/{by}/{key}/{tag}-{language}`) and
the site's own menu of languages come from there; they're the site's, as its own search pages name them.

## Continuity

Today's refs, page keys and kept shapes are those `kept/hitomi.la/` and `today.json` show: the key
`hitomi.la`, the gallery's number as the ref, pages stored as `hitomi://{ref}/{n}.{ext}`, and `sourceMetadata` holding
the gallery's own values (`parodies` for the site's `parodys`, `files` with `hash` and `name`). An item keeps the same
shape (`extra`), so `derive` reads both, and `pages` reads the pages from what was kept without a request.

## Pace

Five requests at once and no wait between them (`reference`: Keiyoushi's Hitomi asks a part's 25 gallery files
together on a client that sets no limit, so OkHttp's five at once to a host; the site's own list page asks all 25 at
once). A part (its list's range and 25 gallery files) so takes about six round trips, near the site's own page,
where the library's default (one a second) took 26 seconds. Pictures keep the library's three at once.

## What's odd

- **Lists are numbers only.** A list (`.nozomi`) is gallery numbers, four bytes each; a part is a ranged read of 25
  of them, and each card costs the gallery's own file. So a part is 26 requests.
- **A card's class is its kind of work** (`dj`, `cg`, `acg`, `manga`): `capture.ts` reads every card, whichever it has.
- **Its orders are files of their own:** by date added `index-{language}`, by date published
  `date/published-{language}`, popular `popular/{today|week|month|year}-{language}`; a kind of work or a tag in an
  order `{area}/{by}/{key}/{tag}-{language}` (`type/popular/week/doujinshi-english`). So a list filtered by a kind of
  work, or a search that is one tag, is read a part at a time like any list.
- **The end of a list** is read from the ranged answer's whole length (`content-range`), so the last part answers
  `next: null` with no request more. A cursor past the end is a 416, and a list the site hasn't (a language with no
  gallery in an order) a 404: both are an empty last part.
- **Search** is done by the source, as the site's own pages do it: each term's galleries (a word by the word index,
  a namespaced term or a chosen tag by its list), the first namespaced term's list in the order chosen and every
  other term narrowing it, terms with `-` (and the tags left out by the filter) taken away. A word's galleries have no
  order and no language, so a search of words in another order or a language starts from that order's list in that
  language. The numbers are kept five minutes in `h.cache` so the next parts cost only their cards. Plain words need
  SHA-256 (`crypto.subtle`) to find the word's key: the index's public format, not a signer. The index's version and
  its two top levels of nodes are kept five minutes too, since every word's lookup reads them.
- **Several languages or kinds of work at once** are their lists put together (since 1.10), each kind's in each language
  (`type/manga-swedish`), so only small files are read for small languages. Two lists have no order between them but the
  newest first, by number; in another order the whole list of that order is read and kept to those languages. A result of
  over 8,000 galleries, too long to keep, hands its next 600 on in `next`, so a part costs only its cards.
- **Oldest first** is the list by date added read from its end (`bytes=-100`, then the numbers before). The site does the same for a
  typed `orderbydirection:asc`. Its other orders turned round are typed alone, and left out (S3.4).
- **Anime are videos,** with no pages: left out of every list, of the kinds of work, and not found by their number.
- **A gallery's file is kept** five minutes (what an item keeps of it, where that fits `h.cache`), so the item a
  card opens, its pages and its thumbnails ask nothing more.
- **Pictures' servers change.** gg.js (read as text, never run) says which server holds a picture and the path's
  start (`b`), and changes often; it's kept a minute, and a page a server refuses (403, 404) is asked again once
  with gg.js asked afresh. A failure of the network is the library's to retry.
- **Full-size pages.** The first build fetched the AVIF of a 2480×3508 page and got 2036×2880: the site's AVIF is
  reduced. Its page case's webp came back at 2037×2880 for the same page: the webp is reduced too, to the same 2880
  high. node-hitomi calls this address the full-size one, and Keiyoushi and Kotatsu fetch the same; the original
  files (`/images/`) are gone (node-hitomi issue 46, Keiyoushi pull request 8204), and no reference names another
  path, so nothing reaches a larger file. It waits for the owner; the site wasn't tried for one. Webp stays: it's
  there for every page, animated ones too, and today's galleries mostly keep `.webp` pages.
- **Covers and page thumbnails** are the site's thumbnails on the server gg.js names (`{a|b}tn`): `webpbigtn` for a
  cover, `webpsmalltn` for a page's thumbnail (a page's `{ hash, small: true }`).
- **A title** is given as written; the site gives no language for it. `japanese_title`, where it differs, is an
  alternative title in Japanese.
- **Translations** of the same work (`languages`) are related items (`translation`); the site's own suggestions
  (`related`) are `similar`. A gallery also posted on nhentai names it (`nhentaigalleryid`), given as a link.
- **Languages** are by their names in the site's file names (`english`, `japanese`, …): the 48 its index of tags counts
  (`tagindex.hitomi.la/language.json`), but for Croatian and Slovenian, which have no list. "Textless narrative" is one of them, and no language of a title.

## Kept from the earlier support

What Shiori's earlier Hitomi support found, and still holds here:

- A gallery's data is `galleries/{id}.js` as `var galleryinfo = {...}`; page order is `files[]`, each with a
  64-character `hash`.
- gg.js's default server is the `var o = …` inside `m`: a picture whose id no `case` names is on that one, never on
  server 0. `b` rotates: keep the rules a short while, and on a 403 or 404 ask gg.js again and try the page once more.
- Picture hosts answer only with the referer `https://hitomi.la/` (the manifest's host rule).
- The reader may offer AVIF first; pages are fetched and kept as webp.
- Thumbnails are named by the file's hash alone.
- A list is 25 numbers by `Range` (`bytes=from*4-…`), the cursor an offset into the file, the next one from the
  file's length; a file the site doesn't have is an empty list; a gallery taken down since is left out of its part.
- A reader's address `#n` is reader state, never part of the ref.

What it did that this source doesn't, and why:

- It fell back to the original under `/images/{b}{id}/{hash}.{ext}` when the webp failed. The originals are gone
  (above), so that request could only fail.
- It refreshed gg.js on a network failure too. The library retries those (L2.8); a stale `b` shows as 403 or 404.
- It read thumbnails from `tn.gold-usergeneratedcontent.net` without gg.js (node-hitomi does too). The site's own
  pages rewrite those addresses to `{a|b}tn` by gg.js (Kotatsu's `rewrite_tn_paths`), which is what was recorded and
  checked live here; gg.js is kept a minute, so the covers of a part cost it once at most.
- It took the site's whole search syntax: `a or b` (this source does too, since 2026-12-25), and `orderby:`, `orderbykey:`, `orderbydirection:` typed in
  the box (ascending, random). Here the order is the search's sort (ascending is `oldest`), and `-term`, `ns:tag` and `a or b` are the syntax taken;
  Keiyoushi takes the same. A typed `orderby:…` is read as a tag the site hasn't, so it finds nothing.
- It read a search's whole files from the site's compressed copies (`n/…`); this source reads the lists themselves,
  as Keiyoushi and Kotatsu do (and as recorded).
- It gave a part of 50 page thumbnails at a time; here they come in one part, since the one gallery file names them
  all.
- A part where some cards failed answered with the rest. Here a card the site says is gone (404) is left out, and
  any other failure fails the part with its code, so the library can hold or retry it (L7).
