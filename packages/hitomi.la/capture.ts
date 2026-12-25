// capture.ts — what Hitomi's own pages show: the reader (/reader/{id}.html), whose pictures' addresses name their file's
// hash and not their page, and the lists' cards.
import { defineCapture } from '../../lib/index.ts';

const FILE = /\/([0-9a-f]{64})\.[a-z]+(?:[?#]|$)/i;

export default defineCapture((at) => ({
  pictures: 'img.lillie',
  page: (img) => {
    const hash = FILE.exec(img.src)?.[1];
    return hash ? { holds: hash } : null;
  },
  listed: () => {
    const list = document.querySelector('.gallery-content');
    if (!list) return null;
    // (A card's class is its kind of work: `dj`, `cg`, `acg`, `manga`…)
    return [...list.children].flatMap((card) => {
      const link = card.querySelector<HTMLAnchorElement>('h1 a[href]') ?? card.querySelector<HTMLAnchorElement>('a.lillie[href]');
      const read = link && at.reads(link.href);
      const cover = card.querySelector('img');
      return read ? [{ ref: read.ref, title: link.textContent ?? '', cover: URL.parse(cover?.dataset.src ?? cover?.src ?? '', location.href)?.href ?? '' }] : [];
    });
  },
}));
