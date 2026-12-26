# On the site's own pages

Points **S11**. A source may also read its site's own pages, as a person browses them in their own
browser. A host that runs in that browser (the extension) then does three things for them, with no
more said by the source than what follows:

- it lists the galleries on the page, to download any of them;
- it keeps the pages they read, as a download would;
- it shows pages kept or translated before in place of the site's own.

A host that isn't in the browser (Shiori Desktop) has no use for it and leaves it alone.

## `capture.ts`

One file beside `source.ts`, whose default export is `defineCapture((at) => ({ … }))`. A site of a
family may have its own, else it takes its family's (`families/<family>/capture.ts`).

```ts
interface Capture {
  pictures: string;                                  // the reader's page pictures, as a CSS selector
  open?(): Read | null;                              // the item or chapter open on the page
  page(img: HTMLImageElement): number | Shows | null; // which page a picture is
  listed?(): Listed[] | null;                        // what the page lists
}
interface Shows { n?: number; holds?: string; picture?: Json; file?: string }
interface Listed { ref: string; link?: Address; title?: string; cover?: Address }
```

- **`pictures`** is what `page` is asked of, and nothing else on the page is.
- **`open`** is left out wherever the page's address says it: the library then takes what the source's
  own `reads` says of `location.href`. For a series it names the chapter (`chapter`).
- **`page`** answers the page's number, from 1. Where the site names its files and not their place, it
  answers `holds`: text (8 characters or more, such as the file's hash) that only that page's `picture`
  holds, of those `pages` answers. `null` where the picture is no page, or isn't there yet.
- **`picture`** goes with a number: the page's `picture` as `pages` answers it, where the site's page says all
  of it. The host then asks for that page alone, and not for the whole of what is open.
- **`file`** is the address the picture was loaded from (`https:` or `blob:`), said only where that is
  the very file `pages` answers for the page. The host then keeps that file and asks the site for no
  other. Left out where the site shows a smaller copy, or the setting `quality` may ask for another (`capture.ts` can't
  read what the person chose): the host asks for the page as a download does.
- **`listed`** answers `null` on a page that isn't a list, an item's own page included. Refs are the
  source's own; a card listed twice is one. **`link`** is the card's own page, said where the manifest's
  `link` can't make it of the ref alone (a gallery opened with a token): the source's `reads` of it says
  what is kept beside the ref.
- **`at.reads(address)`** is the source's `reads`, for a card's link.

It is asked again and again, as the page changes, and answers from the page as it stands. It sends
nothing, waits for nothing, keeps nothing, listens to nothing and changes nothing (S1.3, S1.4). It runs in a world
of its own: it sees the page's elements, not its scripts' values. What it answers is checked as any
answer is, and one that doesn't fit is no answer.

- **S11.1** On a page of the site's reader it says what is open, and the page of each picture, in every way that reader shows
  pages: a strip, page by page, a volume. Each has other elements, so each has a case, named in `options.json` (`reader`).
  A way only the reader's own menu turns on, at the same address, is a case that presses it (`press`), never left out for that.
- **S11.2** On a page of the site that lists galleries it says each one's ref and title.

Every source whose site has web pages people read on has a `capture.ts`. Only a source of a site with
no such pages (an API alone) goes without, and marks both not applicable (`na`), with the reason.

## How it's proved

Each case is `cases/pages/<name>.json`: the `address` of a page of the site, what its snapshot keeps
besides the reader's pictures (`keep`, selectors: a list's cards), the controls pressed first (`press`, each by the
words on it, its label or its title, in turn: a menu, then the way of reading in it), and what must be said of it
(`gives`). A control with no words on it is named by its element's id (`#menu`). At least one is a page of the reader for each way it shows pages, and one a list. A list's case is written by hand first, with its
`keep`: a snapshot holds at most 12 of what each selector keeps, so fewer cards than the site's page is no fault.

A page is opened signed out, as a visitor sees it, but for a case with `"signedIn": true` (what an account alone is shown) and every page of a site
that shows nothing without a sign-in (`auth.unlocks` has `all`).

A case with `list`, a list of the manifest by its id, is the site's own page of that list: `live` opens it and holds what the
source answers against what `capture.ts` lists there, in the same run (S3.1). A page that starts with a filter the source doesn't (two ratings
hidden) says it in `how`, as the list's third argument (`"how": { "filters": { "rating": ["safe"] } }`): a case of the list asked so is what is held against it. Each list the search has no order for has one.
A case with `"nothing": true` is a page that is no list and no reader (a title's own page), kept to show that nothing is seen on it.
Where the page shows several lists, `within` is a selector of the part this one is in: the rest is taken away before
anything is pressed, so each list is held against its own and its own menus are the ones pressed. A list no page of the site shows (a sister site's toplists, one its page asks for
and never draws) has none, and `options.json` (`unshown`) says so.

`npm run sources -- look <id> <name> <address>` opens the page once, in the runner's hidden window,
and writes both the case's `gives`, for the author to read and accept, and the snapshot:
`recordings/<id>/pages/<name>.html`, the site's page cut down to those pictures and cards inside the
bare elements around them. No other words of the page are kept, no picture, and no script. It counts
as one live request, whatever the page loads, in either runner.

`check` reads each snapshot at its own address, in a browser nothing leaves, through the same code a
host asks with. The answer must be the case's `gives`, and the page as it was before it was asked.
What `capture.ts` says asks the site nothing, so a change to it leaves the record of the last run
against the site current.

## What the host does

Put before the page's own scripts, on the hosts the manifest declares and in top documents and frames
alike, in a world no other source shares. It is asked by the host's own script alone, over events
whose name is a secret of that host's, and it is handed no way to reach the host.
