// words.ts — the model's table "Categories and ratings a source declares", as data, and a site's word for a
// kind of work read as a category. A manifest author copies an entry of DECLARABLE into the manifest's
// `words`; the tester checks declared words against it. This file (and its tests) is the one place in lib/
// where the table's words are written.
import type { Word } from './host.ts';

/** The words a source may declare, each spelled and named as the model's table has them. Ratings in order,
 *  mildest first. */
export const DECLARABLE: { category: Word[]; rating: Word[] } = {
  category: [
    { id: 'asian porn', name: 'Asian Porn' },
  ],
  rating: [
    { id: 'erotica', name: 'Erotica' },
    { id: 'pornographic', name: 'Pornographic' },
  ],
};

// Letters only, in lower case: "Artist CG", "artistcg" and "artist-cg" are one word.
const letters = (s: string) => s.normalize('NFKD').replace(/\P{L}/gu, '').toLowerCase();

/** A site's word for a kind of work as one of `known` (the app's categories and those the source declares),
 *  comparing letters only. `undefined` for a word none of them is. */
export function category(word: unknown, known: readonly string[]): string | undefined {
  if (typeof word !== 'string') return undefined;
  const w = letters(word);
  return w ? known.find((k) => letters(k) === w) : undefined;
}
