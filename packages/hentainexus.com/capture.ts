// capture.ts — what HentaiNexus's own pages show: the reader, one page at a time (/read/{id}/{page}), and the lists' cards.
import { defineCapture } from '../../lib/index.ts';

export default defineCapture((at) => ({
  pictures: 'figure.image img',
  page: () => {
    const m = /^\/read\/\d+(?:\/(\d+))?/.exec(location.pathname);
    return m ? Number(m[1] ?? 1) : null;
  },
  listed: () => {
    if (at.reads(location.href)) return null;
    const cards = [...document.querySelectorAll<HTMLAnchorElement>('a[href*="/view/"]')].filter((link) => link.querySelector('.card-header-title'));
    if (!cards.length) return null;
    return cards.flatMap((link) => {
      const read = at.reads(link.href);
      return read ? [{ ref: read.ref, title: link.querySelector('.card-header-title')?.textContent ?? '', cover: link.querySelector('img')?.src ?? '' }] : [];
    });
  },
}));
