// A made-up source for the tester's own tests that has a site page: its lists come through the page's function,
// its items by requests that carry the token another page earns, its page lists on the site's session (with a
// report it makes there), its pictures as served.
import { defineSource, type Item } from '../../../../lib/index.ts';

export default defineSource((h) => ({
  list: async (kind) => {
    // A page that isn't ready yet answers no items: it's asked again, up to three times.
    let got = { items: [] } as { items: { ref: string; title: string }[] };
    for (let tries = 0; tries < 3 && !got.items.length; tries++) got = await h.page('reader', 'list', kind) as typeof got;
    return { items: got.items, next: null };
  },
  item: async (ref) => {
    const { json } = await h.fetch(`https://api.example.org/item/${ref}`, { as: 'json' });
    const got = json as { title: string; summary?: string };
    return {
      ref, title: got.title, cover: `https://img.example.org/${ref}.png`, ...(got.summary ? { description: got.summary } : {}),
      extra: { ref, title: got.title, ...(got.summary ? { summary: got.summary } : {}) },
    };
  },
  pages: async (ref) => {
    const { json } = await h.fetch(`https://www.example.org/pages/${ref}`, { as: 'json' });
    h.tell('https://www.example.org/report', { read: ref });
    return (json as string[]).map((picture) => ({ picture }));
  },
  derive: (kept) => {
    const got = kept as { ref: string; title: string; summary?: string };
    return { ref: got.ref, title: got.title, cover: `https://img.example.org/${got.ref}.png`, ...(got.summary ? { description: got.summary } : {}), extra: got } satisfies Item;
  },
}));
