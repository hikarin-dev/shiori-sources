// A made-up source for the tester's own tests that has a site page: its lists come through the page's function,
// its items by requests that carry the token another page earns and the site's session, its pictures as served.
import { defineSource, type Item } from '../../../../lib/index.ts';

export default defineSource((h) => ({
  list: async (kind) => {
    const got = await h.page('reader', 'list', kind) as { items: { ref: string; title: string }[] };
    return { items: got.items, next: null };
  },
  item: async (ref) => {
    const { json } = await h.fetch(`https://api.example.org/item/${ref}`, { as: 'json' });
    const got = json as { title: string };
    return { ref, title: got.title, cover: `https://img.example.org/${ref}.png`, extra: { ref, title: got.title } };
  },
  pages: async (ref) => {
    const { json } = await h.fetch(`https://www.example.org/pages/${ref}`, { as: 'json' });
    return (json as string[]).map((picture) => ({ picture }));
  },
  derive: (kept) => {
    const got = kept as { ref: string; title: string };
    return { ref: got.ref, title: got.title } satisfies Item;
  },
}));
