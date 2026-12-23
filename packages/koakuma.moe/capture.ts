// capture.ts — what Koakuma's own pages show: the reader, one page an address (/g/{id}/read/{n}), and the lists' cards.
import { defineCapture } from '../../lib/index.ts';

export default defineCapture((at) => ({
  pictures: 'main img',
  page: (img) => {
    const n = /^\/g\/\d+\/read\/(\d+)$/.exec(location.pathname)?.[1];
    return n && !img.closest('[data-reader-preview]') ? Number(n) : null;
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
