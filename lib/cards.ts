// cards.ts — a list's cards filled in from their items' own pages, for a site whose lists say little (`detailsOf`,
// with `details: 'apart'`).
import type { Card } from './host.ts';

/**
 * Each card with what `ask` finds of it added, in the same order; the library's pace spaces the requests. A card whose
 * page can't be had stays as it was. Where none can, the call fails as the first did.
 */
export async function filled(cards: Card[], ask: (card: Card) => Promise<Partial<Card>>): Promise<Card[]> {
  const got = await Promise.allSettled(cards.map(ask));
  const failed = got.find((g) => g.status === 'rejected');
  if (failed && got.every((g) => g.status === 'rejected')) throw failed.reason;
  return cards.map((card, i) => { const g = got[i]!; return g.status === 'fulfilled' ? { ...card, ...g.value } : card; });
}
