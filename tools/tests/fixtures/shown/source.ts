// A made-up site read on its own pages (tools/tests/pages.test.ts): what an address of it is the page of.
import { defineSource } from '../../../../lib/index.ts';

export default defineSource(() => ({
  list: async () => ({ items: [], next: null }),
  item: async (ref) => ({ ref, title: ref }),
  pages: async () => [],
  derive: () => null,
  reads: (address) => { const m = /^\/title\/(\w+)(?:\/(\w+))?/.exec(new URL(address).pathname); return m ? { ref: m[1]!, ...(m[2] ? { chapter: `${m[1]}~${m[2]}` } : {}) } : null; },
}));
