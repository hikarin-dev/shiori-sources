// capture.ts — what Koakuma's own pages show: the reader (/g/{id}/read/{n}), every page's picture named by its number
// and holding an empty drawing till its turn to load comes, and the lists' cards.
import { defineCapture } from '../../lib/index.ts';

export default defineCapture((at) => ({
  pictures: 'main img',
  page: (img) => {
    const n = /^Page (\d+)$/.exec(img.alt)?.[1];
    return n && /^https:/.test(img.src) ? { n: Number(n), file: img.src } : null;
  },
  listed: () => {
    if (at.reads(location.href)) return null;
    const cards = [...document.querySelectorAll('article[data-gallery-card]')];
    if (!cards.length) return null;
    return cards.flatMap((card) => {
      const link = card.querySelector<HTMLAnchorElement>('figure a[title]'), read = link && at.reads(link.href);
      return read ? [{ ref: read.ref, title: link.title, cover: card.querySelector<HTMLImageElement>('figure img')?.src ?? '' }] : [];
    });
  },
}));
