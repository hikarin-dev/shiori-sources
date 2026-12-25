# hentainexus.com

What was learned about the site while writing this source. Built clean room (2026-12-12): from the spec, the
references below and the site's own answers through the recorder, never from earlier code for this site. The one
sheet read from today's code is the continuity sheet (refs, page keys, what galleries keep).

## References

Of the three the playbook names, two stand for this site: Keiyoushi's extension, and Kotatsu's parser. gallery-dl's
extractor (`gallery_dl/extractor/hentainexus.py`) is listed among its supported sites but the file isn't in its
repository's history any more (its commits for the site, `b0ea9371` and `82c5e019`, show only the list of extractors);
the module as gallery-dl last released it was read from a copy that a project vendors, named below. Facts only, no
code: the reader's decoder here is this source's own, written from the steps the references and the site's answer
show.

- Keiyoushi's HentaiNexus extension (Apache-2.0), at commit `0a4572b5c34f355d9c78ceceb8770b84e5cdde49`:
  https://github.com/keiyoushi/extensions-source/blob/0a4572b5c34f355d9c78ceceb8770b84e5cdde49/src/en/hentainexus/src/eu/kanade/tachiyomi/extension/en/hentainexus/HentaiNexus.kt
  with `Filters.kt` and `Utils.kt` beside it. Facts taken: its pace, one request a second to `hentainexus.com`
  and none set for pictures (the basis of `pace`:
  https://github.com/keiyoushi/extensions-source/blob/0a4572b5c34f355d9c78ceceb8770b84e5cdde49/src/en/hentainexus/src/eu/kanade/tachiyomi/extension/en/hentainexus/HentaiNexus.kt#L46);
  that its client (`KeiSource`) sends `Referer: https://hentainexus.com/` on every request (said in its PR #17943's
  review, https://github.com/keiyoushi/extensions-source/pull/17943); the latest list at `/` and `/page/{n}`; the
  popular page `/explore/hot` (one page) and `sort:popular` in the search; the search at `/?q=` (and `/page/{n}?q=`);
  the search's prefixes `tag`, `artist`, `author`, `circle`, `event`, `parody`, `magazine`, `publisher`, each
  quoted where it has spaces and left out with `-`; cards (`.container .column`, `.card-header-title`,
  `.card-image img`) and the next page (`a.pagination-next`); a gallery's table (`.view-page-details`,
  `td.viewcolumn`), its tags (`span.tag a`, with a count in brackets after the name), its cover
  (`figure.image img`) and its `Published` row (`d MMMM yyyy`); the reader at `/read/{id}`, whose script calls
  `initReader("…", …)` with the page list encoded, its entries of `type: image` the pages, and each page's
  `image_source` (the original, for an account), `image_avif` and `image_fallback` (the WebP) (its PR #17943, and
  issue #12648 where its author says the site offers the original and two encodes, not sizes:
  https://github.com/keiyoushi/extensions-source/issues/12648); that the original needs an account ("Original
  quality requires a user account").
- Kotatsu's HentaiNexus parser (GPL-3.0), at commit `9d35f262523b167e5b0543242dabda1c336452fb`:
  https://github.com/KotatsuApp/kotatsu-parsers/blob/9d35f262523b167e5b0543242dabda1c336452fb/src/main/kotlin/org/koitharu/kotatsu/parsers/site/galleryadults/en/HentaiNexus.kt
  Facts taken: 30 galleries a page; tags' and artists' links as `/?q=tag:"…"` and `/?q=artist:…`; a gallery's
  pages' thumbnails on its own page, each a link into the reader; the reader's encoding (the steps below).
- gallery-dl's hentainexus extractor (GPL-2.0), as gallery-dl released it (copyright 2019-2024), read from a
  project that vendors it:
  https://github.com/harsh-yadavv1/VDai/blob/13c4b5d4a41b663f5d3213992015ee8cd12fa51d/.venv/Lib/site-packages/gallery_dl/extractor/hentainexus.py
  Facts taken: a gallery's addresses (`/view/{id}`, `/read/{id}`, with or without `www.`); its rows (`Artist`,
  `Book`, `Circle`, `Event`, `Language`, `Magazine`, `Parody`, `Publisher`, `Description`); the reader's encoding
  as the site's `reader.min.js` had it (the same steps as Kotatsu's: the host name's mask, a 64-byte key, the step
  picked from the first primes by a checksum, an RC4 key schedule and a Spritz-like keystream).
- LetrixZ's HentaiNexus downloader userscript (no licence stated: facts only), at commit
  `fe75fa7dff39b00ab019cc68ce559a70444d1f33`:
  https://github.com/LetrixZ/hentainexus-downloader-userscript/blob/fe75fa7dff39b00ab019cc68ce559a70444d1f33/src/download.ts
  with `data.ts`, `utils.ts` and `settings.ts` beside it. Facts taken: a reader entry's fields (`image_source`,
  `image_avif`, `image_fallback`, `label`, `url_label`, `type`); the original used where it's given and the WebP
  where it isn't; the site's own "Download" (`/zip/{id}`) and rows `Published`, `Pages`, `Favorites`.
- Paperback's HentaiNexus extension (MIT), at commit `e8278ff2fb10`:
  https://github.com/Nicartjay/PaperbackExt/blob/e8278ff2fb10/src/HentaiNexus/main.ts
  Facts taken: the site sits behind Cloudflare, whose check is told by `cf-mitigated: challenge` (the `check`
  sign); its clients send `Referer: https://hentainexus.com/`; `/explore/hot` has no further pages.
- The site's own "Using the Search Engine" page, `https://hentainexus.com/page/search`, asked once through the
  recorder while researching (kept in `recordings/`): the prefixes `tag:`, `artist:`, `magazine:`, `title:`,
  `description:`, quotes around a value with spaces, `-` to leave a tag out, `pages:` and `favorites:` with `>`,
  `>=`, `<`, `<=`, `=`, `sort:popular` ("Sort by number of favorites"), and `favorited:` for an account.
- Cloudflare's documentation of how a challenge page is told apart (`cf-mitigated: challenge`):
  https://developers.cloudflare.com/cloudflare-challenges/challenge-types/challenge-pages/detect-response/

## The reader's page list (S5.2)

`/read/{id}` carries its pages as one base64 text handed to the site's reader script. It's the page list as
JSON, scrambled; the pictures it names are served as they are (no picture is scrambled or encrypted, so there's
nothing to decrypt and nothing to put back). The source carries its own decoder (`readerList` in `source.ts`),
written from the steps the references describe and checked against the recorded reader page: unmask the first
bytes with the host name, take 64 bytes as the key, pick the step by the key's checksum, run the key schedule, XOR
the rest with the keystream. That is one request a gallery, against a site page that would load the site's whole
reader and its adverts: the better way. A change of the site's scheme makes `pages` fail as `changed`.

## Continuity

The key `hentainexus.com`, the gallery's number as the ref, pages kept as `hentainexus://{id}/{n}.{ext}`
(`continuity.pageKey`), as the continuity sheet has them. Today's galleries keep `{ id, thumbnail, description }`:
an item's `extra` keeps those under the same names (with the rest of the gallery's page beside them), so `derive`
reads both. Signed out a page is the full-size WebP, so a stored page is `.webp`; for an account it's the
original (`.jpg` or `.png`), as today.

## What's odd

- **Two kinds of page address.** A gallery's page (`/view/{id}`) has its details, its cover and every page's
  thumbnail; its reader (`/read/{id}`) has the pages. So `item` and `thumbs` are one request each (the same one),
  and `pages` one more.
- **The date.** A gallery's date is its `Published` row (`30 July 2017`, read as that day in UTC). The newest
  galleries have none: neither `/view/22557` nor `/view/22480` (a month old) shows the row, while `/view/20777`
  (published 20 November 2025, listed again this month) and `/view/1000` do. Nothing else on either page dates a
  gallery, so a gallery with no row has no `posted`. (The site's picture addresses hold a month in their signed
  part, the month the files were stored, not a date the site shows: not read.)
- **Picture addresses** are on `images.hentainexus.com/v2/{signed part}/{file}`, the signed part being the
  file's own (zlib and hex: a signature, the file's hash, its name and a month). They hold no time of their own
  that would end them; whether the site stops honouring an old one isn't known, so the pages are plain addresses
  and `pages` hands out fresh ones each time it's asked.
- **Cards** carry a title and a cover (the first page's thumbnail) and nothing more. Their tags, people, page count
  and date are asked a gallery a card (`/view/{id}`), so `details` is `each` (the owner, 2026-12-22). A gallery's page is kept ten minutes: its card, the
  gallery opened and its thumbnails are one request.
- **Lists.** `latest` is the front page (the order the site adds galleries in, which isn't the galleries'
  numbers: an older gallery listed again comes first). `popular` is the "Popular" page (`/explore/hot`): one page
  of 30, no next. "Most favourited" is the search ordered `sort:popular`, with no words. The filters
  are terms of the same search (`pages:>=50`, `pages:<=30`, `favorites:>=20 favorites:<=25`: it takes both ends, asked 2026-12-26), so the latest list
  with a filter is that search. A tag left out is left out under every prefix of tags (`-tag:`, `-parody:`, `-circle:`…), one typed with its prefix under that alone.
- **Oldest first** is no order of the site's: its pages link the last one, and are read from there back, each turned round (2026-12-26).
- **People.** `Artist` is a person in the role `art`, `Author` (as the references name it) in the role `story`;
  both are searched by their prefixes (`artist:`, `author:`).
- **Tags.** `Circle` is a group, `Event`, `Magazine`, `Publisher` and `Parody` are tags of those kinds, `Book` one
  of the kind `other`, `Tags` plain tags; a count after each name is dropped. `Original Work` is the site's word
  for a parody of nothing, kept as it is. No row says what kind of work it is, and four of its plain tags do: `doujin`, `western`, `cg set`
  and `light novel` fill `category` (2026-12-26).
- **The description** is as the site writes it, words run together included (`Editionis`).
- **Accounts.** The site has accounts (`/login`, `/register` in its menu). Signed out only the WebP
  (`image_fallback`) is given (recorded). Favourites and the search's `favorited:` are an account's too, and
  nothing the model has.
- **The sign-in's cookie** is `session` on `hentainexus.com` (`auth.holds`), seen in the runner's profile by name
  and expiry alone: the site sets it for every visitor, for three months. Signing in doesn't change it (2026-12-22:
  signed in, the cookie as it was set ten days before): the site ties the sign-in to it on its own side. So the
  sign-in may end there with the cookie still in place, and only `account()` tells.
- **Originals.** Keiyoushi's extension says "Original quality requires a user account" and, where it isn't given,
  "Selected quality … is not available. Login or select another quality"; the other references read `image_source`
  where it's there and say nothing of who gets it. The owner's account, signed in (2026-12-12), was given the same
  full-size WebP as signed out, with no `image_source`, and the pictures' signed part marks them as not originals
  (`p: false`). So being an account no longer brings originals by itself: some accounts must get them (the
  references don't say which kind). The source still takes `image_source` wherever it's given; `pages-signed-in`
  shows the signed-in reader read, and the WebP taken where no original is given.
- **The download.** The site's "Download" (`/zip/{id}`) needs an account: signed out it answers `303` to
  `/login?n=/zip/{id}` (recorded), read as `sign-in` by a sign. Signed in it answers `303` to
  `https://downloads.hentainexus.com/zip/{pass}`, the pass a long signed token of the account's own (recorded as a
  stand-in). `archive` asks `/zip/{id}` seeing the `303` itself (`see`, with `location` in the host's `sees`), so
  the redirect isn't followed and nothing of the file is fetched: a pass may be short-lived or good once, and a
  download waits its turn. It checks the redirect leads to the downloads host and answers `/zip/{id}` itself; the
  library's fetch of that follows the redirect to `downloads.hentainexus.com` (declared for it) with a pass of its
  own. Followed once from a record run, the downloads host didn't answer within a request's time, so whether it
  honours a range wasn't learnt; the file itself is proved only by the library's download.

## What the site has that this source doesn't use

- `/explore/recommend` ("Recommended for You": an account's), `/explore/categories` (lists of tags, artists, …),
  `/view/random`.
- The search's `title:` and `description:` terms work when typed, as the site's own syntax; they aren't filters of their own.
- `image_avif`, an AVIF encode beside the WebP (not given signed out in the recorded reader page): the source takes
  the original where it's given, else the WebP, as today's galleries have them.
- Its "Recommended for You" is made from a member's own favourites, and its "Categories" are indexes of names (read 2026-12-25).
