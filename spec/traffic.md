# Traffic and errors

Points **S8** (what a source declares), **L2** (how the library spends it) and **L7** (errors).

A site sees one visitor, however many things Shiori is doing. Limits and bans are per address,
so the budget is the source's, never a job's. A source declares its numbers and schedules
nothing. The library does all of the scheduling, once, for every source.

## What a source declares

```ts
interface Pace {
  interval?: number;       // milliseconds between the starts of two requests that aren't pictures
  jitter?: number;         // up to this many more, at random
  images?: number;         // pictures transferring at once
  concurrency?: number;    // requests that aren't pictures in flight at once. 1 where left out
  basis: Basis;
}

type Basis =
  | { from: 'published'; url: Address }   // the site's own documented limit
  | { from: 'reference'; url: Address }   // an established client's setting
  | { from: 'measured'; date: string }    // what the traffic log showed, and when
  | { from: 'default' };                  // nothing known: the library's cautious default

interface Bucket {
  match: string;           // a host pattern and a path's start: "api.example.org/servers/"
  method?: 'GET' | 'POST'; // only requests of this method…
  path?: string;           // …and whose path fits this pattern: "/servers/{id}/download"
  interval?: number;       // milliseconds between requests that fit…
  perMinute?: number;      // …or how many a minute (a published number as the site says it)
  hold?: { remaining: string; resume: string };   // the answer's headers that say how many are
                                                  // left, and when to go on
  basis: Basis;
}

interface Rates {
  ahead?: number;          // pages read ahead of the one on screen
  pages?: number;          // pages of one download in work at once
  jobs?: number;           // downloads of this source taking turns at once
}
```

- **`pace`** is the whole source's. With `from: 'default'` it gives no numbers and gets the
  library's: one request a second, three pictures at once.
- **`buckets`** are for an address with a limit of its own. A request that fits a bucket is
  paced by it as well as by `pace`.
  - A request fits a bucket by its host and its path's start (`match`), and by its method and the
    pattern its path fits, where the bucket names them. So a download asked by a POST, with a
    limit of its own, is told from the page it hangs under. The pattern is a path from its first
    `/`, with holes as in `reads` ([package.md](package.md), Refs): a hole fits one segment, and a
    parameter it doesn't name is ignored.
  - A pattern may name a parameter (`/search?q={q}`), and then fits only a request that has it. It can't name one that is
    absent, so a search's later parts wait as its first does.
  - A request is held by the first bucket it fits, in the order written.
- **Signed in, a site may allow more.** A sign-in that unlocks `limits` declares the pace and the
  buckets for then, in `auth` ([requests.md](requests.md), Accounts), on the same evidence.
- **`shares`** names a budget several sources run on, for sites that share servers. The first of them names it, by the
  software or company the servers are of, and the others repeat it. Sources
  with the same `shares` are one visitor: one pace (the slowest declared among them), one hold,
  one ban.
- **`rates`** are what the library may do at most for this source, by job. Each has a default of
  the library's: 2 pages ahead (and as many behind: read-ahead goes outwards from the page on
  screen, host.md L5.2), 3 pages of a download at once, 2 downloads taking turns. They're
  numbers in the manifest and never code, so one place sets them.
- **`signs`** say what this site's throttle, ban and quota look like
  ([requests.md](requests.md)).

A published limit is kept with a fifth to spare: a site counts arrivals, and requests sent exactly at the limit arrive
closer than they left. `perMinute` with a `published` basis is the site's own number, as it says it, and the library
sends a fifth fewer. An `interval` is kept as it is, so one worked out from a published limit has the spare in it.

Limits are never found by pushing a site until it refuses. They come from what the site
publishes, from what an established client keeps to, or from the library's own traffic log of
ordinary use.

- **A reference that sets no limit of its own still keeps to one:** its HTTP client's (OkHttp,
  for Mihon's and Keiyoushi's: five requests at once to a host). That is a `reference` basis,
  and so is what the site's own page asks at once (its 25 cards' files together, say), with the
  page's address. The library's default is for a site where nothing at all is known, never for
  one a reference already reads: a list part shouldn't take far longer than the site's own page.

Points:

- **S8.1** `pace` has a basis with its evidence: the address of the published limit or of the
  reference's setting, or the date of the measurement.
- **S8.2** The requests of every case keep to the declared pace and buckets. A redirect's steps
  are its request's (L2.2): the tester times a chain by its first request.
- **S8.3** An address with a limit of its own has a bucket.
- **S8.4** A source whose requests reach servers another source's also reach names the same
  `shares`.

## How the library spends it

- **L2.1 One budget per source,** or per group that `shares` one. Every download, the reader's
  read-ahead and everything Browse asks draw on it. More jobs never mean more requests.
- **L2.2 The pace is a ceiling.** Requests that aren't pictures start at least `interval` apart
  (plus up to `jitter`), at most `concurrency` in flight. At most `images` pictures transfer at
  once. The library never goes faster than declared, whatever the site would bear. While the
  person is signed in, `auth.pace` and `auth.buckets` stand for `pace` and `buckets`, each where
  declared, and a budget several sources share keeps to the slowest of them as each stands.
  - **A redirect is part of the request it answers.** Its steps (five at most) are followed at
    once, within that request's turn, and take no turn of their own. The site led there itself,
    as it would lead any browser at once; and a pace read from a reference is a pace of calls
    whose redirects its client follows inside the one call. Pacing each step would hold a
    person's page for no limit anyone has shown.
- **L2.3 A bucket holds its own.** A request that fits one waits for the bucket and for the
  pace. Where the bucket names headers, a count of none left holds its requests until the time
  the answer names.
- **L2.4 Jobs take turns by unit.** A unit is a chapter or a single work. Several jobs on one
  source take turns unit by unit, so a short job finishes soon behind a long series. A job alone
  has the whole budget.
- **L2.5 What the person waits for goes first.** Inside one budget:
  1. the open reader's read-ahead;
  2. what the person just asked of Browse: a list's part, a search, an item, its page
     thumbnails, and its cards' covers;
  3. downloads, and a series' missing page counts nearest the chapter being read;
  4. Browse's extras: details that cost a request a card, and the rest of a series' page counts.
- **L2.6 A throttle slows everything.** A `throttled` answer holds every request to the source
  until the time it names, never sooner, and 30 seconds where it names none. The pace is then
  halved, and it steps back toward the declared pace after every 20 answers in a row with no
  such sign. Each further throttle halves it again, to an eighth at most.
- **L2.7 A ban or a used-up quota stops the source.** Every job on it stops and nothing more is
  asked, until the person explicitly starts something again.
- **L2.8 Failures are retried here, and only here.** A failure of the network, a timeout (20
  seconds for text, 60 for a picture) and a 5xx are tried up to three times, 2 seconds apart and
  then doubled. A host's `retry` rule adds its statuses. Nothing else is retried.
- **L2.9 Nothing is asked twice.** Identical requests in flight share one answer. A list's or a
  search's answer is kept five minutes. A page list just asked for a count serves the reading
  that follows.
- **L2.10 Across sources** each budget runs by itself, side by side. The host has one number for
  the pictures transferring at once over all of them, since the person's connection is the one
  thing they share.
- **L2.11 The traffic log.** Each throttle sign, ban and slowing answer is written to a log that
  stays on the person's machine, with the pace at the time. It's what `measured` is read from.
- **L2.12 A request through a site page takes its turn** like any other before the page sends
  it. A `tell` doesn't: it's outside the pace, and capped at one for each picture fetched.

## Errors

Every failure reaches the app as one of these codes. The library reads the code from the answer:
first by the manifest's `signs`, then by its own reading of the status. A source may throw one
itself, where only it can tell.

| Code | When | What follows |
|---|---|---|
| `unavailable` | The network failed, the site timed out or answered 5xx after the retries, or it refused with no known meaning | The job waits and can be tried again |
| `throttled` | The site said to slow down (429, or 503 naming a time, or a sign) | L2.6 |
| `not-found` | The thing isn't there (404, 410, or a sign) | It's marked gone. Nothing is retried |
| `sign-in` | It needs an account and no one is signed in (401, or a sign) | The person is offered the sign-in |
| `check` | The site wants a person to pass a browser check | The host shows the page and resumes what waited (H3) |
| `banned` | The site refuses this visitor | L2.7 |
| `quota` | An allowance the site counts is used up | L2.7, and the person is told it comes back |
| `changed` | The answer doesn't look as the source expects | The source is reported as needing a fix |

- **L7.1** Every failure carries exactly one code. An error a source throws with no code is
  `changed`.
- **L7.2** The library's own reading, after the signs: 429 and a 503 that names a time are
  `throttled`; 404 and 410 `not-found`; 401 `sign-in`; any other answer outside 2xx
  `unavailable`.
- **L7.3** An error's words for the person are the app's, by code. A source's own message is
  kept for the log and never shown as it is.
