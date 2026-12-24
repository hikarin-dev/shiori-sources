# exhentai.org

ExHentai, a site of the `ehentai` family: how its galleries are read, the references and what's odd are in
`families/ehentai/NOTES.md`. What's this site's own is here.

## References

The family's, listed in full in `families/ehentai/NOTES.md`:

- Kotatsu, ExHentaiParser: https://github.com/KotatsuApp/kotatsu-parsers/blob/4d1e521aef7e4d9f41c65adda5e274509e93807c/src/main/kotlin/org/koitharu/kotatsu/parsers/site/all/ExHentaiParser.kt
- E-Hentai wiki, API: https://ehwiki.org/wiki/API
- JHenTai: https://github.com/jiangtian616/JHenTai/tree/f6996bb9ef6f18a695c512b58f9d94c757d5ec52 (its downloads' pace:
  https://github.com/jiangtian616/JHenTai/blob/f6996bb9ef6f18a695c512b58f9d94c757d5ec52/lib/src/setting/download_setting.dart#L28-L30;
  ExHentai's API address: https://github.com/jiangtian616/JHenTai/blob/f6996bb9ef6f18a695c512b58f9d94c757d5ec52/lib/src/consts/eh_consts.dart)
- LANraragi: https://github.com/Difegue/LANraragi/blob/e1b35132b1c9032de1d39c49c80fee0363dddbfd/lib/LANraragi/Plugin/Metadata/EHentai.pm
- Komikku: https://github.com/komikku-app/komikku/blob/d8119342ea88d3f6fc3269d6e90460c4c40f1dfc/app/src/main/java/eu/kanade/tachiyomi/source/online/all/EHentai.kt

## This site

- **Uploaders' names stay in the recordings:** the API says a gallery's (`uploader`), and a gallery keeps it with the rest of its entry.
- **Signed in only.** ExHentai answers an empty page to anyone it doesn't let in (JHenTai's "sad panda"): the
  `sign-in` sign. The account must have access to ExHentai.
- **No `account`: the site names the account only on its forums, behind a check** (S7.2 `n/a`). Kotatsu reads the
  name from the forums' front page
  (https://github.com/KotatsuApp/kotatsu-parsers/blob/4d1e521aef7e4d9f41c65adda5e274509e93807c/src/main/kotlin/org/koitharu/kotatsu/parsers/site/all/ExHentaiParser.kt#L342-L354),
  JHenTai from the member's profile there, `forums.e-hentai.org/index.php?showuser=<member>`
  (https://github.com/jiangtian616/JHenTai/blob/f6996bb9ef6f18a695c512b58f9d94c757d5ec52/lib/src/network/eh_request.dart#L320-L328,
  https://github.com/jiangtian616/JHenTai/blob/f6996bb9ef6f18a695c512b58f9d94c757d5ec52/lib/src/utils/eh_spider_parser.dart#L505-L516);
  Komikku and LANraragi read no name, and Komikku's sign-in watches for Cloudflare's block on the forums
  (https://github.com/komikku-app/komikku/blob/d8119342ea88d3f6fc3269d6e90460c4c40f1dfc/app/src/main/java/exh/ui/login/EhLoginActivity.kt#L95-L108).
  Recorded signed in (2026-12-12), the forums' front page answered Shiori Desktop 403, Cloudflare's managed check
  ("Just a moment..."), which a source never passes. No page of `exhentai.org` names the account: its menu is the
  site's pages and the account's settings, and a gallery's page carries the member's number for its own scripts
  (`apiuid`), never a name. So the source can't say whose account is signed in, and offers no `account()`; a signed-in
  case reads the site as the account sees it all the same.
- **Signed in by the site's cookies** (auth kind `cookies`, `spec/requests.md` Accounts). The forums' sign-in
  page (`https://forums.e-hentai.org/index.php?act=Login&CODE=00`, JHenTai's `ELogin`) can't be passed in Shiori
  Desktop's window (the owner, 2026-12-12): its Cloudflare check never ends there. The Turnstile widget times out,
  `cf_clearance` is set, and the page that loads next is challenged again, while the same page passes in the owner's
  own Chrome. So that page (`auth.page`) opens in Chrome's own window, on an empty profile, and Shiori Desktop
  takes three cookies of `exhentai.org` from it; or the person pastes them from their own browser (the owner,
  2026-12-22). The forums sign in on `e-hentai.org`: `exhentai.org` sets its own as its home is visited after that. These are the three that the apps reading the site with a sign-in keep:
  - `ipb_member_id` and `ipb_pass_hash`, the forums' account and its password's hash;
  - `igneous`, ExHentai's own access.

  Komikku's sign-in keeps the three as
  https://github.com/komikku-app/komikku/blob/d8119342ea88d3f6fc3269d6e90460c4c40f1dfc/app/src/main/java/exh/ui/login/EhLoginActivity.kt#L210-L212
  and sends them with every request
  (https://github.com/komikku-app/komikku/blob/d8119342ea88d3f6fc3269d6e90460c4c40f1dfc/app/src/main/java/eu/kanade/tachiyomi/source/online/all/EHentai.kt#L926-L928).
  JHenTai's sign-in by cookies takes the three, `igneous` for ExHentai only
  (https://github.com/jiangtian616/JHenTai/blob/f6996bb9ef6f18a695c512b58f9d94c757d5ec52/lib/src/pages/setting/account/login/login_page_logic.dart#L216-L223).
  It refuses an `igneous` of `mystery`, which the site sets for an account it hasn't let in. Kotatsu's `authCookies`
  are the first two
  (https://github.com/KotatsuApp/kotatsu-parsers/blob/4d1e521aef7e4d9f41c65adda5e274509e93807c/src/main/kotlin/org/koitharu/kotatsu/parsers/site/all/ExHentaiParser.kt#L54).

  They're set for `exhentai.org` alone, for the site's pages and API: nothing signed in reads the forums. They aren't
  set for `e-hentai.org`: that would sign in the `e-hentai.org` package, which is recorded signed out.
  The site's own sign-in page goes back in the moment it can be passed in the window (kind `window`, its `page`
  above); a sign-in is one kind.
- **Its API** is `https://exhentai.org/api.php` (JHenTai's `EXApi`), sent the session like every request to the site.
- **Its pictures**: thumbnails on `s.exhentai.org` (sent the session) or the visitors' servers (`*.hath.network`, on
  any port); covers the API names; pages on the visitors' servers; a used-up allowance is `exhentai.org/img/509.gif`.
- **Continuity**: the key `exhentai.org`, the gallery's id as the ref, pages kept as `exhentai://{ref}/{n}.{ext}` (the
  compatibility sheet, `.work/compatibility.md`). The same gallery on E-Hentai is another gallery in the library, by
  design.

- **Signed out, recorded** (case `signed-out`): `exhentai.org/` sends the visitor to
  `forums.e-hentai.org/remoteapi.php?ex=…`, which sends them back to `exhentai.org/?poni=no`, which sends them to
  `exhentai.org/` again: a loop. The source reads the forums' hop back to `?poni=no` as the `sign-in` sign. The hop
  through the forums is how the site hands a forums session over to `exhentai.org`. The pasted `igneous` is that
  hand-over already made, so a request signed in this way shouldn't take the hop.

## Open

- **The account's own display settings** (the site's `uconfig`, kept with the account) may shape what a signed-in
  page shows: the list's look, thumbnails' size, the tags' language. The signed-in recordings show the owner's.
  The source must read a gallery list whatever look the account chose, or the notes must say which it needs.
