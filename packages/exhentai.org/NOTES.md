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
  `sign-in` sign. The person signs in to their E-Hentai account in Shiori Desktop's window, on the forums' sign-in page
  (JHenTai's `ELogin`); the account must have access to ExHentai. `account` reads the name from the forums' front page,
  as Kotatsu does.
- **Its API** is `https://exhentai.org/api.php` (JHenTai's `EXApi`), sent the session like every request to the site.
- **Its pictures**: thumbnails on `s.exhentai.org` (sent the session) or the visitors' servers (`*.hath.network`, on
  any port); covers the API names; pages on the visitors' servers; a used-up allowance is `exhentai.org/img/509.gif`.
- **Continuity**: the key `exhentai.org`, the gallery's id as the ref, pages kept as `exhentai://{ref}/{n}.{ext}` (the
  compatibility sheet, `.work/compatibility.md`). The same gallery on E-Hentai is another gallery in the library, by
  design.

- **Signed out, recorded** (case `signed-out`): `exhentai.org/` sends the visitor to
  `forums.e-hentai.org/remoteapi.php?ex=…`, which sends them back to `exhentai.org/?poni=no`, which sends them to
  `exhentai.org/` again: a loop. The source reads the forums' hop back to `?poni=no` as the `sign-in` sign. The hop
  through the forums is how the site hands a forums session over to `exhentai.org`, so a sign-in on the forums' page
  should be enough.

## Open

- Whether that hand-over happens on the first request after signing in, or the person must open `exhentai.org` in the
  same window first, is for the owner's sign-in to show. If ExHentai still answers empty or loops once signed in, the
  sign-in page should be the site's own `https://exhentai.org/bounce_login.php` (Kotatsu's `authUrl` on that host).
