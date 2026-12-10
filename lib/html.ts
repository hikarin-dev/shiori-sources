// html.ts — reading a site's HTML with the frame's DOMParser: parse a page, pick elements out of it, and
// read an element (or a fragment of markup) as the model's plain text (S2.3: no markup, no entities). Only
// `absolute` runs without a DOM; the rest needs a browser's DOMParser, as the frame has.
import { lines } from './absent.ts';

// Elements whose end is a line break, and those whose end is a paragraph's (a blank line).
const BLOCKS = new Set(['ADDRESS', 'ARTICLE', 'ASIDE', 'BLOCKQUOTE', 'DD', 'DIV', 'DL', 'DT', 'FIGCAPTION',
  'FIGURE', 'FOOTER', 'FORM', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'HEADER', 'HR', 'LI', 'MAIN', 'NAV', 'OL',
  'PRE', 'SECTION', 'TABLE', 'TR', 'UL']);
const PARAGRAPHS = new Set(['P']);
// Elements whose text is never the page's words.
const SKIPPED = new Set(['SCRIPT', 'STYLE', 'TEMPLATE', 'NOSCRIPT']);

const ELEMENT_NODE = 1;
const TEXT_NODE = 3;

export function parse(html: string): Document {
  return new DOMParser().parseFromString(html, 'text/html');
}

export function first(root: ParentNode | null | undefined, selector: string): Element | null {
  return root?.querySelector(selector) ?? null;
}

export function all(root: ParentNode | null | undefined, selector: string): Element[] {
  return root ? [...root.querySelectorAll(selector)] : [];
}

// The text of a node as a browser lays it out: a text's own whitespace is one space, a <br> a line break. A
// block's edges ask for a line break and a paragraph's for a blank line, as numbers: where two edges meet
// (one list item's end, the next one's start) the larger stands, as in a browser, rather than both.
function walk(node: Node, out: (string | number)[]): void {
  for (const child of node.childNodes) {
    if (child.nodeType === TEXT_NODE) out.push((child as Text).data.replace(/\s+/g, ' '));
    if (child.nodeType !== ELEMENT_NODE) continue;
    const name = (child as Element).tagName.toUpperCase();
    if (SKIPPED.has(name)) continue;
    if (name === 'BR') { out.push('\n'); continue; }
    const edge = PARAGRAPHS.has(name) ? 2 : BLOCKS.has(name) ? 1 : 0;
    out.push(edge);
    walk(child, out);
    out.push(edge);
  }
}

// The walk's pieces as text, each run of edges as its largest. The markup's own spacing between two blocks
// ("</li>\n<li>") is no text and doesn't part a run.
function join(out: (string | number)[]): string {
  let s = '';
  let breaks = 0;
  for (const piece of out) {
    if (typeof piece === 'number') { breaks = Math.max(breaks, piece); continue; }
    if (breaks && piece.trim() === '') continue;
    if (breaks) s += '\n'.repeat(breaks);
    breaks = 0;
    s += piece;
  }
  return s;
}

/** An element, or a fragment of markup, as plain text: entities read, tags gone, `<br>` and blocks' ends as
 *  line breaks, a paragraph's end as a blank line. A fragment with no tag at all is text with entities, and
 *  its own line breaks are kept. `undefined` for nothing. */
export function plain(node: Element | string | null | undefined): string | undefined {
  if (node == null) return undefined;
  if (typeof node === 'string') {
    if (!/<[a-z!/]/i.test(node)) return lines(parse(node).body.textContent);
    node = parse(node).body;
  }
  const out: (string | number)[] = [];
  walk(node, out);
  return lines(join(out));
}

export function attr(node: Element | null | undefined, name: string): string | undefined {
  return node?.getAttribute(name)?.trim() || undefined;
}

/** An address read against the page it's on, as an absolute https address. An `http:` link is read as its
 *  https twin (the model holds https addresses only); any other scheme, or no address, is `undefined`. */
export function absolute(href: string | null | undefined, base: string): string | undefined {
  const h = href?.trim();
  if (!h) return undefined;
  const url = URL.parse(h, base);
  if (!url || (url.protocol !== 'https:' && url.protocol !== 'http:')) return undefined;
  url.protocol = 'https:';
  return url.href;
}
