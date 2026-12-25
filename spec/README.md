# The source spec

**Version 1.2, draft.** Written 2026-12-10 (P1). It stays a draft through the calibration, the
step built to find its faults, and is frozen when the calibration ends. From then on a version
only adds (Versions, in [host.md](host.md)).

A **source** is one site Shiori can browse, read and download from. This spec says what a source
is made of, what it must answer, and what it's given to do so.

## The three parties

| Party | What it is | Where it lives |
|---|---|---|
| **A source** | One site's own knowledge: its addresses and how to read its answers. A package | This repository, `packages/` |
| **The library** | Everything sources have in common. Two halves: **helpers** packed beside each source (parsing, dates, languages, the model's shapes), and **the host's half** (the gate, the budget, the queue, validation, storing) | Helpers: here, `lib/`. The host's half: the public app repository, written once |
| **A host** | Where sources run. It supplies the few things that differ by place: sending a request, opening a site's page, keeping sessions and files | Shiori Desktop's runner; the extension |

A source never sends a request, never waits, and keeps nothing. It's handed the means for each
by the library ([calls.md](calls.md)).

## The files

| File | What it settles | Points |
|---|---|---|
| [package.md](package.md) | The package, its manifest, refs, families, continuity with galleries people already have | S1, S9, S10 |
| [model.md](model.md) | The shapes a source answers in | S2 |
| [calls.md](calls.md) | The calls a source writes, what it's handed, and what its frame offers | S3 |
| [requests.md](requests.md) | What a request may be, site pages, pictures, accounts and settings | S4–S7 |
| [traffic.md](traffic.md) | Pace, budgets, turns, priority, back-off, and the error codes | S8, L2, L7 |
| [host.md](host.md) | What the library's host half does for every source, what a host supplies, the wall, versions, the index | L1, L3–L6, H |
| [capture.md](capture.md) | What a source says of its site's own pages, as a person browses them | S11 |
| [tester.md](tester.md) | Cases, recordings, the checks no package can change, the report, the release job | none of its own |
| [points.json](points.json) | Every point: its id, who owes it, and what proves it. The tester reads its list from here | all |

## Points

Each rule that can be checked is a **point** with an id that never changes or gets reused.

| Prefix | Whose rule | Where its verdict shows |
|---|---|---|
| **S** | A source's | In that source's report, one verdict per point |
| **L** | The library's | Proved once, by the library's own tests, for every source at a time |
| **H** | A host's | Proved once per host, by that host's tests |

A point says **who owes it**:

| Owed | Meaning |
|---|---|
| `required` | Every source |
| `series`, `works` | Every source of that kind |
| `where` | Owed wherever the site has the thing, at the cost the point names. Where it hasn't, the point is "not applicable", with a reason and the evidence |
| `existing` | A source that replaces one people already have galleries from |
| `family` | A site of a family |

And **what proves it**:

| Proof | Meaning |
|---|---|
| `schema` | The manifest read as data, with no code run |
| `lint` | The package's files read as text |
| `tester` | A check the tester runs on every source, which no package can change ([tester.md](tester.md)) |
| `case` | One of the source's own cases, replayed |
| `live` | A run against the real site, by hand |
| `review` | The owner's look. Used only where nothing else can tell |
| `library`, `host` | That party's own tests |

Where two proofs are named, both must hold.

## Words

- **must**, **never**: a point. Breaking it fails the source.
- **may**: allowed, and nothing depends on it.
- **A ref** is a source's own lasting name for an item or a chapter. **An item** is one work or
  one series. **A work** is a single thing with pages. **A series** has chapters, each with pages.
- **Kept** is what a gallery stores of its source's answer (the model's `extra`).
- **An address** is an absolute `https` address.

## What 1.0 leaves out on purpose

Each is an addition for a later version, not a gap:

- sign-in by OAuth: no site needs it yet;
- a `referer` that changes with each request;
- reading rules as data in place of code;
- JXL, and converting pictures.
