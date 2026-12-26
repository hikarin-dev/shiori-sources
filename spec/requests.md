# Requests, site pages, pictures and accounts

Points **S4** (requests), **S5** (site pages), **S6** (pictures) and **S7** (accounts and
settings).

## Requests

Every request a source makes goes through **the gate**: the library's host half, which decides
when it's sent ([traffic.md](traffic.md)) and holds it to the rules below whatever the code asks
([host.md](host.md), L1).

### What a request may be

| | Allowed |
|---|---|
| Method | `GET`, or `POST` with no body, a JSON body or a form |
| Where | A declared host, over `https`. A redirect only to another declared host. Never a private or loopback address |
| Headers a source sets | `accept`, `x-requested-with`, `range`. The body's `content-type` follows from `json` or `form` |
| Headers the manifest declares | `referer` and `origin`, by host |
| Headers no one sets | `cookie` and `authorization`: the gate attaches the session and the key itself |
| Reading part of a file | `range`, by bytes: from one to another (`bytes=0-99`), or the last of them (`bytes=-100`). The answer says the whole file's length |
| How much may come back | Text, JSON or bytes: 16 MB. A picture: 64 MB. A file (`archive`): 300 MB. More fails as `changed` |
| What comes back | Text, JSON or bytes, the status, the final address, and these headers: `content-type`, `content-length`, `content-range`, `last-modified`, `retry-after`, plus any the host's rule names in `sees` |

### What a host's rule declares

```ts
interface HostRule {
  host: HostPattern;
  referer?: Address;                  // sent as `Referer` on every request to it
  origin?: string;                    // sent as `Origin`
  session?: boolean;                  // its requests carry the site's session. Left out: they carry none
  as?: 'browser' | 'client';          // whose name its requests carry. Left out: a browser's
  retry?: { on: number[]; wait: number; times: number };
  sees?: string[];                    // answer headers the source may also read
}
```

- **`referer` and `origin` are declared, never set on a request.** A browser forbids a page from
  setting either, so the extension can send them only by a rule per host. Declared that way, both
  hosts send the same. One value per host: a `referer` that changes with each request can't be
  said in 1.0.
- **`session`** says the site's cookies go with requests to this host. Which session that is
  depends on where the source runs: in Shiori Desktop the sources' own, signed in there; in the
  extension the person's own browser's. A host that must be sent none (a picture server, an API
  that refuses cookies) leaves it out.
- **`as`** says whose name a request carries. `browser` is a browser's. `client` is the app's own
  name and version, for an API whose rules ask a client to say who it is and never to pose as a
  browser.
- **`retry`** names statuses worth another try after a wait, in milliseconds, for a host known to
  fail a first try. It's data so that a source never waits by itself. (Failures of the network,
  timeouts and 5xx are retried by the library for every source.)

Points:

- **S4.1** Every request goes through `h.fetch`, `h.picture`, `h.page` or `h.tell`. There's no
  other way out, and the source doesn't look for one.
- **S4.2** A source sets only `accept`, `x-requested-with` and `range`, written out where the request is made, so the lint reads them:
  `h.fetch(url, { headers: { range: `bytes=${from}-${to}` } })`, never a helper's answer or a variable.
- **S4.3** What the manifest declares for a host is what its recorded requests carried, no more
  and no less. A `referer` or `origin` is declared only where a reference sends it or the site's
  published documentation asks for it, never found out by trying the site.
- **S4.4** A source never waits and never asks twice by itself, bar one more try after dropping
  something it had cached (a stale address, old rules).
- **S4.5** A source never evaluates text a site sent. It reads the values it needs out of a
  script as text.
- **S4.6** Rules a site ships as a script and changes at will (which server holds which file,
  a value it turns over by the hour or the day) are fetched when needed and kept a short while
  in `h.cache`. They're never written into the source: a copy would be wrong by the site's next
  change. What holds from one build of the site's client to the next (a signer, a table, a key)
  is S5.2's, and may be carried as it says.

### What an answer means

The library reads a code from every answer ([traffic.md](traffic.md), Errors). What it can't know
by itself, the manifest declares:

```ts
interface Sign {
  is: 'throttled' | 'banned' | 'quota' | 'sign-in' | 'check' | 'not-found' | 'unavailable';
  on?: HostPattern[];                 // left out: every declared host
  status?: number | number[];
  header?: string;                    // the answer has this header…
  value?: string;                     // …holding this text
  text?: string;                      // the answer's text holds this, whatever the case
  empty?: true;                       // the answer has no body
  redirect?: string;                  // it redirects to an address this pattern fits
  wait?: number | { header: string }; // for `throttled`: seconds to hold, or the header that says
  page?: Address | '{url}';           // for `check`: the site's page a person passes it on
}
```

Every condition a sign gives must hold. Signs are tried in order, before the library's own
reading. A sign's `text` is found whatever the case of either (`captcha` holds for "Captcha" and
"CAPTCHA"): a site styles the words it shows people as it likes and changes that without changing
what they mean, and a sign that missed a check for its case would pass the check's page on as an
answer. A sign with `redirect` is how a redirect can be a signal: the request is answered as the
sign says, and the redirect is never followed.

A site that asks a person to pass a check (a captcha, a challenge page) is answered with the
`check` code, by a sign. The person passes it in Shiori Desktop's window, on the sources' session,
on a page of the site: the page the sign names in `page`, where the site shows its check (its front
page, where nothing more is known). An age page, or any page that asks the person to say something
of themselves, is such a check: a source never answers it for them. A check a page of the site
passes by itself names no `page`: the source declares the page that earns the pass (Site pages,
below). Where the site shows its check in place of the page asked for (a
warning before one item), `page` is `{url}`: the address of the answer that met the sign, so the
person passes it on that page itself. The pass the site gives is a cookie of that session, so the
source's next requests carry it.

Signs are read on each answer as it comes: on each step of a redirect before it's followed (`empty` holds for a
redirect's own empty body, `redirect` for its whole address with its parameters), and on pages that hold what people wrote.
So a sign's `text` is a whole sentence of the refusal, with its `status` or `on` where they're known: a word a reader could type
in a comment would stop the source.

- **S4.7** What a throttle, a ban, a used-up quota and a browser check look like on this site is
  declared in `signs`, wherever a reference or the site's own answers show it. A `check` sign
  names its `page` (an address on a declared host, or `{url}`), unless a site page earns the
  pass.

## Site pages

Some sites can be asked only by their own page: the page signs each request, or it earns a token
from a check, or a check passes only in a real page. A source for such a site declares the page,
and stays a package like any other.

```ts
interface SitePage {
  name: string;
  url: Address;                       // the page to open, on a declared host
  run?: string;                       // the function of `page.ts` to run in it
  at?: 'start' | 'ready';             // before the page's own scripts, or once it has loaded
  routes?: string[];                  // what `h.page(name, route)` may ask of it
  earns?: 'session' | Token;
  hosts?: HostPattern[];              // more hosts the page itself may load from
  check?: true;                       // it works only once a check the site shows in it is passed
}

interface Token {
  from: string;                       // the route of `page.ts` that answers the token
  param?: string;                     // sent as this parameter…
  header?: string;                    // …or as this header
  on: (string | Scope)[];             // on the requests these name
  refused: number[];                  // the statuses that say the token is no longer good
}

interface Scope {                     // requests named as a bucket names them (traffic.md)
  match: string;                      // a host pattern, and a path's start
  method?: 'GET' | 'POST';
  path?: string;                      // a path's pattern, from its first /
}
```

A token's `on` names the requests it goes on, each as a bucket names the requests it holds: a
host pattern (`api.example.org`), one with a path's start (`api.example.org/books/data/`), or a
`Scope` that adds a method and a path's pattern. Where a site's API answers most of its paths
without the token, `on` names only the paths that want it, so the rest are never held for a page
to earn it.

There are three uses, and a page may have more than one:

- **A page that asks for the source** (`run`, `routes`). `h.page(name, route, value)` sends plain
  values to the function `run` names and gets plain values back. The function runs in the site's
  page, in the page's own world, and uses the site's own client to ask.
- **A page that earns a token** (`earns` as a `Token`). The library asks the page for the token
  before the first request `on` names, sends it on every such request and on no other, and when one is refused drops it, earns it once
  more and tries once more. A second refusal is the `check` error. The source never sees the
  token.
- **A page that earns a pass** (`earns: 'session'`). Where a request meets a `check` sign that
  names no page, the
  library opens the page on the same session, waits for it to load clear of the check, and tries
  the request once more. Still checked, it's the `check` error, and the person passes it on that
  page. This is for a check a real page passes by itself (one that has the browser work for a
  moment, and leads on), so it takes nothing of the host that a page doesn't. The page's `check`
  sign must hold for the page as it's shown as well as for the answer a request gets: a page is
  read by its title and the words it shows.

**Which it is, only a person can see.** On the first check met, `seen.json` says what the owner saw of this site by hand; where it
says nothing, the owner is asked whether the check clears in Shiori Desktop's window, before anything is built on it. A site
in `seen.json` is built as it says (S4.7, S7.1). A page that earns the pass is one that itself shows the check, answers without an error once it's
passed, stays at its address, and is the lightest there is: a search that finds nothing, a page of words. All it loads is asked of the site.

**A page behind a check** says `check: true`: the site shows a check in it (a challenge before its
own scripts give what it's asked for), and the page does its work only once that's passed, which
not every host's pages do. Its source then `needs` `check`: a host whose pages don't pass such checks lists it as unavailable, and never runs it in
part ([host.md](host.md), H6). Its cases that need the page say so (`needs`, [tester.md](tester.md),
Cases), and are recorded in the runner of a host whose pages do.

What holds for all three:

- **A request through a page is a request.** The source takes its turn at the gate before the
  page sends it, so it counts against the same budget.
- **A page loads only from the hosts the manifest declares,** and those its `hosts` adds, over
  https; everything else it asks for (a counter, an analytics script, a font, an advert) is
  refused before it leaves, in the app and in the tester alike. `hosts` is for what the page
  can't work without: a script or a style on another host, a check's frame. The source itself
  never asks those hosts (`h.fetch` keeps to the declared ones), and a page's top-level
  navigation keeps to the declared hosts alone. Fewer requests, nothing of the person's reading
  told to a third party, and the count is the site's own.
- **A check that needs a person** is the `check` error. The host shows the page to the person
  (this page, or the `check` sign's `page`) and resumes what waited once it passes
  ([host.md](host.md), H3).
- **`page.ts` is handed a channel when the host puts it in the page,** and answers only what
  comes over it. It never decides whom to trust by looking at an origin.
- **`page.ts` may wait for the page, and only by the host's `wait`.** Its function is handed
  `(route, value, page)`; `page.wait(read, within?)` asks `read` until it gives a value (not
  `undefined` or `null`) and gives it, or gives `undefined` once `within` milliseconds have passed
  with none: 10 seconds at the most, and by default. It is for what the site's page sets in its
  own time, such as a token its check leaves in its storage once the check is done. `page.ts` has
  no timers of its own (S1.3), and the exchange's own limit (20 seconds) still holds.
- **`page.ts` may read what the site keeps in its page,** its own `localStorage` and
  `sessionStorage` (`getItem`, `key`, `length`), and hand a value back; it never writes them
  (S1.3).
- **`at` says when the function is put in the page,** before the page's own scripts or once it
  has loaded. An exchange is answered only once the page has loaded, either way.
- **A page that loads is read as an answer is,** by the manifest's `signs` first and outside 2xx
  by the library's own reading. A sign's `text` reads the page's words: its title and the text it
  shows, the first 64 KiB. A page a sign or its status fails is closed with that code (a `check`
  naming its `page`, `{url}` being the page's address), and the exchange that waited for it fails
  with it.
- **A page's answer may be the site's own:** `{ status, type?, data? }`, what the site's client
  got (its status, its content type, its body). The library reads one of that shape with the
  manifest's `signs`, as it reads a request's answer: on the page's address, `type` as its
  `content-type`, `data` as its text (JSON written out where it isn't text). A sign that holds
  fails the exchange with its code, a throttle holding the source as a request's does and a
  `check` naming its `page` (`{url}`: the page's address). Where no sign holds the answer is
  handed on as it is, and the source reads its status itself: the library's own reading of a
  status is not applied to it.
- **An exchange is held to a text request's limits:** its time, and its answer's size. One that
  runs past its time fails as `unavailable` and the page is closed. It is never tried again by
  the host.
- **The route that earns a token is one of the page's `routes`,** and only the library asks it:
  `h.page` refuses it. A token is sent on the source's requests to the hosts named, and not on a
  `tell`, nor to a host a redirect leads to.
- **In replay** no page exists. The recorder keeps each exchange with a page (what was sent,
  what came back) and replay answers from those. `page.ts` itself is proved only by `live`.

Points:

- **S5.1** `page.ts` serves the routes its manifest lists and refuses any other.
- **S5.2** A source may carry what it needs of the site's own client (a signer, a table, a key,
  the steps its pages take with values the site publishes) wherever that is faster, lighter or
  more efficient than a site page. A site page is for what can't be done that way. `NOTES.md`
  says where each carried piece came from and why it's the better way. (The owner, 2026-12-11:
  what matters is the app's own code; in a source, outside the app, carrying the site's logic is
  fine where it's better for performance, speed or efficiency.) That includes a decoder for the
  site's own scrambling of its data (the owner, 2026-12-11: "these source parsers we're making
  lives outside that jurisdiction"). None of this is allowed in a source built into the app and
  distributed with it: there, no copy of the site's code, no decrypting, no unscrambling.
- **S5.3** Every exchange with a site page is recorded, and the source's cases replay from them.
- **S5.4** `page.ts` passes `live` against the real site.

**A site that signs each request with a value its client changes** (a key good for a day) is the two together: the source
carries the way (S5.2), and asks a site page for the value (`run`, `routes`), keeping it in `h.cache` for less than it
lasts. Refused with an old one, it drops it, asks once more and tries once more. A value the site hands every visitor
alike and retires by itself is no one's credential, so a recording may hold it. A key made for a person or an app never is.

**Better still, where the page's own client can be asked:** `page.ts`, put in before the page's scripts (`at: 'start'`), finds the client as the
page makes it and sends the source's request through it, held to the paths the source reads. The site then signs, sends and opens each by itself, the source carries nothing of it, and a
change of its keys breaks nothing. An exchange is found by what was asked of the page, so what is recorded stays free. A source that signs by itself has a new address each time the signature
does: a case recorded again asks the site afresh, and an answer read another way is written with `accept`.

Nothing a source carries is ever run as the site sent it (S4.5): the source holds its own code.
The lint lists what looks carried (long tables of constants, text that looks like a key, a use of
`crypto.subtle`), so the report says what a change at the site would break. Nothing waits on it.

## Pictures

- **S6.1** A picture is stored as the site served it, never encoded again, and it's the site's
  full-quality file wherever the site serves a reduced one too, but where the person has the choice (S6.4).
- **S6.2** A scrambled picture is put back with `h.arrange` and comes out the same picture,
  pixel for pixel.
- **S6.3** Where the site offers a picture in several formats, the source never picks JXL. A page
  answered in it all the same is never stored: it fails as `changed`, in a download and in
  read-ahead.

A picture's type is read from its bytes, never from its address or the header the site sent
(L4.1). AVIF is stored as served.

- **A quality its reader keeps in a cookie** is looked for elsewhere: a source sets no cookie. The download page, the
  reader's own script or the API names both files.
- **S6.4** Where the site gives its pictures in more than one quality (the file as uploaded and a lighter
  copy, in its reader, on a download page, in its API or to an account), the source offers them all by a
  setting `quality` of the kind `one`: an option each, the best first, its default the one the site's own
  reader shows. `pages` answers in the quality `h.setting('quality')` says. A quality given only to an
  account the source can sign in to counts; one that no account of its can be sure to have is left out,
  and said to be.

The library asks which at each download, until the person has it remember one, and the source's settings
say "Always ask" till then. What is read without a download comes in the reader's. A gallery is kept in
one quality at a time, so the library may ask `pages` in either, whatever the person chose: a page's value
carries what `page()` needs to fetch it in the quality it was listed in.

## Accounts

```ts
interface Auth {
  kind: 'window' | 'cookies' | 'key';
  unlocks: ('all' | 'adult' | 'bought' | 'original' | 'archive' | 'limits')[];
  page?: Address;                     // `window`, and `cookies` where it has one: the site's own sign-in page
  cookies?: string[];                 // `window`, `cookies`: the domains signing out clears
  asks?: string[];                    // `cookies`: the names of the cookies that sign in, each a cookie's name
  holds?: string[];                   // `window`: the names of the cookies that carry the sign-in
  key?: {                             // `key`: how the key is sent
    setting: string;                  // the `secret` setting that holds it
    header?: string;                  // as this header…
    param?: string;                   // …or as this parameter
    format?: string;                  // around the key: "Key {key}"
    on: HostPattern[];
  };
  pace?: Pace;                        // `limits`: the pace kept to while signed in…
  buckets?: Bucket[];                 // …and the buckets (traffic.md)
}
```

| `kind` | How the person signs in |
|---|---|
| `window` | On the site's own sign-in page, in a window of Shiori Desktop. Its cookies are kept on the sources' session |
| `cookies` | On `page`, in a window of the Chrome or Edge installed there, on an empty profile of its own, from which Shiori Desktop takes the named cookies; or by pasting them, copied from the site in their own browser. For a site whose sign-in page can't be passed in a window of Shiori Desktop |
| `key` | By entering an API key the site gave them |

- A source with no `auth` has no sign-in.
- **`cookies` is for a site whose own sign-in can't be passed in the window** (the owner, 2026-12-12
  and 2026-12-22):
  its check loops or refuses there. `seen.json` says what was seen, and the package's notes. A sign-in is one kind:
  where the window works, it's `window`, with nothing beside it or after it, and a source goes
  back to `window` once the site's page can be passed there again.
  - **Where the source names its `page`, a browser opens it first:** Chrome, else Edge, started by
    Shiori Desktop on a profile made empty for this one sign-in and deleted after it. The person
    signs in there and passes whatever the site asks of them. Once every cookie in `asks` is on
    the domains `cookies` names, with a value the site gives someone signed in, their values are
    taken and kept as pasted ones are, and the window closes. A site that signs in on another
    domain of its own has the source's `home` opened once that is done, in a tab beside it, since
    it may set these cookies only there.
  - Nothing is done to a page in that window: Shiori Desktop asks the browser for that profile's
    cookies and nothing else, and the browser says of itself what it always says.
  - **Pasting is there too:** at once where no `page` is named or neither browser is installed,
    and whenever the person asks for it. The window has a password field for each name in `asks`.
  - The values are kept as a key is:
    encrypted by the system's own store, and not at all where the system can't encrypt, until
    the person signs out. While the host runs, each is set on the sources' session for every
    domain `cookies` names (and its subdomains), as the site sets its own (https only, unseen by
    the site's scripts) and ending with the session, so the session's own cookie store never
    holds them.
  - Once they're kept the window says so, and nothing more: it doesn't try them or say whose they
    are. `account()` says that, as for any sign-in, where the site can.
  - Only what the person pastes, or that one profile holds. Nothing reads the person's own
    browser or any profile of theirs, nothing pretends to be
    a browser or a device it isn't, and nothing passes a site's check on the person's behalf.
- **Sign-in is offered only for what it unlocks:** `all` (the site shows nothing signed out),
  `adult` (adult or hidden titles), `bought` (bought, rented or members' chapters), `original`
  (the original-quality file), `archive` (the whole work as one file, S3.11) or `limits` (higher
  limits). Never for comments, follows or anything else the app doesn't use.
- **Higher limits are numbers.** A sign-in that unlocks `limits` says what they are: `pace` and
  `buckets`, as [traffic.md](traffic.md) has them, each with its basis. While the person is
  signed in the library keeps to them in place of the source's own (L2.2); one left out stays the
  source's.
- Signing in happens in Shiori Desktop. In the extension a source's requests carry whatever the
  person's browser is signed in to, and there's nothing to do.
- The library provides the window, the storing, the "signed in as" line and signing out. The
  source writes `account()` and nothing else.
- **A sign-in the host keeps is a sign-in:** a key entered, cookies pasted, or the session its
  window set, while every cookie that carries it is still there and unexpired. The person is
  shown as signed in, with the name `account()` gives, or with none where it gives none or the
  source has no `account()` because the site names no account (or names it only behind a check
  the host's pages don't pass).
- **A window's session is known by the cookies that carry it,** noted by name when the window
  closes, never by value. They're among those on the domains `cookies` names that the window set
  or changed: a site may give every visitor its session cookie and only change its value as they
  sign in, so a cookie there before the window opened counts once its value has changed (told by
  a digest the host holds only while the window is open, and never writes). Of those:
  - **The ones `holds` names, where it's given.** A window's sign-in names them where its site's
    cookie is known (seen as the owner signs in, by name and expiry alone, or from a published
    reference); it needs them where the site's sign-in cookie lasts under a day, or the window
    sets or changes other lasting cookies beside it. They're noted however long they last, and,
    where the window ended past its sign-in page (`page`'s path left, still on the sign-in's
    domains), whether or not they changed: a site may tie the sign-in to the visitor's cookie on
    its own side and leave the cookie as it was. Such a sign-in may also end there with the
    cookie still in place, which only `account()` or a refused request tells.
  - **Else those meant to outlast the visit:** with no expiry, or ending more than a day after the
    window closes. What a window sets beside a sign-in is mostly short-lived (an advert's counter,
    a check's pass, a visit's analytics), and it ends long before the sign-in, so counting it
    would read a working sign-in as ended; the long-lived ones (an analytics id) mostly outlast
    the sign-in, so its own cookie ends it.
  - Where none is noted so (the window was opened and closed with no sign-in), what was noted
    stands. Where nothing is left on the domains, it's
    forgotten, as it is on signing out. A person whose kept sign-in reads as ended while the
    site still shows them signed in signs out of the site in the window and in again.
- The domains `cookies` names lie within the hosts the manifest declares. A sign-in that names
  another site's isn't offered, and the source runs signed out: signing out must never clear
  another site's cookies.
- **On signing in or out a source lets go of what it had through the session as it was:** the
  tokens its pages earned, its short-lived cache and the lists it kept, and its site pages are
  closed. Its frame stays open, so a download under way goes on.

Points:

- **S7.1** `auth.unlocks` names at least one thing, and each is something the source gives: a case that runs signed in shows each (its
  adult titles, its bought chapters, its originals, its files), or the owner accepts that none can.
  `limits` comes with the pace or the buckets kept to while signed in, and only it has them.
- **S7.2** `account()` answers who is signed in, or `null` for no one, in one request. With a key
  it answers whose key it is, where the site can say (an address that answers the key's own
  account). Where the site names no account a source can reach, it has no `account()` and the
  point is `n/a`, with the evidence: the host's kept sign-in says the person is signed in.
- **S7.3** A source never asks for, reads or sends a cookie, a password or a key.
- **S7.4** What needs a sign-in and hasn't one fails as `sign-in`, never as `changed` or as an
  empty answer.

## Settings

```ts
interface Setting extends Named {
  id: string;
  kind: 'toggle' | 'one' | 'many' | 'text' | 'secret' | 'number';
  options?: (string | (Named & { id: string }))[];
  default?: Json;
  min?: number; max?: number;         // `number`
}
```

A source ships no screen of its own. What it lets the person choose (a server, a quality, a
language, a key) is declared, the app draws it with its own controls, the library stores it, and
the source reads it with `h.setting`. A choice changed takes hold at the source's next call: what
the library kept of its answers is let go. A key entered (`secret`) is never shown again, only that
there is one, and it can be replaced or removed there.

Two settings are the library's own to draw: `quality` (S6.4), and `languages`. A setting `languages` of the kind `many`, never touched, stands at none
chosen, which is every language (S2.5). The app's own language says only which comes first.

- **S7.5** Everything the person can choose about a source is a declared setting, each with a
  default that works.
