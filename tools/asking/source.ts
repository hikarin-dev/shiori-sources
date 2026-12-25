// tools/asking/source.ts — the source `ask` runs in a package's place (../sources.ts): it asks one address as a source's own
// request is asked, by the package's manifest, so that what it answered is recorded, and nothing is read of it.
import { defineSource, type Calls } from '../../lib/index.ts';

const SEEN = [400, 401, 403, 404, 405, 410, 422, 500];
export default defineSource((h) => ({
  search: async (address: string) => { await h.fetch(address, { see: SEEN }); return { items: [], next: null }; },
}) as unknown as Calls);
