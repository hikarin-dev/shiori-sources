# The tester

How each point is proved: recordings, cases, the checks no package can change, the three modes,
the report and the release job.

The agent that writes a source also records the site's answers and writes what its cases expect.
So a source's own cases prove little by themselves. Most of the proof is in checks the tester
owns and runs on every source alike.

## Recordings

A recording is a fact about a site: a request, and what the site answered.

```ts
interface Recording {
  request: {
    method: 'GET' | 'POST';
    url: Address;
    body?: Json | string;
    headers: Record<string, string>;   // what it went out with (below)
  };
  answer: {
    status: number;
    url: Address;                      // the final address
    headers: Record<string, string>;   // the ones a source may read
    body?: string;                     // text: the name of the file beside it
    picture?: {                        // a picture: kept on this computer alone (below)
      type: string;
      size: number;                    // its length in bytes
      sha256: string;                  // its name in the store
      width?: number;
      height?: number;
    };
  };
  at: string;                          // when it was recorded
  signedIn?: true;                     // asked for a case that runs signed in
}
```

- **Each is two files:** `<name>.recording.json`, and beside it the answer's body as it came
  (`answer.body` names it). A name is the request's method, host and path, and a few characters
  of the hash of the whole request. A picture is the one body not kept beside it (below).
- **They're kept by request, apart from the code that asked:** `recordings/<id>/`, one per
  request. Every build of a source reads the same store, and a rebuild asks the site only for
  what was never recorded.
- **Text is real, and nothing personal stays.** Cookies, tokens, keys and what is the account's
  are scrubbed as a recording is written: the key wherever it went, an answer's text included,
  and:
  - **Whose account it is.** A `record` run with a signed-in case first runs the package's
    signed-in `account` case, asked afresh (a request or two each such run), and learns from it
    what is the owner's: the name, login, slug, email and id its JSON answers give (at their top,
    or in the one object they wrap them in, never in a list), and the name the source answered.
    Each stands in wherever the run meets it standing on its own (as written, as JSON writes it,
    as an address carries it): a text as `<account>` (the first, its name where it gives one),
    then `<account-2>`, …; a number of 3 digits or more as `100000001`, `100000002`, …. In a
    page's markup (an answer typed HTML or XML) it's also found as markup escapes it, and its
    stand-in is written as markup escapes it (`&lt;account&gt;`), so the page reads as the text
    `<account>` and not as a tag. The session's values below are written the same way.
  - **The session's own values.** The value of each cookie the source's sign-in kept (those its
    session is known by, below) stands in wherever a run meets it on its own, in every mode: in
    what is recorded, in what the source answered and in what a run reports. A number of 3 digits
    or more stands in as an account's id does; any other value as `<session>`, then
    `<session-2>`, ….
  - **Credentials in addresses.** In what a signed-in request was answered with (its body, its
    headers, its address), the value of a parameter that signs a link or carries a token
    (`sig`, `signature`, `token`, `access_token`, `auth`, `hmac`, `session`, `sid`) stands in as
    the parameter's name and a few characters of its hash (`sig=sig-1a2b3c4d`).
  - **Credentials in a page's script.** In what a signed-in request was answered with, the value
    a script gives a name that carries a key or a token (`var apikey = "…"`, `"csrf_token": "…"`,
    `token: '…'`; the names are `api_key`, `apikey`, `access_token`, `auth_token`, `csrf`,
    `csrf_token`, `xsrf`, `xsrf_token`, `secret`, `session_id`, `sid`, `token` and their like), 8
    characters or more, stands in the same way (`apikey-1a2b3c4d`). A `token` of hexadecimal digits
    alone stands in as as many digits of its hash: it may be an item's own, whose form a source checks.
    A page asked signed out keeps its own: the key a site gives every visitor is nobody's.
  - **A pass in a redirect's path.** Where a signed-in request is redirected, a segment of the
    path its `location` leads to that is 24 characters or more of letters, digits and
    `-_.~=%+`, with a letter and a digit (a download's signed pass), stands in as `pass-1a2b3c4d` wherever
    the run meets it from then on: in that header, in the request that follows it, in what that
    was answered with and in what the case answers.
  - The stand-ins are what the source is handed and what its answers hold, and each goes out to
    the site as what it stands for, as a token does. So a request the source builds from them is
    recorded as it asked it (`/users/100000001/…`), and replay asks the same.
- **A request's headers are those it went out with:** what the source set, the `referer` and
  `origin` its host's rule declares, and what the host attached by itself, each as a placeholder:
  `user-agent: <client>` where the rule says `as: 'client'`, `cookie: <session>` where it carries
  the session, and `<key>` wherever the key went (`authorization: Key <key>`, `?api_key=<key>`).
  S4.3 holds the source's and the declared ones to the manifest. A request that carried the key
  in a header is another request than the same one without it. So is one that went signed in by
  the session (a sign-in in a window or by pasting cookies: asked for a case that runs signed in,
  carrying the session): the site answers it as the person's, so it's recorded apart from the
  same request signed out, and each case is answered from its own (a sign-in by a key changes
  only the requests the key goes with).
- **Pictures are stand-ins:** made-up pictures of the same type and size, so no page of a work
  is kept here. A scrambled page's stand-in is scrambled the same way.
- **No recorded picture goes to GitHub** (the owner's rule, 2026-12-12). This repository is
  public, so a picture is kept outside every checkout, on this computer alone:
  `shiori-sources/recorded-pictures/<id>/<sha256>.<ext>` in the user's local data folder
  (`%LOCALAPPDATA%` on Windows, `~/.local/share` elsewhere). Every checkout on the computer
  shares it.
  - The recording names the picture by its type, its length, its hash and its size
    (`answer.picture`), so replay finds it and the tester can say what it was.
  - Where the store hasn't it (another computer), replay makes a stand-in again from its type
    and size, as long as that is the file recorded. A stand-in holds nothing of the picture.
  - A picture that can't be made again leaves out the cases that ask for it. Their points are
    `untested` ("the recorded picture isn't on this computer"), `check` names them, and `record`
    asks for it again (counted).
  - Git refuses picture files under `recordings/`, and a test fails if git tracks one, by its
    bytes, whatever its name.
- **An exchange with a site page** is recorded the same way: the route, what was sent and what
  came back.
  - The same asked again in one call (a page asked until it's ready) is a recording of its own
    each time, numbered from the second (`nth`). Replay answers the nth ask with the nth answer
    recorded, so a source may poll a page. A request asked again is answered by its one recording.
- **A recording is what a host's sender sent and got.** So each step of a redirect is a
  recording of its own.
- **Every recording is one a case asks** (a case's `asks` names it). `check` lists any no case
  asks, as `unused`: a case recorded again, renamed or removed leaves its old ones behind.
  `prune` removes them and their bodies; a recorded picture stays in the local store, which every
  checkout on the computer shares. An unused recording holds up no release, and is pruned before
  a commit.
- **A recording keeps the site's answer whole,** bar what is scrubbed above. It isn't trimmed
  to what the cases read: a source reads pages, scripts and text by its own code, which no tool
  can follow field by field, and an answer cut to what today's code reads would have to be asked
  of the site again (counted) the day the source reads one field more.
- **So what an answer says of other people is read before a commit.** `check` lists each
  recording that says something of people other than the owner, as `people`: a field of JSON (an
  answer, or JSON in a page) whose name says it names or identifies someone (who bought, a buyer,
  a commenter, comments, a user, a user's id or name, an uploader, an account, a member, an owner,
  a login, an email, an address, followers, readers) and holds something, each email address, and each internet
  address (a check's page may hold that of whoever asked: yours).
  The author reads each, clears by hand what no case reads (a list emptied, a text made empty),
  and marks the rest reviewed (`reviewed`), as the recording is then: it's listed again only once
  it changes. A listed recording holds up no release.

## Cases

A case is one call with what it needs and what it must give: `cases/<name>.json`.

```ts
interface Case {
  call: string;                // 'list', 'item', 'pages', …
  args: Json[];
  asks: string[];              // the recordings it must ask for, in order
  gives?: string;              // the file holding the whole answer it must give…
  throws?: string;             // …or the code it must fail with
  proves?: string[];           // the points it's offered as proof of
  settings?: Record<string, Json>;   // what the person chose, for this case: a setting it doesn't name has its default
  signedIn?: true;             // it needs the person signed in
  needs?: Need[];              // what it needs of its host beyond requests: 'check'
}
```

- A case asks for exactly the recordings it lists. One more request fails it, and so does one
  fewer.
- **A `link` or `shortId` case asks the library's,** which reads a ref by its rule in `refs`. Its
  ref is an item's unless the case says `"chapter"` after the ref and what it kept: `link`'s
  arguments are `[ref, kept, "chapter"]` (`kept` `null` for none), `shortId`'s `[ref, "chapter"]`.
- The answer is compared whole. The author reads it once and accepts it. After that any change
  is a failure until it's accepted again.
  - Recording a case writes its `asks`, in the order the source asked whatever order the answers
    came in, and the answer it gave, `cases/<name>.answer.json`, which `gives` then names. Committing that file is the acceptance.
  - A case that asked the site for nothing new is answered as on the day of its recordings ("15 minutes ago", a lock that has
    ended since), as every replay is.
  - Where the site turns the source away (a check, a throttle, a ban, a quota, no answer), or a case that runs
    signed in is asked to sign in, nothing is written: the case stays as it was, the tool says why, and that answer isn't kept: the next record asks the site again.
  - A call that fails writes the code it failed with as `throws`, but never the source's own
    fault: a `changed` with no site's answer behind it (its code threw, or its answer didn't fit
    the model) leaves the case as it was, and the recorder says so. Where a site's answer truly
    is what the source can't read, its author writes `throws` by hand.
  - A picture in an answer is compared by its type, its size and the hash of its bytes.
- **A case that needs the person signed in says `signedIn`.** Where the site shows nothing without a
  sign-in (`auth.unlocks` has `all`) every case that asks it does, but the one that proves S7.4: `check`
  fails another. It's recorded and asked live only
  once the owner has signed in: for a key, the runner hands the key to such a case and to no
  other; for a sign-in in a window, the runner's session holds what the window set. With no key
  kept, or no session, `record` and `live` leave it out ("NOT ASKED": the owner hasn't signed in
  yet), and until it's recorded each point it `proves` is `untested`, waiting for the owner;
  `check` says so and prints the command. In replay it's handed `<key>`, as its recordings have
  it.
  - **A window's session is known by its cookies' names, never their values.** When the sign-in
    window closes, the runner names the cookies that carry it in its data folder, as Shiori
    Desktop does ([requests.md](requests.md), Accounts): those the window set or changed on the
    domains `auth.cookies` names, of them the ones `auth.holds` names (changed or not, where the
    window ended past its sign-in page), or else those that outlast the window by more than a
    day; where none did, what was noted stands. The source has a
    session while each is still in the runner's profile and unexpired. Where it reads as ended
    while the site still shows the owner signed in, the owner signs out of the site in the
    window and in again. Like pasted cookies, they go only with the cases that run signed in: for a case that doesn't
    they're taken off the session (with whatever the site set under their names), and they're
    put back as they were for a case that does and when the run ends. While they're off they're
    held encrypted in the runner's profile, so a run killed outright leaves them to be put back
    as the next run starts.
  - **Pasted cookies are kept as a key is,** encrypted in the runner's profile, and set on its
    session while a case that runs signed in runs: a case that doesn't runs without them (and
    without whatever the site set under their names), as it runs without the key. The source has
    a session while they're kept.
  - **The runner's profile is the user's, not a checkout's** ([host.md](host.md), Where
    development runs): the key and the session are kept once for every worktree.
- **A case that needs what a host's runner can't give says `needs`:** `["check"]` where it asks
  a site page behind a check (one that says `check`) that the host's pages don't
  pass. The source's manifest must need it too; a case that names a need its manifest doesn't
  have holds the release up. That runner leaves such a case out of `record` and `live` ("NOT
  ASKED", saying which host it waits for) and runs the rest; it's recorded and asked live in the
  runner of a host whose pages pass the check. Until it's recorded each point it `proves` is
  `untested`, waiting for that host, and `check` names the host it waits for and why; once it's
  recorded it's replayed as any case, and still owes a verdict against the site from that host's
  runner. A source that needs `check` is listed as unavailable by every host that can't give it,
  and never run there in part (H6): `check` says so of each such host.
- A family's cases run for each of its sites, with that site's values put in, each as the site
  recorded it ([package.md](package.md), Families).
- **A report (`h.tell`) is never sent by the tester,** in any mode. The picture it would report
  is a stand-in, so what it says would be false. It's shown with the case's run, counts as no
  request, and isn't in `asks`. A site first sees a source's reports from a host.

## The checks the tester owns

These run on every source, over every case, and no package can switch one off. Each is the proof
of the points beside it.

| The check | Points |
|---|---|
| The manifest fits the schema, and its patterns are well made | S1.1, S1.6, S1.7, S1.9, S1.11, S4.7, S7.1, S7.5, S8.1, S8.3 |
| It has an icon, which answered as the app asks for it in the last `live`, or is drawn in the manifest | S1.17 |
| Its filters ask as every source's do: each id of the table of filters ([package.md](package.md), Filters) is of its kind there, boxes to tick are one filter's options, never a `toggle` each, and a tag's leave-out, the other end of a range and the way tags join are no filters of their own | S3.4 |
| Its filters' window is laid out (`layout`): the rows in the library's order, tags and a long list on a row of their own, a list of over 20 names a box to search | S3.4 |
| What an `na`'s evidence names in this repository is there | S1.9 |
| Every word the manifest declares is in the spec's list, by its spelling and name | S1.16 |
| The package's files and their lint | S1.2, S1.3, S1.5, S4.1, S4.2, S4.5, S5.1, S5.2, S7.3 |
| Each case runs in a fresh frame, and again in a used one, with the same answer | S1.4 |
| The fields the cases' answers fill are exactly `gives` | S1.8 |
| Every request went to a declared host | S1.10 |
| An item asked by its lasting ref answers that ref, at no more requests than by another | S1.12, S3.7 |
| Every ref in every answer meets the ref rule and has a short id that meets its own | S1.13, S1.14 |
| `reads(link(ref))` is `ref`, for every ref in every answer | S1.15 |
| Every answer fits the model, with no empty value, no markup and no word outside its list | S2.1–S2.4 |
| Chapter refs are unique, and volumes come after chapters | S2.5, S2.7 |
| A series' chapters, and its volumes, run from the first to the last in each language | S2.5 |
| Where the person chooses `languages`: none by default, every series says the ones it has, each language a chapter says is an option, and a series with no chapter in those chosen lists those it has | S2.5 |
| `options.json` (`fields`) says why each detail of the model the source doesn't give is left out, and none it does give | S2.13 |
| No two titles have the same description, or the same titles related to them: what a site writes on every page says nothing of one | S2.13 |
| With no languages chosen, a whole roster has a chapter in every language its series says it has, bar a title `options.json` (`languages`) names | S2.5 |
| `extra` is within its size, `derive(extra)` of each item answers that item with no request, and no case expects derive to fail | S2.10, S2.11, S3.12 |
| `options.json` says how the site gives a title's other versions. By `item`: a case answers one, and each says its language. By `chapters`: a chapter says its language. None: no item answers one | S2.12 |
| A list's parts move on: no item twice, and the last `next` is `null`. `options.json` (`listings`) names every list the site shows, each a list or an order of the source or left out for one of the reasons there are ([package.md](package.md)). Each list the search has no order for, and each its front page shows ("Front page: …"), has a page case that shows it (`list`), and `live` found most of its first ten titles on the site's page, in that order | S3.1 |
| A window of time (today, this week) is a list or an order, never a filter | S3.4 |
| What a search or a list answers is what it was asked for: four titles in five of those whose card says the detail fit each filter, tag, person and language of the case. Every filter is chosen by a case that finds something, a range of numbers by one with its ends at most 20 apart as well, what a title is one of (its type, its language, its status…) by one that chooses two and finds a title of each that isn't the other, never by an option the filter hasn't, one title at least saying the detail (on its card, or opened by an `item` case), a search that takes several languages has the filter `language`, and one case asks at once for the genre, the type, the language, the status and the year, as many of them as the source has, and finds something | S3.4, S3.5 |
| `options.json` and the manifest name the same orders and filters, each left out has its reason, and each list is an order of the search or says why not; `words` says what the search box understands, each a filter, a part of the search, typed (never a number or a day), or left out for a reason. `choices` counts what the site has of each filter, or group of tags, that is a list of its words, and the options and those left out by name make up the count, and no recorded title has a genre, theme, format, warning or demographic that is neither. `exclude` is typed only where the site has over 200 tags (`tags`), and what a title is one of takes one choice alone only where `single` says what showed that the site can't be asked for several | S3.4 |
| `options.json` says what the site's API offers: every request by the call that makes it or why it's left out, its documentation or the site's own scripts they were read in (`client`), and whether it answers several items at once, gives a whole work as one file, and what a key adds. A request for several items isn't left unused by `details: each`, nor a file by a source with no `archive` | S3.16 |
| Thumbnails go on to the last page the item says, shown by a long work | S3.10 |
| The tags, people, counts, category and language an item says are on a card too, and `details` says `apart` or `each` by what they cost; `apart` is shown with as many cards as the longest part has. A card that says tags says every one its item has | S3.6 |
| A ref a list gave opens as an item, wherever a case has both | S3.2 |
| A series' roster took no request a chapter | S3.8 |
| A work's page count is the number of entries `pages` gave | S3.9 |
| Every request was recorded, and every recording a case names was asked for | S3.13, S5.3 |
| A call that fails throws a code, and no case expects the site to turn the source away (`check`, `throttled`, `banned`, `quota`, `unavailable`), or a case that runs signed in to be asked for a sign-in | S3.14 |
| What the owner saw of the site by hand (`seen.json`) is what the manifest says: the kind its sign-in has to be, a page behind a check that no window of Shiori Desktop's passes | S4.7, S7.1 |
| Each record people's galleries keep (`kept/<id>/`) is asked of `derive` by a case, as it stands | S9.6 |
| Each way the site's reader shows pages is named in `options.json` (`reader`) with the case that shows it | S11.1 |
| The source reached for nothing outside its handles | S4.1 |
| Each request carried what the manifest declares for its host, and nothing a source may not set | S4.3 |
| No call waited, and none asked again by itself more than once | S4.4 |
| A picture a call answers is the recording's, byte for byte, unless it was arranged, and none is JXL | S6.1, S6.3 |
| An unscrambled picture is its stand-in's original, pixel for pixel | S6.2 |
| `options.json` names each quality the site gives its pictures in: each is an option of the setting `quality`, or left out for a reason. A `pages` case that chooses each but the default answers other pictures than the default's | S6.4 |
| The requests' times, on the tester's clock, keep to the pace and the buckets | S8.2 |
| Two packages whose hosts overlap name the same `shares` | S8.4 |
| Its id is the key today's galleries carry, its chapter refs are of the form today's are kept under, and the key it makes for a stored page is that page's (`today.json`) | S9.1, S9.2, S9.4 |
| A match `moved` answers finds a chapter in its series' chapter list, as the cases recorded it, and `moved` answers `null` only for a ref an answer gives | S9.3 |
| A family's cases are recorded for the site as the family asks them, with the site's values, and pass; a site has no `source.ts`, and the calls its `site.ts` replaces are counted, never all of them | S10.1, S10.2 |

The rest are proved by a case (`where` points: the case shows the thing working), by `live`, or
by the owner's look ([points.json](points.json) says which).

## Verdicts

Each point of a source is one of:

| Verdict | Meaning |
|---|---|
| `pass` | Proved |
| `fail` | Disproved |
| `untested` | Nothing proves it yet. It counts as lacking |
| `n/a` | The site hasn't the thing. It needs a reason and its evidence in the manifest's `na`. One the package itself shows the site has (a search it declares, a call it answers, a page it reads) is a `fail` |

- **The list of points is the spec's, never the manifest's.** A thing a source leaves out isn't
  skipped: its points show as `untested` until they pass or are marked `n/a` with a reason.
- **A source is done** when no point it owes is `fail` or `untested`, nothing waits for the
  owner, and no case waits for a host (Cases, `needs`).
- **Only two things wait for the owner:** a `required` point marked `n/a`, and anything the
  manifest declares that no case proves. What the lint lists as carried from a site's client
  (S5.2) is reported and waits for no one. The release job stops on each until the owner has recorded their acceptance in
  `accepted.json`, the one file only they edit.
  - A declaration with no case is named there by what it is: `list:popular`, `search`,
    `filter:status`, a part of a filter's value (`filter:pages.to`, `filter:tags.genre`, `filter:tags.not.genre`, `filter:tags.match.any`), `sort:popular` (every order but the site's own first one), `person:art`
    (a role `search.people` names), `language` (`search.languages`),
    `unlocks:bought` (what a sign-in opens, with no case signed in). `check` lists each one until a case asks it or the owner accepts it.
  - A `where` point the site lacks is `n/a` with its evidence, listed, and the release goes on. One the site may have with no
    example found is named in `options.json` (`unfound`), and reads `n/a` saying that.
  - A release lists every `n/a` that's new since the last, so the owner can send any back.

## The three modes

- **`replay`** is offline, over the recordings. It runs on every change.
  - It runs where sources run: a walled frame in a headless browser, against the library's host
    half itself. One browser a run, a fresh frame a case.
  - The gate runs on a clock the tester owns, so pace, turns and back-off are checked without
    waiting.
  - So what passes replay is what runs: the same parser, the same handles, the same scheduler.
- **`live`** asks the real site once, by hand, in a host's runner started for development
  ([host.md](host.md)). It checks every point that can be checked live, that the recordings still
  look like what the site answers, and it lists every host its requests reached.
  - An answer is held to its recording's by shape: the fields it has. In a list, those that at least three of its entries in four
    had: what fewer have, today's part may have on none, and an item's own case holds the source to it. Which languages a text has
    is the item's own, and isn't part of the shape.
  - A list that differs from the site's page of it is asked once more, right before its page: what is read now moves by the minute.
  - A case can be asked again alone. Its verdict replaces the old one in the record, which stays
    a record of the same code.
  - **Every case that asks the site needs a verdict of its own** (S3.15), kept with when it was
    given. A case not asked in the run (added after it, or one that runs signed in left out
    while the owner wasn't signed in), or recorded again after its verdict (a recording or
    exchange it asks is newer), has none: S3.15 is `untested` and names it, and `check` lists it
    under "needs live" with the command that asks it alone. A case that asks nothing (`asks`
    empty, as `derive`'s) needs none. A failing verdict stands until the case is asked again.
- **`bench`** is a short timing run at the declared pace, by hand: one list's part, one item,
  one chapter or about 30 pages. It never pushes a site, and it never fails a source. Its numbers
  stay in this repository (`bench.json`, beside the package) and are never packed.

### The budget of live requests

Writing a source is a loop of asking the site. So the recorder counts: **500 live requests for a
build of a source**, and it stops when they're spent. Everything already recorded is free.

- A look at the site while researching goes through the recorder too, and counts.
- The number is this repository's, and only the owner changes it. It is room for the research and several whole `live` runs
  (one asks some 30 to 100), and a stop against a build that runs away, not a number to use up.
- **The owner can grant one build more.** The grant is written beside the build's recordings
  (`granted.json`: how many more than the 500, the day, what for), on the owner's word and no one else's, and
  the tools add it to the number for that build alone.
- Requests go out at the source's declared pace, never faster.
- A site's page loads all its own pictures and scripts, dozens at once: a page that earns a pass is best a light one.
- **Every request on the sources' session counts:** a source's own, a site page's load, and what
  that page loads in turn. A page opened to be read (`look`, `read`) counts as one, as a person's visit to it would.
  Where a check stands before it, the request that meets the check and the page that passes it count too. What the owner's own windows load (`sign-in`, `pass`) doesn't: it's
  their own hand.
- A build whose budget is spent is refused before the runner is started.
- **The count is kept beside the build's recordings** (`spent.json`) and committed with them, as
  a grant is. So a build taken up in another checkout or on another branch counts on from where
  it stood, and the history shows what each step spent. Only the tools write it.
- **An exchange with a site page is a recording too,** kept as a file of its own beside the
  requests' (what was sent, what came back). A token a page earned is written as a placeholder,
  never as itself, and the route that earns one is always asked afresh.
- `live` writes no recording.

## The report

`report.json` is the tester's verdict on one version of one source.

```ts
interface Report {
  spec: string;                        // "1.0"
  id: string;
  version: string;
  made: string;                        // when
  mode: 'replay';
  points: Record<string, {
    is: 'pass' | 'fail' | 'untested' | 'n/a';
    why?: string;                      // a failure's reason, or an n/a's
    evidence?: string;                 // an n/a's
  }>;
  gives: string[];                     // the model's fields it fills
  replaces?: string[];                 // a family's site: the calls its `site.ts` replaces
  live?: {
    at: string;                        // when the site was last asked
    current: boolean;                  // whether that run was against this version's code
  };
}
```

- **The published report is the release job's own.** The job runs the lint and replay itself and
  writes the report into the package. A report an author made is for the author, and nothing
  trusts it.
- **The live record is the author's:** `live.json`, committed with the package, since a live run
  is made by hand. It carries its date, the hash of the files it ran against, its verdicts (each
  case's, and when each was given) and the hosts its requests reached. The job copies its date into the report and says whether the code
  has changed since.
- The site's own pages are read from snapshots, with cases of their own ([capture.md](capture.md)).
- The app is to show the report in the source's own settings (it doesn't yet), by point, in plain words, with "checked
  against the site on …". Replay proves the parser, not the site, so nothing there reads as
  "works today".

## The release job

The one way a package is made.

1. It reads the manifest against the schema, type-checks the files and lints them.
2. It replays every case and runs every check above.
3. It stops where a point owed is `fail` or `untested`, where something waits for the owner, or
   where there's no live record.
4. It packs `source.ts` with the helpers it uses (and its family's code) into `source.js`, `capture.ts`
   the same way into `capture.js`, and computes
   `version`, `calls`, `needs` and `sourceHash` ([package.md](package.md)).
5. It writes the package under `packages/<id>/<version>/` and the index beside them
   ([host.md](host.md)), all into one folder.
6. It lists what's new for the owner: each new `n/a`, and each host pattern a source didn't
   reach before.

- A host loads packages from that folder, or from the address it's later published at, and from
  nowhere else, bar a development start that says so.
- It packs onto what was last published, which `dist/` holds, so a version is counted on from
  that and never from a trial ([PLAYBOOK.md](../PLAYBOOK.md), Publishing).
- When the helpers change, every package is packed again, so no two sources read a date or a
  language differently.
