// capture.ts — what MangaFire's own pages show: the reader (/title/{hid}-{slug}/chapter/{id}, or /volume/), whose
// pictures say their page in their `alt`, and the lists' cards.
import { defineCapture, type Listed } from '../../lib/index.ts';

const PICTURES = 'img.reader-page__image, img.reader-img';

export default defineCapture((at) => ({
  pictures: PICTURES,
  page: (img) => {
    const src = img.src;
    // (A placeholder until its turn comes.)
    if (!/^https:\/\/[^/]*\.mfcdn\d*\.[a-z]+\//i.test(src)) return null;
    const said = /page\s+(\d+)/i.exec(img.alt)?.[1];
    return { n: said ? Number(said) : [...document.querySelectorAll(PICTURES)].indexOf(img) + 1, file: src };
  },
  listed: () => {
    // (A title's own pages link to its chapters and to other titles.)
    if (at.reads(location.href)) return null;
    // A card links to its title from its cover, its name, or both.
    const cards = new Map<string, Listed>();
    for (const link of document.querySelectorAll<HTMLAnchorElement>('a[href*="/title/"]')) {
      const read = at.reads(link.href);
      if (!read || read.chapter) continue;
      const img = link.querySelector('img');
      const had = cards.get(read.ref);
      const title = had?.title || (link.querySelector('[class*="title"]')?.textContent || link.title || link.textContent || img?.alt || '').trim();
      const cover = had?.cover || img?.dataset.src || img?.src || '';
      cards.set(read.ref, { ref: read.ref, title, cover });
    }
    return cards.size ? [...cards.values()] : null;
  },
}));
