# Adding, extending or repairing a source

One fixed sequence. Follow it in order and invent no machinery: everything a source needs is the
spec ([spec/](spec/README.md)), the helpers ([lib/](lib/index.ts)) and the one command below.

```
npm run sources -- <command>
```

| Command | What it does |
|---|---|
| `new <id> --kind <works\|series\|both> [--family <name>]` | Writes a new package to start from |
| `record <id> [case…]` | Runs cases against the site, in Shiori Desktop's runner, or in a browser's (Edge or Chrome, on a profile of its own) where the manifest needs what Shiori Desktop can't give. What's recorded already is free. The rest is asked once, recorded and counted. With no case named it runs them all, some minutes for a big source: name those you changed |
| `replay <id>` | Runs every case from the recordings, offline, and says what fails |
| `accept <id> <case…>` | Writes what the cases named answer from their recordings as they stand, asking the site nothing: after a change in how an answer is read. Read the answer files again |
| `check <id>` | The lint, the type check, replay, and every check the tester owns: one verdict per point. Lists the recordings no case asks |
| `prune <id>` | Removes the recordings and exchanges no case asks |
| `reviewed <id>` | Marks the recordings `check` lists as saying something of people reviewed, as they are now |
| `live <id> [case…]` | Asks the real site for every case afresh, in the same runner, and writes `live.json`. With cases named, asks those alone (`icon`: the manifest's icon), and says only those |
| `look <id> [name [address]]` | Opens the site's own pages that `capture.ts`'s cases name (or a new one, at `address`), each counted as a request, and writes the cut-down snapshot and what `capture.ts` says of it ([spec/capture.md](spec/capture.md)) |
| `read <id> <address> [press…]` | Opens one page of the site whole, for research, counted as a request, presses the controls with those words on them in turn, and writes its markup, its words, the requests its scripts made and a picture of it to `.work/<id>/` (never committed). The page is opened signed out, as a visitor sees it, but for a site that shows nothing without a sign-in. It needs the manifest's `home` and `hosts` alone, and for a site behind a check (`seen.json`) its `signs` and `pages` too |
| `ask <id> <address>` | Asks one address of the site as the source's own request, for research (an API's list of its tags, a page before its scripts run), recorded and counted as one. `prune` removes it where no case asks the same |
| `spent <id>` | How many of the build's live requests are used |
| `sign-in <id>` | The owner's alone: opens the source's sign-in window (for a sign-in by pasting, the window the site's cookies are pasted in; for a key, the window it's entered in) and ends when it is closed. Never run it |
| `sign-out <id>` | Removes the key the owner entered, or the cookies they pasted |
| `pass <id> [address]` | The owner's alone: opens a page of the site for them to pass what it shows a person first (an age page, a warning, a check), and ends when it is closed. Never run it |
| `release` | The release job. It runs on the owner's word, not as a step here |

`record` and `live` run the package in Shiori Desktop's own runner, with nothing on the screen:
its sender, its site pages and its session, which keeps the owner's sign-in between runs. They
load the app's built `dist/`: if they say it's missing, stop and report it. The runner's data
folder (its session, the owner's keys) is the user's, shared by every checkout
(`shiori-sources/runner/` in the user's local data folder): a sign-in or a key entered from one
worktree serves them all. One run holds it at a time; a run refused because another holds it
waits for that one to end, it doesn't remove the hold.

## Rules that hold at every step

- **One agent, no helpers.** One source is one agent's work, start to end. Several sources are the
  same steps, one source after another.
- **The site is asked only through `record`, `live`, `look`, `read` and `ask`.** No script of your own, no `curl`, no
  browser, no web tool pointed at the site. Those five keep the source's declared pace and count
  every request that reaches the site, a site page's own included, against **500 live requests
  for a build**. Check `spent` before recording, and plan each case so it costs few. When the
  budget is spent, stop and say so: only the owner grants a build more (`granted.json` beside
  its recordings, added to the 500), and never an agent. A page opened with `look` or `read` is one, whatever it loads.
  - `read` opens a page as a person sees it; `ask` asks one address as the source would, and records the answer (an API's list of tags, a
    page before its scripts run). Both are for an address the site's documentation, a page of it or a reference names, never a guess.
  - References (step 2) are other people's code and published developer documentation, read with
    the ordinary tools. They aren't the site's pages or its API.
- **Never try the site to find something out.** A parameter you aren't sure of is read from the
  documentation or a reference. An example you need (a locked chapter, a whole-volume release) is
  a ref a list you already recorded gave, or one a reference's documentation or tests name. One
  you can't find that way is reported, never hunted for.
- **Never raise a pace to see what a site bears.** A limit comes from what the site publishes,
  from what a reference keeps to, or it's the library's default.
- **What a site asks a person is the owner's to answer:** an age page, a warning, a check. The source
  names it as a `check` sign with its `page`, never answers it, and you ask the owner to run
  `npm run sources -- pass <id>`.
  - **The first time a check is met, stop and look in `seen.json`.** What the owner saw there is how the source is built.
    Where it says nothing of the site, ask the owner whether the check clears in Shiori Desktop's window, before building
    on either. A case recorded against the check proves nothing, and the recorder writes none.
  - `record` says which check it met: the address and the title of its page. Tell the owner that one; more than one may
    stand before a page (one a browser passes by itself, an age page, one a person ticks), each with a sign of its own.
  - Recordings of the check itself, made before its sign was written, are pruned at once: such a page may hold the
    internet address of whoever asked, and it answers the case from then on in the site's place.
- **Signing in is the owner's.** You never handle a password, a cookie, a key or a token. Do
  every signed-out call first, then stop once and ask the owner to run `npm run sources --
  sign-in <id>`. Once they have, `record` and `live` run signed in.
  - A case that needs a sign-in says `"signedIn": true`. Until the owner has signed in it isn't
    asked, and `check` says it waits for them. Where the site shows nothing signed out, every case that asks it
    says so but the one that proves S7.4. For a key, only such a case is handed the key.
  - Which kind it is stands in `seen.json`, or is asked of the owner before the first signed-in case.
  - A sign-in is `window` unless the owner has seen the site's own sign-in page fail in Shiori
    Desktop's window (its check loops or refuses there). Only then is it `cookies`, naming the
    cookies to paste from published references, with what was seen in the package's notes
    ([spec/requests.md](spec/requests.md), Accounts). Name the site's sign-in page too
    (`auth.page`): Shiori Desktop then opens it in the Chrome or Edge installed there, on an empty
    profile of its own, and pasting is what's left where that fails.
  - A sign-in in a window names the cookies that carry it (`holds`) where a published reference
    or the owner names them: a site that gives every visitor its session cookie, or whose sign-in
    cookie lasts under a day, needs them, or its kept sign-in reads wrong.
- **A site behind a check Shiori Desktop's window doesn't pass** (it never clears there, the owner
  has seen it) is read through a host whose pages do. Declare the page that sits behind it with
  `"check": true`, and give each case that needs that page `"needs": ["check"]`. `record` and
  `live` run such a source in Edge or Chrome, on a profile of the tool's own. Before building on it, record one plain case
  (a list) there: a site may let Shiori Desktop's requests through and check a browser's. Once released, Shiori
  Desktop says it's only available in a browser extension, and never runs it in part: say so in the report. What only a person
  passes (an age page, a check by hand) waits for the owner's `pass`.
- **No recorded picture goes to GitHub.** `record` keeps a site's pictures outside git, on this
  computer alone ([spec/tester.md](spec/tester.md), Recordings), and git refuses them under
  `recordings/`. Never add one by hand. On another computer, a case whose picture isn't there is
  `untested` until it's recorded again.
- **A site is named only in its own package:** `packages/<id>/`, `families/<family>/` and
  `recordings/<id>/`. `lib/`, `tools/` and `spec/` name none.
- **If the spec can't say what the site needs, stop and report it.** Don't work around it in code.
  That's a fault of the spec to fix once, for every source.

## The steps

### 1. Family first

Does the site run software a family in `families/` already covers? Then the source is a manifest
naming its `family`, with its own `site` values, and its cases are the family's
([spec/package.md](spec/package.md), Families): `record <id>` records each for the site, into its
own `cases/`, and a case only it has goes there too. Skip to step 4, then 6.

### 2. Research from references, never from scratch

In this order, stopping when the facts are enough:

1. the site's extension in Keiyoushi's collection (`keiyoushi/extensions-source` on GitHub:
   `src/<language>/<site>/`, or the shared theme it's built on under `lib-multisrc/`): endpoints,
   selectors, headers, limits, quirks;
2. gallery-dl's extractor for the site (`mikf/gallery-dl`: `gallery_dl/extractor/`, with its
   examples in `test/results/`), and Kotatsu's parsers (`KotatsuApp/kotatsu-parsers`);
3. the site's own published API documentation.

A reference older than the site is no use: one whose addresses the site no longer answers (try one with `ask`) is set aside, and the one changed last
believed. An extension's headers may be set in the class every one of that collection is built on, not in its own file: a picture that answers 403 is
usually asked with the site as `Referer` there (`referer`, S4.3).

A reference that is gone from its address has often moved to another forge (Codeberg, GitLab, a fork): look there once by its name, and name in `NOTES.md` the one you read.

**The API is looked for every time, and its documentation read whole,** whatever 1 and 2 gave: they often use
an old or small part of it. Look for a link on the site (its footer, its help or settings pages, its forum or news),
and in the references for the usual places (`/api`, `/api/docs`, `openapi.yaml`, `openapi.json`, `swagger`, `/wp-json`, a
GraphQL address). Documentation behind what the site asks a person first is read through `record`.

**Where it publishes none, its own scripts are read instead** (`api.client`). They name every request the site's client can make, and
often one no page or reference shows (every genre, a chapter list in one request). **First what the pages ask, then what the scripts could:** `read` a page of each sort (the front page, a search, a title, a reader): its `.asked.txt`
has every request the page made, with the values it made it with (`language=all`, a list in one request where a script's defaults suggest eight). Its markup
and that list name the scripts, too. `ask` for each that is the site's own, and look in it for its addresses (`/api`, `fetch(`, `.get(`, `ajax`).
Then answer,
in `options.json`'s `api` (S3.16), with every request it has:

- **Can one request answer several items** (ids by commas, a repeated parameter, a batch address, an `include` on a
  list), and how many at most? Then `detailsOf` asks a part's cards together.
- **Is there a whole work as one file?** Then `archive` gives it.
- **What does a key or a sign-in add?** Say it to the owner where it's worth having.
- **What are its limits?** They're the basis of the pace.

**A title's other versions are looked for every time** (S2.12). Open the pages of a few titles that have been
translated, whole, and look for "other versions", "translations", "other languages", a row of flags, a chapter list with a
choice of language or group. The library lists them under the title, so what the site links and a source leaves out
is missed at once. `options.json`'s `versions` says which call tells them, or what was opened to know there are none.

**The qualities a page's picture comes in are looked for every time** (S6.4). Open the reader and its settings, a
work's download page or button, and what the API says of a page: "original", "full size", "optimized", "data saver",
"resampled", two addresses for one page. See whose each is (a visitor's, an account's), and which the site's own reader
shows a person who chose nothing: that is the default. Each is an option of the setting `quality`, and `options.json`'s
`quality` names them, or says what was opened to know there is one alone.

**What the site offers is written down whole, not only what was easy** (`options.json`, [spec/package.md](spec/package.md)). A
source that leaves out what its site offers passes every other check, so this is where care is owed. Open each with `read`:

- **The front page and every menu:** each list, ranking and shelf, each window of time ("top this week"), on any host of the site (`listings`).
  The front page's own are named "Front page: …", and each is held against that page by a case.
  Each entry is opened before it is left out: a name says nothing sure (one called "Official" was a list of series, by a request no page before it made).
  One is left out only for one of the reasons in [spec/package.md](spec/package.md) (`because`). A list its staff keep by hand is owed: the
  `.asked.txt` that `read` writes names the request the page made for it, and where its id comes from.
- **What the site keeps apart from the title** (its score, its follows, its views) is often a request of its own in the API, and
  often takes several titles at once: look through the whole of the documentation before `fields` says a detail isn't there.
- **A title's page, whole, from top to bottom,** for two titles unlike each other, and the API's answer for them: each thing
  said is a detail of the model or isn't, and what both say word for word is the site's own (S2.13). What the model has a place for is given; `fields` says why for each that isn't.
- **The search page and its help page:** each control, and each word the box understands (leaving a tag out, an uploader,
  a field by its name) (`orders`, `filters`, `words`). The help is often on a wiki: that is a reference, read freely.
- **How many choices there are** of each kind (genres, languages, categories): counted from the address that lists them all, asked with `ask` or opened with
  `read` (`choices`). The search page's control may show a few of them: look for the longer list in the scripts, and in the tags titles carry. A reference's list is often short: a site adds languages and genres, and no reference follows.
- **Every number and day the search box understands** is a filter: pages, favourites, the score, posted after and before.
- **The reader and its settings:** each way it shows pages (`reader`), each with a case of its own for `capture.ts`.
  A way that only the reader's own menu turns on has a case too, which presses it (`press`, spec/capture.md): `read <id> <address> <press…>` shows the words on each control.

A request named in one place and not in another is looked up, never guessed absent: "there is none" says what was read.

- **Take facts, not code:** addresses, parameters, limits, quirks. Copy nothing and translate
  nothing line by line. The references carry licences, and packages are published.
- **A source may carry the site's own logic** (a signer, a table, a key, the steps its pages take)
  wherever that's faster or lighter than a site page (S5.2). Write it as your own code, never
  run what the site sends, and say in `NOTES.md` where it came from and why it's the better way.
  This is about the site's logic. Another project's code is still facts only (above).
- **Where none of the three covers the site,** another public project or a published developer
  write-up about the site may stand in, on the same terms (facts, not code). Name each in
  `NOTES.md` and say in the hand-over that the named references were missing. A reference taken
  down may be read at its last commit in its repository's history, the commit named. One taken down over a legal notice that names
  this site is said to the owner before the source is published: whether to go on is theirs to decide.
- Write what you found in `NOTES.md` as you go, each reference with its address.

### 3. Scaffold

`npm run sources -- new <id> --kind …`. The id is the site's name in lower case, as people write
it. For a site people already have galleries from, it's the key those galleries carry, as
`today.json` lists it by the site's home. `check` fails any other.

### 4. Fill the manifest

[spec/package.md](spec/package.md) has every field. In particular:

- `icon`: the site's own, at a lasting address, or a small mark drawn as an SVG `data:` address where the site has none, or
  its own is behind a check or a redirect (`live <id> icon` asks for it as the app does).
- `hosts`: every host a request reaches, each with what it must be sent (`referer`, `origin`,
  `session`, `as`). Nothing a request doesn't need.
- `pace`, `buckets`, `shares`, with their basis and its evidence ([spec/traffic.md](spec/traffic.md)).
- `lists`, `search`, `filters`, `refs`, `defaults`, `words`, `auth`: everything the site offers of
  each, not only what's easiest. Search by tag, person and language, every filter and every order
  the site has are owed where one request serves them, and all of them together: an order that goes
  away once a word is typed is a fault, unless the site's own search is so.
- **`options.json`**: open the site's own search page and lists, and write down every order and filter
  they show ([spec/package.md](spec/package.md)). Its API often takes fewer: then the search reads the page.
  Look at the page as a person sees it, its filters opened: `read <id> <address> "Show filters"` presses the control with
  those words first, and keeps a picture beside the words. Press the gear or menu in the site's header too:
  some keep filters there. A button with no words on it is pressed by its element's id (`"#menu"`). Count the site's tags: 200 or fewer
  are options to tick in the one filter `tags`, a group for each kind the site has, `exclude` where one can be left out, and only more than that are typed (`exclude`). In the
  manifest each takes the id and the kind the table of filters has for it ([spec/package.md](spec/package.md), Filters), whatever the site's is, and the control its question asks for: a row of
  boxes under one name is one filter of the kind `many`, never a `toggle` for each; both ends of a measure are one `range`. Try each menu for what it does twice over (a second press that leaves out).
  Then lay the window out (`layout`, `columns`): the rows in the table's order, short ones two by two, a list the site is known by as wide as it is there.
- How several tags join is tried across the groups too, a genre with a theme: many sites join each group's own by "or" and the groups by "and", and that is no `any` of the filter `tags`.
  Its other parts are step 2's answers: `listings`, `words`, `reader`, `fields`, `versions`, `quality`, `api`.
- `details`: how Browse's cards come by their tags, people, category, language and page or chapter counts (S3.6):
  `inline` where the list's answer has them, else `detailsOf`: `apart` where a few requests serve a whole part's
  cards, `each` only where the site has no request for several items and every card costs one (`"spec": "1.1"`). The page a card is read from is often the one its
  item and thumbnails are read from too: `keptPage` asks it once.
- **A link to the last page is an order.** A results page with "Last" (or a cursor that starts at the end) read from there back is the order `oldest`,
  though the site has no menu for it. Try it once, with its next part (`fromEnd` of the lib reads it so). `check` fails a search with the newest first and no oldest.
- **Ask for both ends of every number** (`favorites:>=20 favorites:<=25`): a site whose help shows one end alone often takes both. A `number` stands only with what showed
  it can't (`single` in `options.json`).
- **Try each range at its limits**: two ends close together, the least, the most. "Nothing found", or a line about the range, is a refusal: ask for wider and leave out by
  the card's own number ([spec/package.md](spec/package.md), Filters).
- **Look for a search's limits** (how many words, how many characters) on its help page, and try one over once: what is refused is said in `NOTES.md`.
- **Ask a list that is no order of the search with the search's filters** (its rating, its type, its language), once each: a ranking often takes some. Each it takes
  names the list in `on`. One that leaves titles out until asked (an adult rating) is asked for all of them, as a search is.
- **Leaving tags out by name** (`exclude`) stands beside tags to tick wherever titles carry tags that are none of the options and the site can leave them out.
- A window of time over a popular list (today, this week, this year) is a list of its own, never a filter (S3.4).
- One search asks for a genre, a type, a language, a status and a year at once, as many as the source has, with what one recorded title has of each (S3.4): read
  that every title it answers has them all.
- **Ask for two at once** of what a title is one of (two types, two languages, two statuses): the site's own page may take one where its request takes several, and a site
  that takes both may answer the last alone. Read that a title of each comes back (S3.4). Two that a site can't be asked for are `single` in `options.json`, with what it answered.
- Each filter is asked for once beside the same search without it. One that gives the same titles is asked again where it should
  matter (two tags for "any of them", an older part for one that hides duplicates), and is left out in `options.json` if
  it never does; an option a recorded answer shows finds nothing is left out too (S3.4). Options aren't asked one by one to look for such.
- `settings`: what the person may choose. A site that keeps one series in many languages has
  `languages` (S2.5): none chosen by default, and the item says which it has. Every release is listed, in every language: the
  library shows them as versions, the person's own language first.
- `pages`, where a call reads through a page of the site ([spec/package.md](spec/package.md), Site pages).
- **The site's tags may say the kind of work** (doujin, western, light novel) where no row does: they fill `category`.
- **What an account alone opens** (originals, a whole file, more pages) is asked of the owner at the start: whether they have one. Where they have none, its points stay
  `untested`, and the report says which. It is never left out as if the site hadn't it.
- `gives`: the model's fields the source fills. The tester holds you to exactly these.

### 5. Write, record and replay, as one loop

For one call at a time ([spec/calls.md](spec/calls.md)):

1. Write the call in `source.ts`, with the helpers only. Answer in the model's shapes
   ([spec/model.md](spec/model.md)): leave out what the site doesn't say, never an empty value.
2. Write a case for it, `cases/<name>.json`, with its `call` and `args`, an empty `asks`, and the points it shows (`proves`:
   [spec/tester.md](spec/tester.md), Cases).
3. `record <id> <name>`. It writes the case's `asks` and the answer it gave.
4. **Read the answer file whole.** Is every field right, against what the site shows? Fix the
   call and record again (what's recorded is free) until it is. Leaving the file as it stands is
   accepting it.
5. `replay <id>`.

- A case may name `settings`, to run with something other than a setting's default.
- A `link` or `shortId` case of a chapter's ref says so: `"args": [ref, kept, "chapter"]` (`kept`
  `null` for none), or `[ref, "chapter"]` for `shortId`. Without it the ref is read as an item's.
- A report (`h.tell`) is never sent from here. The run shows what it would have said: read it.

The cases a source needs, at the least:

| Case | Proves |
|---|---|
| a list's first part, and its next | parts move on, no item twice |
| a list or a search short enough to end | the last part answers `next: null` (a cursor near a long list's end is enough) |
| a search, with a filter and an order where the site has them | search, filters, orders |
| an item, by each kind of ref it's reached by | the item, its lasting ref |
| a title with other versions the site links | each is told, with its language |
| with a `quality` setting: the `pages` case again, choosing each quality but the default | other pictures than the default's |
| a series' chapters | the whole roster in the list's own requests, the first chapter first (many sites list the last first) |
| a work's or a chapter's pages | one entry per page |
| one page's picture, and one cover's | pictures as served |
| each record of `kept/<id>/`, asked of `derive` as it stands | people's own galleries are read |
| a search that asks for the genre, the type, the language, the status and the year at once, as many as the source has | the site takes them all, and joins them by "and" |
| a search that leaves a tag out, and by whatever else the box understands and the source offers | `words` |
| a card's tags, people and counts, from the list itself or `detailsOf` | details on cards |
| with a `languages` setting: a series' chapters, choosing a language it lacks | it lists those it has |
| details at requests of their own (`apart`, `each`): `detailsOf` with two cards or more | which of the two words is right |
| details `apart`: `detailsOf` with every card of the longest part a list or a search gives | one request takes a whole part |
| a whole gallery as one file, page thumbnails, who is signed in: each the site has | `archive`, `thumbs`, `account` |
| page thumbnails of a long work: the first part and the next, or all in one | every page has one |
| something that isn't there | the call fails as `not-found` |
| each thing the manifest declares beyond these | that it works |

Then the site's own pages. **Every source whose site has web pages people read on has a
`capture.ts`** ([spec/capture.md](spec/capture.md)): it's what lets a browser's extension list a page's
galleries for download, keep what's read, and show kept or translated pages in the site's place.

0. Write each case first, `cases/pages/<name>.json`, with its `address` and what to `keep`: a reader's page for each way it
   shows pages, a list, and the site's page of each list the search has no order for (`list`: `live` holds the source's list against it).
1. Write `capture.ts`: the reader's pictures, the page each one is, and what a list page lists.
2. `look <id> <name> <address>` for a page of the reader, and for a list.
3. Read each case's `gives` whole, as an answer file, and fix `capture.ts` until it's right.

### 6. Check

`check <id>` gives one verdict per point of the spec.

- **fail:** fix it.
- **untested:** nothing proves it yet. Add the case that does.
- **n/a:** the site hasn't the thing. Never for work not done: `check` fails an `n/a` the package
  itself contradicts. Say so in the manifest's `na`, with the reason and the
  evidence (an address, or the reference that shows it).

Go round steps 5 and 6 until no point is `fail` or `untested`.

### 7. Live

Before it, stop for the owner's sign-in if a case needs one, and record those cases: the run then has every case in it. `live <id>`, once. It asks the site for every case afresh, so mind the budget. Commit the
`live.json` it writes. Where one case fails and is fixed in its case alone, `live <id> <case>`
asks it again by itself. Every case that asks the site needs a verdict of its own: one recorded
after the run, or left out of it (a signed-in case while the owner wasn't signed in), keeps the
source from being ready, and `check` names it under "needs live" with the command that asks it.

### 8. Hand over

- Prune last: it removes what `ask` and `read` brought too, which `NOTES.md` and `options.json` were written from.
- Before committing, `prune <id>` when `check` lists recordings no case asks (`unused`): a case
  recorded again or renamed leaves its old ones behind, and they'd be committed for nothing.
- Read each recording `check` lists under `people` (other readers, buyers, commenters, uploaders,
  emails): the answer is kept whole, so they're there as the site gave them. Clear by hand what no
  case reads (empty the list or the text, as it was given), say so in `NOTES.md`, then
  `reviewed <id>`. What a case does read stays, and is said in `NOTES.md`.
- Commit the package, its recordings and `NOTES.md` together, with a plain sentence saying what
  the source does. No attribution lines. The pictures stay out: they're on this computer only.
- `check` ends with what no answer can show (`by hand`): filters no title says it fits, refusals no case has met. Hold each such filter against the site's own page of the same
  search, and say in the report which refusals stand on a reference alone.
- Report: each point that is `n/a` and why, anything that waits for the owner (a required point
  marked `n/a`, a declaration no case proves, code the lint flagged for a look), the live
  requests used, and anything the spec couldn't say.

## Publishing

A finished change, to a source or to the SDK, is published without asking (the owner's standing
word), once `check` and the tests pass, and the owner is told what changed in each source. A look
that finds something in step 3 stops it: ask then. This repository is public: `main` holds the sources and their recordings, `repo` what Shiori installs.

1. Fill `dist/` with what `repo` holds now, so versions count on from what was last published.
   Never pack onto a trial.
2. `npm run sources -- release`, and read what it lists as new. Nothing new: `main` alone is pushed.
3. Look through every commit to be pushed for what mustn't be public: a picture, a cookie, a token,
   a key, a person's email or address, a path of this computer.
4. Commit `dist/` as the next commit of `repo`, its files byte for byte (its `.gitattributes` says
   `* -text`), and check each against the index's SHA-256 as committed.
5. Push `main` and `repo` together, then download what was published and check it again.

## Extending or repairing

The same steps from 5. For a repair, `record` the failing case again with what the site answers
now, let `check` say what broke, and fix the call. For an extension, add the manifest's
declaration, the call and its cases.
