// tools/replay/look.ts — what `capture.ts` says of a page, asked as a host asks it (capture/ask.ts), and the page cut
// down to what it reads: the script the tools put in the site's own page (`look`) and in a snapshot of it (`check`).
import { askCapture, type Asking } from '../../../src/sources/capture/ask.ts';
import type { PageSeen } from './shapes.ts';

let asking: Asking | null = null;

/** What the source says of the page now; null where its code isn't there. */
function seen(): PageSeen | null {
  if (!asking) return null;
  const before = document.documentElement.outerHTML;
  const open = asking.open(), listed = asking.listed();
  const pages = [...document.querySelectorAll(asking.pictures)].flatMap((img) => { const shows = asking!.page(img); return shows ? [shows] : []; });
  return { open, pages, listed, ...(document.documentElement.outerHTML === before ? {} : { changed: true as const }) };
}

const GONE = 'script, style, link, meta, noscript, iframe, object, embed, video, audio, canvas, form, input, textarea, select, button svg, svg';
/** At most this many of what each selector keeps: a list needs a few of its cards, not all. */
const MOST = 12;
/**
 * The page as a snapshot keeps it: the reader's pictures and what fits `keep` (each whole, up to MOST of each), inside
 * the elements around them, bare but for their id and class. Nothing else of the page is kept, its text least of all.
 */
function cut(keep: string[]): string {
  const wanted = new Set<Element>(asking ? document.querySelectorAll(asking.pictures) : []);
  for (const selector of keep) for (const el of [...document.querySelectorAll(selector)].slice(0, MOST)) wanted.add(el);
  const around = new Set<Element>();
  for (const el of wanted) for (let up = el.parentElement; up; up = up.parentElement) around.add(up);
  const bare = (from: Element, to: Element, whole: boolean) => {
    for (const { name, value } of from.attributes) {
      if (whole ? !/^on|^style$|^srcset$/i.test(name) && value.length <= 2000 : name === 'id' || name === 'class') to.setAttribute(name, value);
    }
  };
  const copy = (from: Element, whole: boolean): Element => {
    const to = document.implementation.createHTMLDocument('').importNode(from, false);
    for (const name of to.getAttributeNames()) to.removeAttribute(name);
    bare(from, to, whole);
    for (const child of from.childNodes) {
      if (child.nodeType === Node.TEXT_NODE) { if (whole) to.append(child.nodeValue!.replace(/\s+/g, ' ')); continue; }
      if (!(child instanceof Element) || child.matches(GONE)) continue;
      if (whole || wanted.has(child)) to.append(copy(child, true));
      else if (around.has(child)) to.append(copy(child, false));
    }
    return to;
  };
  return `<!doctype html>\n${copy(document.documentElement, false).outerHTML}\n`;
}

(globalThis as unknown as Record<string, unknown>).shioriLook = {
  start(event: string) { askCapture(document, event, (it) => { asking = it; }); },
  seen, cut,
};
