# Shiori sources

Every source Shiori reads from lives here as a package, with the spec they're written
against and the tools that test and pack them. Nothing here ships inside the public app.

The spec, the calls it gives a source, the helpers, the tools and the guide are together the **Shiori
Source SDK**. What runs a source, in Shiori Desktop and in the browser extension, is the **runtime**.

## Installing them

In Shiori Desktop, or in the Shiori web app with the browser extension, open **Settings → Extension →
Repositories** and paste this repository's address:

```
https://github.com/hikarin-dev/shiori-sources
```

Shiori reads the packed sources from the `repo` branch: what the release job wrote (`index.json` and
`packages/<id>/<version>/`), byte for byte, and nothing else. It's never edited by hand.

- In Chrome, the extension needs **Allow User Scripts** switched on, on its Details page. In Firefox its popup asks for the permission.
- A source whose site puts up a check that only a real browser passes is only available in the extension.

## Adding a source

Follow [PLAYBOOK.md](PLAYBOOK.md) from top to bottom; [spec/](spec/README.md) is what a source is held to.
`npm run sources -- new <id> --kind <works|series|both>` writes the files to start from, and
`npm run sources -- check <id>` says what is still missing, one verdict per point of the spec.

## What's here

| Folder | What it holds | Since |
|---|---|---|
| `spec/` | The source spec: what a package is, what a source answers, what the library and a host owe it | P1 |
| `packages/<id>/` | One folder per source | P2 |
| `families/<id>/` | One folder per family: the code and cases its sites share | P4 |
| `recordings/<id>/` | What each site answered, kept by request. Its pictures aren't here: they're on this computer only (below) | P2 |
| `lib/` | The helpers packed into every package | P2 |
| `tools/` | The scaffold, the recorder, the lint, the tester and the release job | P2 |
| `PLAYBOOK.md` | The fixed steps for adding a source | P2 |
| `accepted.json` | The points the owner has accepted as "not applicable". Only the owner edits it. There is none until the first | P2 |
| `seen.json` | What the owner has seen of a site by hand: the kind its sign-in has to be, a check that clears only in a browser. Only what the owner said goes in | P6 |
| `kept/<id>/` | One record of each shape people's galleries of a site keep, for `derive`. From the owner, never written by a source's author | P6 |
| `today.json` | What people's galleries carry today, for the sites they already have galleries from: the key, the site's home, one stored page's key, the form of a stored chapter's ref. Read from today's code. A source's author never edits it | P2 |

The plan this follows is `plans/source-spec.md` in the app's checkout. The phases (P1, P2, …) are
that plan's.

## How it is written

Everything here is TypeScript, run by Node as it stands (Node 24 or later: no build step for tools or tests).

- `npm install` once, for the type checker, the bundler and the browser driver.
- `npm test` runs the helpers' and the tools' own tests. `npm run typecheck` checks every file.
- The library's host half lives in the app's repository (`src/sources/` of the checkout this folder sits in). `lib/host.ts` is the one file that reaches it.

## How a site is asked

`record`, `live`, `look`, `read` and `sign-in` run the package in Shiori Desktop's own runner, started for
development (`tools/runner/`): the app's Electron, its sender, its site pages and its session,
with the package loaded as its working folder. A source whose manifest needs what Shiori Desktop
can't give (a site's check that passes only in a real browser) is run in Edge or Chrome instead, on
a profile of the tool's own (`tools/runner/browser.ts`). Nothing is shown on the screen. `replay` and
`check` need none of it: they run offline, in a browser, from the recordings.

- **Build the app first.** In the app's folder: `npm install` there and in `desktop/`, then
  `npm run build`. The runner loads the built `dist/`.
- **Its data folder is `shiori-sources/runner/` in the user's local data folder**
  (`%LOCALAPPDATA%` on Windows, `~/.local/share` elsewhere), outside every checkout and shared by
  them all, kept between runs: the session's cookies, the keys the owner entered (encrypted) and
  the sessions noted, so a site is signed in to and a key entered once, for every worktree. It
  holds no one's library. One run holds it at a time: a run from another checkout while one is
  going is refused, naming it. Delete the folder to start signed out.
- **`sign-in <id>` is the owner's alone.** It opens the source's sign-in window (an `auth` of the
  kind `window`) on that session, Shiori Desktop's window the site's cookies are pasted into (of
  the kind `cookies`), or the window a key is entered in, and ends when the window is closed.
  Pasted cookies and keys are kept encrypted in the data folder. An agent never runs it.
- **Every request that reaches the site counts**, a site page's own included, against 60 live
  requests for a build, or what the owner granted it (`recordings/<id>/granted.json`). A build whose budget is spent is refused before anything starts.

## What the tools don't do yet

The spec says what a tool does when it's whole. Until then:

- **Recordings are kept whole.** Nothing trims one to what the cases read.
- **A stand-in can't be drawn,** so a source that puts a scrambled page back can't be replayed.
- **`arrange`** has no check: its point (S6.2) reads "this tester doesn't check … yet".
- **The app doesn't show a source's report yet.** It's published with each package (`report.json`).
- **`today.json` has a stored page's key, and a stored chapter ref's form, for the sites rebuilt
  so far.** Each is added, from today's code, before its source is rebuilt.
- **There's no `bench`.**

## Rules of this repository

- **The spec, the helpers and the tools name no site.** Sites are named only in `packages/`,
  `families/` and `recordings/`.
- **A package is made one way:** by the release job. Nothing is packed or published by hand.
- **Facts from references, never code.** A reference client gives a site's addresses, parameters,
  limits and quirks. Nothing is copied or translated from it line by line.
- **No one asks a site except through the recorder.** It keeps to the source's pace and to a
  budget of live requests.
- **No recorded picture of a site goes to GitHub** (the owner's rule, 2026-12-12). This repository
  is public. The tools keep pictures outside every checkout, on this computer alone, in
  `shiori-sources/recorded-pictures/` in the user's local data folder (`%LOCALAPPDATA%` on
  Windows). Git refuses picture files under `recordings/`, and a test fails if it tracks one. On
  another computer, replay makes a stand-in again from what its recording says; a case whose
  picture can't be had is `untested` until it's recorded again.
