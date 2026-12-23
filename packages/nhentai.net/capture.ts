// capture.ts — what nhentai's own pages show: the reader (/g/{id}/{page}/), whose picture's address ends in its page's
// number and is the file `pages` gives, and the lists' cards.
import { defineCapture } from '../../lib/index.ts';

// https://i{n}.nhentai.net/galleries/{media id}/{page}.{ext}; a thumbnail is on t{n} and its number ends in `t`.
const PAGE = /^https:\/\/i\d*\.nhentai\.net\/galleries\/\d+\/(\d+)\.[a-z]+(?:[?#]|$)/i;

export default defineCapture((at) => ({
  pictures: 'img[src*="nhentai.net/galleries/"]',
  page: (img) => {
    const n = PAGE.exec(img.src)?.[1];
    return n ? { n: Number(n), file: img.src } : null;
  },
  listed: () => {
    // (A gallery's own page lists galleries like it, which nobody came for.)
    if (at.reads(location.href)) return null;
    const cards = [...document.querySelectorAll('.gallery')];
    if (!cards.length) return null;
    return cards.flatMap((card) => {
      const link = card.querySelector<HTMLAnchorElement>('a[href*="/g/"]');
      const read = link && at.reads(link.href);
      const cover = card.querySelector('img');
      return read ? [{ ref: read.ref, title: card.querySelector('[class*="caption"]')?.textContent ?? link.title, cover: URL.parse(cover?.dataset.src ?? cover?.src ?? '', location.href)?.href ?? '' }] : [];
    });
  },
}));
