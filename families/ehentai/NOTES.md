# ehentai (family)

The gallery system E-Hentai (`e-hentai.org`) and ExHentai (`exhentai.org`) share: the same pages, the same API, the
same ids and tokens, on two hosts. ExHentai answers only a signed-in account with access. Each site is a package of
its own (`packages/e-hentai.org/`, `packages/exhentai.org/`) naming this family; its `site` values say its home and
its API's address. Neither says whose account is signed in on a page a source can read: the forums name it, behind a
check (`packages/exhentai.org/NOTES.md`), so the family offers no `account`.

## References

Of the three the playbook names, none stands whole: Keiyoushi's E-Hentai extension is gone from its collection with no
history left to read (`gh api repos/keiyoushi/extensions-source/commits?path=src/all/ehentai` answers nothing), and
gallery-dl's `exhentai.py` was taken out of the repository and its history (the extractor folder has no such file, and
no commit names it). Kotatsu's parser stands; the site's API page on its wiki; and three open clients stand in beside
them (facts only, as the playbook allows).

- Kotatsu, ExHentaiParser (GPL-3.0, read at 4d1e521):
  https://github.com/KotatsuApp/kotatsu-parsers/blob/4d1e521aef7e4d9f41c65adda5e274509e93807c/src/main/kotlin/org/koitharu/kotatsu/parsers/site/all/ExHentaiParser.kt
  Facts taken: the two hosts, one signed out and one signed in; 25 galleries a page of results; the page's cursor is the
  `next` parameter of `#unext`'s link; a search is `f_search`, its tags written `ns:"name$"`, a language
  `language:"english$"`, an artist `artist:"name$"`; `f_cats` names the categories left out (Doujinshi 2, Manga 4,
  Artist CG 8, Game CG 16, Image Set 32, Western 512), 1023 less those chosen; a gallery's page links its pages from
  `#gdt`; a page's picture is the `src` of the viewer's `#img`; a ban is a short answer holding "IP address has been
  temporarily banned"; the account's name is on the forums' front page (`#userlinks a[href*=showuser=]`), a guest's
  page has `#userlinksguest` (not read here: the forums are behind a check, `packages/exhentai.org/NOTES.md`); the
  sign-in cookies are `ipb_member_id` and `ipb_pass_hash`.
- E-Hentai wiki, API: https://ehwiki.org/wiki/API
  Facts taken: `https://api.e-hentai.org/api.php`, asked by POST with JSON; `gdata` with `gidlist` of `[gid, token]`,
  at most 25 a request, `namespace: 1` to have tags with their namespaces; each answer's fields (`gid`, `token`,
  `title`, `title_jpn`, `category`, `thumb`, `uploader`, `posted` as UNIX seconds, `filecount`, `rating`, `tags`, …),
  and an entry's `error` ("Key missing, or incorrect key provided.") for a wrong token; `gtoken` with `pagelist` of
  `[gid, page token, page number]` answering the gallery's token; the site's categories (Doujinshi, Manga, Artist CG,
  Game CG, Western, Image Set, Non-H, Cosplay, Asian Porn, Misc, Private); the addresses `/g/{gid}/{token}/` and
  `/s/{page token}/{gid}-{page}`; the limit "4-5 sequential requests usually okay before having to wait for ~5 seconds"
  (the API's bucket: one request each 1.25 seconds, four in five seconds).
- JHenTai, an open E-Hentai client (Apache-2.0, read at f6996bb):
  https://github.com/jiangtian616/JHenTai/tree/f6996bb9ef6f18a695c512b58f9d94c757d5ec52
  Facts taken (`lib/src/consts/eh_consts.dart`, `lib/src/network/eh_request.dart`, `lib/src/utils/eh_spider_parser.dart`,
  `lib/src/setting/download_setting.dart`): ExHentai's API is `https://exhentai.org/api.php`; the forums' sign-in page
  `https://forums.e-hentai.org/index.php?act=Login&CODE=00`; a used-up allowance of pictures shows
  `https://ehgt.org/g/509.gif` (`https://exhentai.org/img/509.gif` on ExHentai) in place of a page, and a page that
  starts "You have exceeded your image"; a ban starts "Your IP address" or "This IP address"; ExHentai answers an
  empty page to a visitor it doesn't let in (the "sad panda"); a page's viewer has a "reload" (`#loadfail`'s
  `nl('…')`), asked as the `nl` parameter, which names another server; a gallery's page's thumbnails are each link of
  `#gdt` with a background in its style (`width`, `height`, `url(…)` and, on a sheet of several, an offset); its page
  count is in `table.ptt`; page thumbnails on `ehgt.org`, `s.exhentai.org` and `*.hath.network`; downloads at two a
  second by default (`maximum = 2`, `period = 1 s`,
  https://github.com/jiangtian616/JHenTai/blob/f6996bb9ef6f18a695c512b58f9d94c757d5ec52/lib/src/setting/download_setting.dart#L28-L30):
  the pace keeps to half that.
- LANraragi, its E-Hentai plugins (MIT, read at e1b3513):
  https://github.com/Difegue/LANraragi/blob/e1b35132b1c9032de1d39c49c80fee0363dddbfd/lib/LANraragi/Plugin/Metadata/EHentai.pm
  and https://github.com/Difegue/LANraragi/blob/e1b35132b1c9032de1d39c49c80fee0363dddbfd/lib/LANraragi/Plugin/Download/EHentai.pm
  Facts taken: the API's titles carry HTML entities, read before use; "Your IP address has been" is a ban for too many
  page loads, and "You are opening" a warning to slow down (it waits 15 to 50 seconds); an archive (`archiver.php`)
  needs a signed-in account and spends its GP.
- Komikku's E-Hentai source (Apache-2.0, read at d8119342), with TachiyomiSY's beside it:
  https://github.com/komikku-app/komikku/blob/d8119342ea88d3f6fc3269d6e90460c4c40f1dfc/app/src/main/java/eu/kanade/tachiyomi/source/online/all/EHentai.kt
  Facts taken: `/popular` is the site's list of popular galleries (one page); the minimum rating is `f_srdd` with
  `f_sr=on`; `f_cats` bits for Non-H (256), Cosplay (64), Asian Porn (128) and Misc (1); a gallery behind a content
  warning ("Offensive For Everyone") is the site's own interstitial, which every reference passes by a cookie
  (`nw=1`) or a parameter (`?nw=always`, `?nw=session`). See below for why this source doesn't.
- The content warning's page: its words "Content Warning", "View Gallery" and "Never Warn Me Again"
  (JComicDownloader's `ParseEH.java`, https://github.com/abc9070410/JComicDownloader/blob/master/src/main/java/jcomicdownloader/module/ParseEH.java;
  FMD's `EHentai.pas`, https://github.com/riderkick/FMD/blob/master/baseunits/modules/EHentai.pas).

## How it reads the site

- **A part** is a page of the site's results (25 galleries), read for each gallery's link (`/g/{gid}/{token}/`), and
  one request to the API for their details. So a part is two requests, and a card carries everything the API says:
  `details` is `inline`.
- **The cursor** is the site's own: the `next` parameter of the page's `#unext` link (a gallery id). The last page's
  `#unext` has no link, so its part answers `next: null`. `/popular` is one page.
- **The ref** is the gallery's id, as today's galleries keep it; the token travels beside it as `kept` (`{ token }` on
  a card, the API's whole entry on an item). A gallery's address reads as its id with its token; a page's address
  (`/s/{page token}/{gid}-{n}`) as its id with the page's token, which `item` turns into the gallery's token by the API's
  `gtoken`. An id with nothing kept can't be opened: the site has no way to it.
- **An item** is the API's entry for it: one request. What it keeps is the whole entry with `id` beside `gid`, the shape
  today's galleries keep, so `derive` reads both.
- **Pages** are the links on the gallery's pages of thumbnails (`/g/{gid}/{token}/?p={n}`), all of them, in order: a
  request for each page of thumbnails. A page's picture is `{ g, s, n }`, its viewer's address; `page` asks the viewer
  (`/s/{s}/{g}-{n}`) and fetches the picture it shows. Where that picture's server fails after the library's own tries,
  the viewer is asked once more with its "reload" key, which names another server, and the picture once more.
- **Thumbnails** come from the same pages as the page list (kept five minutes in `h.cache`, so a reader's thumbnails
  ask nothing more); a part is one such page.

## What's odd

- **Pictures cost the account's allowance.** Every picture the site serves counts against the visitor's allowance; a
  visitor over it is shown `509.gif` in place of the page, read here as `quota`, and the library stops the source
  (L2.7). Pace: one page load a second (half the reference's downloads), two pictures at once, the API one request
  each 1.25 seconds.
- **A ban is a page of text.** "Your IP address has been temporarily banned …" is answered in place of any page: the
  `banned` sign. "You are opening pages too fast" is the `throttled` sign, held 60 seconds.
- **The content warning.** A gallery flagged offensive answers a warning page in place of its pages, until a person
  presses "View Gallery" or "Never Warn Me Again". Every reference passes it for the person by a cookie or a
  parameter. This source doesn't: the warning is the site asking the person, so it's the `check` sign, and the person
  passes it in Shiori Desktop's window. (The metadata comes from the API, which shows no warning, so only a flagged
  gallery's pages wait for it.)
- **Titles** come with HTML entities from the API (`&amp;`), read into text. A title is given as the site writes it,
  with its brackets; `title_jpn` (the original script) is an alternative title in Japanese.
- **Tags** come namespaced (`female:glasses`); an `artist:` is a person (`art`), a `language:` the gallery's language
  (bar `translated`, `rewrite`, `speechless` and `text cleaned`, which say how it's written), a `reclass:` nothing, and
  `temp:` a plain tag.
- **Ratings.** Everything is for adults but the Non-H category, so each item says `pornographic` but those; Non-H and
  Private have no category in the model and are left out.
- **The toplists** (`/toplist.php`, E-Hentai's alone: yesterday, a month, a year, all time; fifty a page) are lists there. Their rows
  name no tags, which come of the API as the other lists' do.
- **What isn't read.** The site's star rating and favourites (no scale the model fixes yet), related versions (the
  API names an older version's id and token, but a related item carries no token to open it by), the archive (paid in GP).
- **Originals.** A page whose picture is a smaller copy links the file as uploaded (`/fullimg/{gid}/{n}/{key}/{name}`,
  "Download original"), whose answer sends on to a server's address. The key is of that one view of the page: an older one
  answers "Invalid token", so the page is asked first each time, as for its own picture. It is a signed-in account's and
  counts against its limits, so ExHentai alone offers it (`site.originals`, the setting `quality`), the page's own picture
  the default. A page with no such link shows the file as uploaded already.

## What a search refuses, and its last page (asked of E-Hentai, 2026-12-26)

- **Pages.** A range whose ends are close finds nothing: "Your page range filter is too narrow. No hits found" (20 to 30).
  So does a most under 10 and a least over 1000. The source asks for 20 pages less than the most, or 80% of it where that
  is less, and leaves out what the gallery's own count says doesn't fit.
- **`prev=1`** is the site's "Last": its last page of results, the newest of them first. `#uprev` leads on, so read from
  there back, each page turned round, the search is the oldest first (from 2007). `seek` with it starts at a day, from its start.
- **Several languages** are each an alternative (`~language:"english$"`).
