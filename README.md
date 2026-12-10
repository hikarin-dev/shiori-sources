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

The plan this follows is `plans/source-spec.md` in the app's checkout. The phases (P1, P2, …) are
that plan's.

## How it is written

Everything here is TypeScript, run by Node as it stands (Node 24 or later: no build step for tools or tests).

- `npm install` once, for the type checker, the bundler and the browser driver.
- `npm test` runs the helpers' and the tools' own tests. `npm run typecheck` checks every file.
- The library's host half lives in the app's repository (`src/sources/` of the checkout this folder sits in). `lib/host.ts` is the one file that reaches it.

## Rules of this repository

- **The spec, the helpers and the tools name no site.** Sites are named only in `packages/`,
  `families/` and `recordings/`.
- **A package is made one way:** by the release job. Nothing is packed or published by hand.
- **Facts from references, never code.** A reference client gives a site's addresses, parameters,
  limits and quirks. Nothing is copied or translated from it line by line.
- **No one asks a site except through the recorder.** It keeps to the source's pace and to a
  budget of live requests.
