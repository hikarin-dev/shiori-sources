// parts.ts — a list read from its other end.
import type { Json, Part } from './host.ts';

/**
 * The order `oldest`, for a site that has the newest first alone and names its last page: `read` answers a page's items as the
 * site gives them, and how many pages there are, where the page says it. The first part costs two requests, one that says how
 * many there are and the last page, which may be a short one; each after it costs one.
 */
export async function fromEnd<T>(next: Json, read: (page: number) => Promise<{ items: T[]; pages?: number }>): Promise<Part<T>> {
  let page = typeof next === 'number' && next >= 1 ? next : 0;
  let got = await read(page || 1);
  if (!page) { page = Math.max(1, got.pages ?? 1); if (page > 1) got = await read(page); }
  return { items: got.items.toReversed(), next: page > 1 ? page - 1 : null };
}
