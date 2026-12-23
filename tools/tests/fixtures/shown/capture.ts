import { defineCapture } from '../../../../lib/index.ts';

export default defineCapture((at) => ({
  pictures: 'img.page',
  page: (img) => {
    if (document.title === 'touches') img.dataset.seen = '1';
    if (document.title === 'throws') throw new Error('no page here');
    return img.dataset.n ? { n: Number(img.dataset.n), file: img.src } : { holds: img.src.split('/').at(-1)! };
  },
  listed: () => (at.reads(location.href) ? null : [...document.querySelectorAll<HTMLAnchorElement>('a.card')].map((a) => ({ ref: at.reads(a.href)?.ref ?? 'not a ref', title: a.textContent, cover: a.dataset.cover ?? '' }))),
}));
