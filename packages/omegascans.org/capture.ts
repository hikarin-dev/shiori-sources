// capture.ts — what Omega Scans' own pages show: the reader (/series/{series}/{chapter}), whose pictures stand in their
// order and are the files `pages` gives, and the lists' cards.
import { defineCapture, type Listed } from '../../lib/index.ts';

const PICTURES = 'img[src*="/uploads/series/"]';

export default defineCapture((at) => ({
  pictures: PICTURES,
  page: (img) => ({ n: [...document.querySelectorAll(PICTURES)].indexOf(img) + 1, file: img.src }),
  listed: () => {
    // (A series' own page links to its chapters and to other series.)
    if (at.reads(location.href)) return null;
    // A card links to its series from its cover, its name, or both.
    const cards = new Map<string, Listed>();
    for (const link of document.querySelectorAll<HTMLAnchorElement>('a[href*="/series/"]')) {
      const read = at.reads(link.href);
      if (!read || read.chapter) continue;
      const had = cards.get(read.ref), img = link.querySelector('img');
      cards.set(read.ref, { ref: read.ref, title: had?.title || (link.textContent ?? '').trim(), cover: had?.cover || img?.src || '' });
    }
    // (The front page's banner shows a series' picture alone: named by its address.)
    return cards.size ? [...cards.values()].map((card) => ({ ...card, title: card.title || card.ref.replaceAll('-', ' ') })) : null;
  },
}));
