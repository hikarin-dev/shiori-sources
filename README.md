# Shiori sources

Private. Every source Shiori reads from lives here as a package, with the spec they're written
against and (from P2) the tools that test and pack them. Nothing here ships inside the public app.

## What's here

| Folder | What it holds | Since |
|---|---|---|
| `spec/` | The source spec: what a package is, what a source answers, what the library and a host owe it | P1 |
| `packages/<id>/` | One folder per source | P2 |
| `families/<id>/` | One folder per family: the code and cases its sites share | P4 |
| `recordings/<id>/` | What each site answered, kept by request | P2 |
| `lib/` | The helpers packed into every package | P2 |
| `tools/` | The scaffold, the recorder, the lint, the tester and the release job | P2 |
| `PLAYBOOK.md` | The fixed steps for adding a source | P2 |
| `accepted.json` | The points the owner has accepted as "not applicable". Only the owner edits it | P2 |
| `today.json` | What people's galleries carry today, for the sites they already have galleries from: the key, the site's home, one stored page's key. Read from today's code. A source's author never edits it | P2 |

The plan this follows is `plans/source-spec.md` in the app's checkout. The phases (P1, P2, …) are
that plan's.

## How it is written

Everything here is TypeScript, run by Node as it stands (Node 24 or later: no build step for tools or tests).

- `npm install` once, for the type checker, the bundler and the browser driver.
- `npm test` runs the helpers' and the tools' own tests. `npm run typecheck` checks every file.
- The library's host half lives in the app's repository (`src/sources/` of the checkout this folder sits in). `lib/host.ts` is the one file that reaches it.

## What the tools don't do yet

The spec says what a tool does when it's whole. Until then:

- **`record` and `live` ask through a plain sender of the tester's own,** not a host's runner. So a
  source with a sign-in or a site page can't be run against its site, and whether a host needs its
  `referer` or `origin` can't be seen (a browser host shows it).
- **Recordings are kept whole.** Nothing trims one to what the cases read.
- **A stand-in can't be drawn,** so a source that puts a scrambled page back can't be replayed.
- **`arrange`, site pages, thumbnail sheets, archives and families** have no check: their points
  read "this tester doesn't check … yet".
- **`today.json` has a stored page's key for the sites rebuilt so far.** One is added, from the
  site's continuity sheet, before its source is rebuilt.
- **There's no `bench`.**

## Rules of this repository

- **The spec, the helpers and the tools name no site.** Sites are named only in `packages/`,
  `families/` and `recordings/`.
- **A package is made one way:** by the release job. Nothing is packed or published by hand.
- **Facts from references, never code.** A reference client gives a site's addresses, parameters,
  limits and quirks. Nothing is copied or translated from it line by line.
- **No one asks a site except through the recorder.** It keeps to the source's pace and to a
  budget of live requests.
