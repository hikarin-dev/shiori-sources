# The library's host half, and a host

Points **L1**, **L3–L6** (the library's host half) and **H** (a host). Also: versions, the index,
and where development runs.

The host half is written once, in the public app repository, and names no site. Every host runs
that same code, and the tester replays against it. A host supplies only the few things that
differ by place (H).

## The gate (L1)

Every request passes here, and the rules hold whatever a source asks for.

- **L1.1 Declared hosts only,** over `https`. A redirect is followed only to another declared
  host, each step checked. Anything else is refused and the call fails.
- **L1.2 Never a private, loopback or link-local address:** not as a name, and not as what a
  name resolves to, wherever the host can tell.
- **L1.3 Only the headers a source may set** ([requests.md](requests.md)). `cookie` and
  `authorization` are never taken from a source.
- **L1.4 The session and the key are attached here.** A request carries the site's session only
  where its host's rule says so, and a key only as `auth.key` says. A source never sees either.
- **L1.5 `referer`, `origin` and the name a request carries** are sent as the host's rule
  declares, the same from every host.
- **L1.6 Text is never answered from an HTTP cache.** A picture may be: a permission, which a
  host that keeps no HTTP cache simply doesn't use.
- **L1.7 Sizes are capped:** 16 MB for text, 64 MB for a picture, and the host's own limit for an
  archive.
- **L1.8 A token a site page earned** is attached here and renewed here
  ([requests.md](requests.md), Site pages).
- **L1.9 A pass a site page earns:** a request that meets a `check` sign that names no page has it opened,
  once for every request waiting on it and in a turn of its own, and is tried once more.

## Answers are checked (L3)

- **L3.1** Every answer is checked against the model before the app takes it. One that doesn't
  fit fails the call as `changed`.
- **L3.2** A field the library doesn't know is dropped, never refused. So a source written
  against a newer model still answers.
- **L3.3** A word the library doesn't know, in a list that can grow, reads as the list's general
  one ([model.md](model.md)).
- **L3.4** Sizes are capped: 2,000 characters for a text, 20,000 for a description, 20,000
  entries for a list, 128 KB for `extra`.
- **L3.5** An address in an answer is `https`. A picture's is on a declared host.
- **L3.6** The library's own code holds only the categories and ratings the app ships. One a
  source declares is known for that source's answers, with the name to show for it.

## Pictures (L4)

- **L4.1** A picture's type is read from its bytes. A page of markup served with a picture's
  status is caught here.
- **L4.2** A picture is checked whole before it's stored: against the length the answer gave,
  and by the way its format ends. One cut short is a failed transfer and is tried again.
- **L4.3** A sheet holding several thumbnails is fetched once and cut here.
- **L4.4** `arrange` draws off the main thread and encodes without loss, at the picture's own
  size. What it's handed comes from a source and is checked first: a whole picture, read from
  its bytes; at most 65,536 moves, each lying within the picture. Anything else is `changed`.
- **L4.5** A picture is stored as served. Nothing is encoded again but what `arrange` made.

## Reading and downloading (L5)

A source answers `pages` and pictures. Everything around them is here.

- **L5.1 The queue.** A download skips the pages already stored, by number, and resumes where
  it stopped. Overwriting stores each page over its old copy: a gallery is never emptied first.
  A page's plain address that answers as gone or refused is asked for once more, from a page
  list asked afresh.
- **L5.2 Read-ahead** stores only what's missing around the page on screen, nearest first: that
  page, then outwards, the page after before the page before: as many pages as the source's
  `ahead`, or as the person chose. The page count of a gallery that had none is written then.
- **L5.3 A series' roster comes first, whole.** Every chapter is written in one go from the
  chapter list, each with what the list gives. Page counts the list lacks are filled in after,
  by `pages`, nearest the chapter being read first, a failing chapter skipped. It stops if the
  series is deleted.
- **L5.4 An archive** is fetched with progress and unpacked here. Its pages are its pictures in
  the natural order of their names, numbered from 1 in that order, and their number must be the
  work's page count. An entry is a picture by its bytes (L4.1). Anything else in it (a
  `meta.json` beside `1.webp`, a text file, a folder) is skipped, and takes no number. It is asked
  for in a download the person started of a work with no page stored, where the source has
  `archive` and what unlocks it is there (a key kept, or the person signed in); never to read
  ahead. One that can't be had, or isn't the whole work, is left for the pages one by one.
- **L5.5 A locked chapter is never asked for.**
- **L5.6 Details that cost a request a card** are asked after the cards are shown, and filled in
  where the cards are. With `details: 'each'` they are asked a card at a time, a few at once, in the
  cards' order: each shows as soon as it comes, and those of cards no longer shown aren't asked.
- **L5.7 A job's progress is told by pages.** The pages already stored count from the start, so
  a download taken up again shows where it stands. A series is measured by its pages, never by
  its chapters: a chapter that hasn't said its count is guessed from the ones that have, and the
  report says while any is a guess. A page still arriving counts by the part that has come. The
  bar never moves back, and it's whole only when the job is done. One report, the same from
  every host, so no source and no host counts for itself.
  - While any count is a guess, the total is one too: a host shows no numbers then, only that
    the job waits or has begun.
  - A job waits only behind another job of its source. Alone on its source it has begun, from
    its first report on.

## Storing (L6)

- **L6.1** A gallery is known by its source's `id` and its ref. One found is used, never made a
  second time.
- **L6.2** A gallery stores its item's `extra`, with the version of the source and of the model
  that last read it.
- **L6.3** A stored page's key comes from the source's template ([package.md](package.md),
  Continuity), filled from the ref and what the gallery keeps, and ends with the page's number
  and the picture's real type.
- **L6.4** When the source's or the model's version moves on, `derive` is run over what's
  stored, with no request, and the new fields are written.
- **L6.5** `stats` are never stored as fields.

## What a host supplies (H)

- **H1 A sender.** It sends what the gate hands it and nothing else: the method, the body, the
  headers, the `referer` and `origin`, the session or none, a browser's name or the app's own. It
  follows no redirect by itself, streams what comes back, can be stopped, and reports the
  status, the final address and the headers.
- **H2 Sessions.** One session for sources, apart from the app's own. A sign-in window opens on
  it; for a sign-in by pasting, the cookies pasted into the host's own window are kept as a key
  is and set on it while the host runs ([requests.md](requests.md), Accounts). Signing out
  clears the cookies of the domains the manifest names, and forgets what was pasted. Secrets are kept where
  the host keeps secrets, and no source can read them: a key is entered in the source's
  settings, handed to the gate alone, and removed by signing out. It's kept encrypted by the
  system's own store where the host can reach one (Shiori Desktop); a browser gives an extension
  none, so there it's kept in the extension's own storage, as it is. The host tells the library whether the
  person is signed in to each source (a key entered, cookies pasted, or the session its window
  set: the cookies that carry it, noted by name as the window closes, still there), for the limits that raises
  (L2.2), and to show them signed in whether or not the source's `account()` names them.
- **H3 Site pages.** The host opens a declared page on the sources' session, runs the named
  function of `page.ts` in the page's own world at the moment the manifest says, and hands it a
  channel only the two share. On `check` it shows the person the page the `check` sign names, or
  else the page that earns the pass, on the same session, and resumes what waited once it
  passes. In a browser's extension that page is a tab of the person's own browser. It closes a page
  no one has used for a while. The site's own scripts can
  neither read nor forge what passes between the function and the host. The page goes only to
  the hosts the manifest declares, opens no window, downloads nothing and is granted nothing.
- **H4 The frame** a source runs in (The wall, below).
- **H5 Stores and reports:** where pages, galleries, settings and the traffic log are kept, and
  where a job's progress is told.
- **H6 Saying what it can't host.** A source whose `needs` the host can't give is listed as
  unavailable there, with the reason. It's never run in part. A source that needs `check` runs in a
  browser's extension, and Shiori Desktop says it's only available there.
- **H7 Checking before installing.** The host checks each file of a package against the index's
  SHA-256 before it installs it, and asks the person again when an update reaches a host the
  version before didn't.
- **H8 Versions.** The host refuses a package it's too old for, and keeps the one it has running
  (Versions, below). A host that reads its packages from a folder and keeps no copies has none
  to keep: there the package is listed, with what it needs, and not run.
- **H9 A test of the ways out.** Each host keeps a test that tries every known way of sending
  something from the frame. A way found later is added once.

What each host can't give today is a fact about the host, kept with it, and never part of this
spec.

## The wall

A source meets the same environment in every host and in the tester:

- a frame of its own, on an origin of its own, never the app's;
- one frame deeper than the walled page. The walled page hosts the source's frame and nothing
  else, since a page's policy can't stop the page navigating itself and its parent's can;
- nothing but what [calls.md](calls.md) lists under "What the frame offers";
- one way out: a message port to the library's host half;
- no sight of another source's answers, settings or keys.

`page.ts` runs in the site's page, which is the site's own sandbox, and is handed nothing of the
app's but its channel.

How strongly the wall is held differs by host, and the difference is deliberate:

- **Where a person installs packages from an address in Shiori Desktop,** the wall is real. The frame has a
  session of its own with its network shut: every request cancelled, a proxy that leads nowhere,
  no peer connections outside that proxy, no navigating away, no windows. And one setting of the
  whole host, since no session can refuse it: no page looks a name up because a hint asked it to
  (`dns-prefetch`; a lookup goes to whoever answers for the name). A content policy is a second
  layer that names what a source tried.
- **Where a person installs them in a browser's extension,** the wall is weaker: a browser lets no
  extension close every way out of a page (peer connections, a hint to connect ahead). The frame's
  content policy is all that holds it, and the person is told so before they add an address.
- **Where the packages were bundled when the host was built,** the wall is a guard against
  accident. It's there so a source that works there works everywhere, not for safety.

## Versions

- **`spec` is `major.minor`.** Within a major the spec only adds.
- **A minor counts what a host must provide:** a handle, a manifest field, a rule of the host
  half. The helpers aren't in it, since they travel inside each package. So most new sources
  need no new host.
- **A package that needs a newer minor than the host has** isn't installed or updated. The
  person is offered an update of the host, and the version installed keeps running.
- **A package of another major** is treated the same. One major is live at a time, and the index
  says which.
- **The model's version is the spec's.**
- **A source's version is the spec's major, then its releases under it:** `1`, `1.1`, `1.2`, …, compared part by
  part as numbers. A new major is every source rebuilt against the next spec, never one source's own news.

## The index

The release job writes one `index.json` beside the packages. It's the only file that ever
changes: a package's files live under their version and are never rewritten.

```ts
interface Index {
  format: 1;
  spec: string;                    // the major that's live: "1"
  made: string;                    // when, as an ISO time
  packages: IndexEntry[];
}

interface IndexEntry {
  id: string;
  version: string;                 // "1", "1.1", … (Versions)
  spec: string;                    // "1.0"
  name: string; names?: Record<Lang, string>;
  icon?: Address;                  // the site's own icon, for a list of sources not installed yet
  kind: 'works' | 'series' | 'both';
  adult: boolean;
  languages: Lang[];
  hosts: HostPattern[];            // every pattern it reaches, for "this update also reaches…"
  needs: string[];
  path: string;                    // "packages/<id>/<version>/"
  files: Record<string, string>;   // each file's name → its SHA-256, in hex
}
```

- Everything in an entry but `path` and `files` is copied from the published manifest, so a host
  can list sources before it fetches any.
- A host fetches the index, then a package's files from `path`, and checks each against `files`
  (H7).
- Where the index is published, and whether it's signed, isn't part of 1.0.

## Where development runs

The recorder, `live` and `bench` ask a real site. They run in one place only: **a host's own
runner, started for development.**

- The runner loads the package from its working folder, says plainly that it's unreleased, and
  the tester drives it.
- It asks the site as a person's use will: the real sender, real site pages, real sessions. The
  owner signs in there. An agent never handles a password or a cookie.
- Each case runs on a fresh source (its own frame, nothing kept in `h.cache` from the case
  before, as in replay), and a site page stays open across a run's cases, as it stays across a
  source's calls in a host. So a run costs its exchanges' requests and one load of each page.
- It keeps a data folder of its own between runs, so a site is signed in to once and no library
  of the owner's is touched. The folder is the user's, outside every checkout and shared by all
  of them (`shiori-sources/runner/` in the user's local data folder: `%LOCALAPPDATA%` on Windows,
  `~/.local/share` elsewhere): a sign-in or a key is kept once for every worktree, and never in a
  repository. One run holds it at a time, from whichever checkout; another is refused, naming
  the run that holds it.
- **It's the only way anyone asks a site while writing a source.** No script of one's own, no
  browser tool, no other sender. Each would have a pace and a session of its own, outside the
  budget of live requests ([tester.md](tester.md)).
- **The browser host.** Where a source `needs` `check` for pages that earn a pass, the runner asks its
  site through the Edge installed on the computer instead of Shiori Desktop's session: started with nothing shown,
  on a profile of its own kept in the same data folder, with a small extension of the tools' in it that asks as
  Shiori's browser extension does (the browser's own `fetch`; the site's page in a hidden frame). It says of itself
  what that browser always says, and what a framed page asks leaves as the page sent it. A check that doesn't pass
  by itself is the owner's to pass (`pass`). Where a source needs `check`, every case of its is asked this way, so a pass
  is wanted for its lists too.
  - **The site's page is framed by an empty page of no origin,** and that by the host's own. Framed by an extension
    itself, it's the site's own to the browser: a service worker the site left there when a person opened it may answer
    in the check's place, with the pass that person has, and none is earned for the host's requests. Where no such browser is installed, the runner can't give `check`.
- A source only one kind of host can run is developed in that host's runner. Of a source that
  needs what a host can't give (`needs`), that host's runner runs the cases that don't need it,
  and leaves out those that do for a host that can ([tester.md](tester.md), Cases).
- It shows nothing on the screen but the sign-in window, which only the owner opens: the site's
  sign-in page; for a sign-in by pasting, Shiori Desktop's own window the cookies are pasted
  into; or, for a key, a small window the key is typed or pasted into. The key is kept
  encrypted in the runner's data folder, handed only to the cases that run signed in, and never
  shown, printed or written as itself; pasted cookies are kept as the app keeps them (encrypted,
  set on the runner's session while a case that runs signed in runs, as the key is handed only
  to those), and never shown, printed or written as themselves either; the session a sign-in
  window set goes, the same way, only with the cases that run signed in. Signing out removes them.
- It refuses to start for a build whose budget of live requests is spent, or beside an app that
  isn't built.
- A case that names settings is asked with them chosen so; any other runs with each at its
  default.
