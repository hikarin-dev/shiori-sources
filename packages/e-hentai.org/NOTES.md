# e-hentai.org

E-Hentai, a site of the `ehentai` family: how its galleries are read, the references and what's odd are in
`families/ehentai/NOTES.md`. What's this site's own is here.

## References

The family's, listed in full in `families/ehentai/NOTES.md`:

- Kotatsu, ExHentaiParser: https://github.com/KotatsuApp/kotatsu-parsers/blob/4d1e521aef7e4d9f41c65adda5e274509e93807c/src/main/kotlin/org/koitharu/kotatsu/parsers/site/all/ExHentaiParser.kt
- E-Hentai wiki, API: https://ehwiki.org/wiki/API
- JHenTai: https://github.com/jiangtian616/JHenTai/tree/f6996bb9ef6f18a695c512b58f9d94c757d5ec52 (its downloads' pace:
  https://github.com/jiangtian616/JHenTai/blob/f6996bb9ef6f18a695c512b58f9d94c757d5ec52/lib/src/setting/download_setting.dart#L28-L30)
- LANraragi: https://github.com/Difegue/LANraragi/blob/e1b35132b1c9032de1d39c49c80fee0363dddbfd/lib/LANraragi/Plugin/Metadata/EHentai.pm
- Komikku: https://github.com/komikku-app/komikku/blob/d8119342ea88d3f6fc3269d6e90460c4c40f1dfc/app/src/main/java/eu/kanade/tachiyomi/source/online/all/EHentai.kt

## This site

- **No sign-in.** Everything read here, E-Hentai shows signed out. The account people have is ExHentai's sign-in, a
  source of its own.
- **Its API** is `https://api.e-hentai.org/api.php` (the wiki's), sent no session.
- **Its pictures**: covers and thumbnails on `ehgt.org`, pages on the visitors' servers of the network the site runs
  (`*.hath.network`, on any port).
- **Continuity**: the key `e-hentai.org`, the gallery's id as the ref, pages kept as `ehentai://{ref}/{n}.{ext}` (the
  compatibility sheet, `.work/compatibility.md`).
