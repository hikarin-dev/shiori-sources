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
  `var o`, `case N:`, `o = N; break;` and `b`; a picture's id from the last three characters of its hash; covers
  at `{a|b}tn.…/webpbigtn/{x}/{yy}/{hash}.webp`.
- Keiyoushi, Hitomi (last commit before its removal):
  https://github.com/keiyoushi/extensions-source/blob/0231fdbaa5ec585ae2189199e6740ce8af0506c3/src/all/hitomi/src/eu/kanade/tachiyomi/extension/all/hitomi/Hitomi.kt
  with `HitomiDto.kt`, `Filters.kt` and `HitomiFactory.kt` beside it. Facts taken: 25 cards a part, each card read
  from the gallery's own `galleries/{id}.js` ("as Mihon does"); requests carry the referer `https://hitomi.la/`; the
  site's languages by name; a search of words alone is kept to a language by the language's list; a term the site
  doesn't know answers 404; the gallery's fields (`title`, `japanese_title`, `type`, `language`, `date`, `tags` with
  `female`/`male`, `artists`, `groups`, `parodys`, `characters`, `files` with `hash`, `name`, `width`, `height`);
  the date as `yyyy-MM-dd HH:mm:ss` and a zone; picture addresses as `{a|w}{1+n}.…/{b}{id}/{hash}.{avif|webp}`;
  animated pages served as webp.
- Keiyoushi pull request 7440, "refresh expiring page URLs": https://github.com/keiyoushi/extensions-source/pull/7440
  (page addresses go stale: `b` in gg.js changes). Pull request 8204: https://github.com/keiyoushi/extensions-source/pull/8204
  (the old address forms no longer work; JXL addresses don't either: issue 4030,
  https://github.com/keiyoushi/extensions-source/issues/4030).
- node-hitomi, `Image.resolveUrl`: https://github.com/H2Owater425/node-hitomi/blob/main/source/structures/media.ts
  Facts taken: a full-size page is `{w|a}{1|2}.gold-usergeneratedcontent.net/{b}{id}/{hash}.{webp|avif}`; webp is
  there for every picture (`hasWebp` "always true"), avif where `hasavif` says, JXL never.
- node-hitomi issue 46: https://github.com/H2Owater425/node-hitomi/issues/46 (since 2022 the site serves webp for
  every picture and avif for some; the original files are gone; no accounts).
- gallery-dl: its Hitomi extractor was removed from the repository after a takedown; nothing to read
  (https://github.com/mikf/gallery-dl, `gallery_dl/extractor/` has no `hitomi.py`).

## Continuity

Today's refs, page keys and kept shapes are those of the compatibility sheet (`.work/compatibility.md`): the key
`hitomi.la`, the gallery's number as the ref, pages stored as `hitomi://{ref}/{n}.{ext}`, and `sourceMetadata` holding
the gallery's own values (`parodies` for the site's `parodys`, `files` with `hash` and `name`). An item keeps the same
shape (`extra`), so `derive` reads both, and `pages` reads the pages from what was kept without a request.

## What's odd

- **Lists are numbers only.** A list (`.nozomi`) is gallery numbers, four bytes each, newest first; a part is a
  ranged read of 25 of them, and each card costs the gallery's own file. So a part is 26 requests, and at the
  library's default pace (no reference keeps to a published limit) it takes about 26 seconds.
- **The end of a list** is read from the ranged answer's whole length (`content-range`), so the last part answers
  `next: null` with no request more. A cursor past the end is a 416, answered as an empty last part.
- **Search** is done by the source, as the site's own pages do it: each term's galleries (a word by the word index,
  a namespaced term or a chosen tag by its list), intersected, terms with `-` taken away, newest first. The numbers
  are kept five minutes in `h.cache` so the next parts cost only their cards. Plain words need SHA-256
  (`crypto.subtle`) to find the word's key, which the lint flags for the owner's look; it is the index's public
  format, not a signer.
- **Pictures' servers change.** gg.js (read as text, never run) says which server holds a picture and the path's
  start (`b`), and changes often; it's kept a minute, and a page a server refuses (403, 404) is asked again once
  with gg.js asked afresh.
- **Full-size pages.** The first build fetched the AVIF of a 2480×3508 page and got 2036×2880: the site's AVIF is
  reduced. No reference says which format is the full-size one; node-hitomi lists webp (always there) and avif as the
  full-size formats. The source serves webp, the one format not then known to be reduced. Its page case's
  recording came back at 2037×2880 for the same 2480×3508 page: the webp is reduced too, to the same 2880 high. The
  original files (`/images/`) are gone (node-hitomi issue 46, Keiyoushi pull request 8204), and no reference names
  another path, so the site's full-size file isn't reached; it waits for the owner. The site wasn't tried for one.
  Webp stays: it's there for every page, animated ones too, and today's galleries mostly keep `.webp` pages.
- **Covers and page thumbnails** are the site's big thumbnails (`webpbigtn`), on the server gg.js names.
- **A title** is given as written; the site gives no language for it. `japanese_title`, where it differs, is an
  alternative title in Japanese.
- **Translations** of the same work (`languages`) are related items (`translation`); the site's own suggestions
  (`related`) are `similar`. A gallery also posted on nhentai names it (`nhentaigalleryid`), given as a link.
