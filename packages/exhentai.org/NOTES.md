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

- **Signed in only.** ExHentai answers an empty page to anyone it doesn't let in (JHenTai's "sad panda"): the
  `sign-in` sign. The account must have access to ExHentai. `account` reads the name from the forums' front page, as
  Kotatsu does.
- **Signed in by pasting the site's cookies** (auth kind `cookies`, `spec/requests.md` Accounts). The forums' sign-in
  page (`https://forums.e-hentai.org/index.php?act=Login&CODE=00`, JHenTai's `ELogin`) can't be passed in Shiori
  Desktop's window (the owner, 2026-12-12): its Cloudflare check never ends there. The Turnstile widget times out,
  `cf_clearance` is set, and the page that loads next is challenged again, while the same page passes in the owner's
  own Chrome. So the person signs in to `exhentai.org` in their own browser and pastes three of its cookies into
  Shiori Desktop's window. These are the three that the apps reading the site with a sign-in keep:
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

  They're set for `exhentai.org`, for the site's pages and API, and for `forums.e-hentai.org`, for `account`. They
  aren't set for all of `e-hentai.org`: that would sign in the `e-hentai.org` package, which is recorded signed out.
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

- **Is the forums' front page challenged too?** The owner saw the check on the sign-in page. If the front page
  `account` reads is checked as well, then `account` fails as `changed` with the session pasted. The recording of
  `account` will show whether that happens. If it does, `account` should read the name from a page of `exhentai.org`.
- **The account's own display settings** (the site's `uconfig`, kept with the account) may shape what a signed-in
  page shows: the list's look, thumbnails' size, the tags' language. The signed-in recordings show the owner's.
  The source must read a gallery list whatever look the account chose, or the notes must say which it needs.
