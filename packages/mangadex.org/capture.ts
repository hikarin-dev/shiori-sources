// capture.ts — what MangaDex's own pages show: the reader (/chapter/{id}), whose pictures are blobs named by their file
// in `alt`, its page's number first (`x12-{hash}.jpg`), and the lists' cards.
import { defineCapture, type Listed } from '../../lib/index.ts';

const FILE = /^[a-z]*(\d+)-[0-9a-f]{16,}\.[a-z]+$/i;

export default defineCapture((at) => ({
  // (The pages' own box is `.md--page`, but in a wide strip.)
  pictures: '.md--reader-pages img',
  // (Not its file: a person may have the site show its smaller copies, under the same names.)
  page: (img) => Number(FILE.exec(img.alt)?.[1]) || null,
  listed: () => {
    // (A title's and a chapter's own pages link to other titles.)
    if (at.reads(location.href)) return null;
    // A card links to its title from its cover, its name, or both.
    const cards = new Map<string, Listed>();
    for (const link of document.querySelectorAll<HTMLAnchorElement>('a[href*="/title/"]')) {
      const read = at.reads(link.href);
      if (!read) continue;
      const img = (link.parentElement ?? link).querySelector<HTMLImageElement>('img[src*="/covers/"]');
      const had = cards.get(read.ref);
      // (A banner of the front page is one link around all of it, its name in a heading.)
      const named = link.closest('.swiper-slide')?.querySelector('h2, h6') ?? link;
      cards.set(read.ref, { ref: read.ref, title: had?.title || (link.title || named.textContent || '').trim(), cover: had?.cover || img?.src || '' });
    }
    return cards.size ? [...cards.values()] : null;
  },
}));
