// A made-up source for the tester's own tests. It asks a made-up site, and says what its frame offers.
import { defineSource, fail, type Item } from '../../../../lib/index.ts';

let calls = 0;   // kept between calls, which no source may do: the tester has to catch it

export default defineSource((h) => ({
  list: async (kind, next) => {
    const { json } = await h.fetch(`https://api.example.org/list/${kind}?page=${Number(next ?? 1)}`, { as: 'json' });
    const got = json as { titles: { id: string; name: string }[]; more: boolean };
    return { items: got.titles.map((t) => ({ ref: t.id, title: t.name })), next: got.more ? Number(next ?? 1) + 1 : null };
  },
  item: async (ref) => {
    if (ref === 'offers') {
      const root = globalThis as unknown as Record<string, unknown>;
      const names = ['fetch', 'XMLHttpRequest', 'WebSocket', 'setTimeout', 'localStorage', 'indexedDB', 'Worker', 'OffscreenCanvas', 'DOMParser', 'URL', 'TextDecoder', 'crypto', 'structuredClone'];
      return { ref, title: names.filter((name) => root[name] !== undefined).join(' ') };
    }
    if (ref === 'reaches') await (globalThis as unknown as { fetch(url: string): Promise<unknown> }).fetch('https://example.org/out');
    if (ref === 'counts') return { ref, title: `call ${++calls}` };
    if (ref === 'clock') return { ref, title: new Date().toISOString() };
    if (ref === 'gone') fail('not-found', 'the site says it was removed');
    if (ref === 'chosen') return { ref, title: String(await h.setting('order')) };
    const { json } = await h.fetch(`https://api.example.org/title/${ref}`, { as: 'json' });
    const got = json as { id: string; name: string; summary: string };
    return { ref: got.id, title: got.name, description: got.summary, extra: got };
  },
  pages: async (ref) => {
    const { json } = await h.fetch(`https://api.example.org/pages/${ref}`, { as: 'json' });
    return (json as string[]).map((picture) => ({ picture }));
  },
  page: async (picture) => {
    const got = await h.picture(String(picture));
    h.tell('https://api.example.org/report', { bytes: got.bytes.byteLength });
    return got;
  },
  derive: (kept) => {
    const got = kept as { id: string; name: string; summary: string };
    return { ref: got.id, title: got.name, description: got.summary, extra: got } satisfies Item;
  },
}));
