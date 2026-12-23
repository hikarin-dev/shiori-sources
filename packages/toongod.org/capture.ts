// capture.ts — what ToonGod's own pages show: the reader (/webtoon/{series}/{chapter}/), a chapter's pictures one under the
// other, each loaded as it's scrolled to and numbered from 0 by its id, and the lists' cards.
import { defineCapture, type Listed } from '../../lib/index.ts';

export default defineCapture((at) => ({
  pictures: 'img.wp-manga-chapter-img',
  page: (img) => {
    // (The theme says its address beside it till its turn to load comes.)
    const n = /^image-(\d+)$/.exec(img.id)?.[1], file = (img.dataset.src ?? img.src).trim();
    return n === undefined || !/^https:/.test(file) ? null : { n: Number(n) + 1, file };
  },
  listed: () => {
    // (A series' own page links to its chapters and to other series.)
    if (at.reads(location.href)) return null;
    // A card links to its series from its cover and from its name.
    const cards = new Map<string, Listed>();
    for (const link of document.querySelectorAll<HTMLAnchorElement>('a[href*="/webtoon/"]')) {
      const read = at.reads(link.href);
      if (!read || read.chapter) continue;
      const had = cards.get(read.ref), img = link.querySelector('img');
      cards.set(read.ref, { ref: read.ref, title: had?.title || (link.textContent ?? '').trim().replace(/\s*18\+$/, '') || link.title, cover: had?.cover || img?.dataset.src?.trim() || img?.src || '' });
    }
    return cards.size ? [...cards.values()].filter((card) => card.title) : null;
  },
}));
