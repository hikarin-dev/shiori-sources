// capture.ts — what the pages of this software's sites show: the viewer, one page at a time (/s/{token}/{gallery}-{page}),
// whose address says all of the page's `picture`, and the lists' cards, each opened with a token its link has.
import { defineCapture } from '../../lib/index.ts';

const VIEWER = /^\/s\/([0-9a-f]{10})\/(\d+)-(\d+)/;

export default defineCapture((at) => ({
  pictures: 'img#img',
  page: () => {
    const m = VIEWER.exec(location.pathname);
    return m ? { n: Number(m[3]), picture: { g: m[2]!, s: m[1]!, n: Number(m[3]) } } : null;
  },
  listed: () => {
    const list = document.querySelector('.itg');
    if (!list) return null;
    // A card links to its gallery from its cover and its name; the name is the one with words.
    return [...list.querySelectorAll('.glname, .gl4t')].flatMap((name) => {
      const link = name.closest<HTMLAnchorElement>('a[href*="/g/"]') ?? name.querySelector<HTMLAnchorElement>('a[href*="/g/"]');
      const read = link && at.reads(link.href);
      const cover = name.closest('tr, .gl1t')?.querySelector('img');
      return read ? [{ ref: read.ref, link: link.href, title: (name.querySelector('.glink') ?? name).textContent ?? '', cover: cover?.dataset.src ?? cover?.src ?? '' }] : [];
    });
  },
}));
