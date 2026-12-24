// kept.ts — a page of the site read once for the calls that need it one after another: a gallery's page, asked for its
// card's details, as it is opened, and for its thumbnails.
import type { Handles, Json } from './host.ts';

const SECONDS = 600;          // (a plain figure: a sum would stay in the bundle of every source that never uses it)
const MOST = 60_000;          // `h.cache` holds a value of 64 KB at most: a longer one is asked again

/** `ask` by a ref, its answer kept ten minutes in `h.cache` under `name`; one that fails isn't kept. */
export function keptPage<T>(h: Handles, name: string, ask: (ref: string) => Promise<T>): (ref: string) => Promise<T> {
  return async (ref) => {
    const key = `${name}:${ref}`;
    const had = await h.cache.get(key);
    if (had !== undefined && had !== null) return had as T;
    const got = await ask(ref);
    if (JSON.stringify(got).length <= MOST) await h.cache.set(key, got as Json, SECONDS);
    return got;
  };
}
