// filters.ts — what the person chose of the search's filters (package.md, Filters), by kind. Nothing is handed over of a
// filter at its default, so each reads as empty then.
import type { How, Range } from './host.ts';

const valueOf = (how: How | undefined, id: string): unknown => how?.filters?.[id];

/** The options ticked of a `many`, or the words of a `words`. */
/** Tags left out (`exclude`), each with the kind the person named before it (`female:glasses`), if any: one alone is left out of every kind. */
export function leftOut(how: How | undefined): { space?: string; name: string }[] {
  return listIn(how, 'exclude').flatMap((one) => {
    const [, space, name] = /^\s*-*(?:([a-z]+):)?\s*(.*?)\s*$/i.exec(one.replace(/"/g, ''))!;
    return name ? [{ ...(space ? { space: space.toLowerCase() } : {}), name }] : [];
  });
}
export function listIn(how: How | undefined, id: string): string[] {
  const value = valueOf(how, id);
  return Array.isArray(value) ? value.map(String) : [];
}
/** The ends of a `range` of numbers or years: each only where the person gave it. */
export const rangeIn = (how: How | undefined, id: string): Range<number> => endsOf(how, id, (end): end is number => typeof end === 'number');
/** The ends of a `range` of days ('2025-01-31'), both of them counted in. */
export const daysIn = (how: How | undefined, id: string): Range<string> => endsOf(how, id, (end): end is string => typeof end === 'string');
function endsOf<T>(how: How | undefined, id: string, fits: (end: unknown) => end is T): Range<T> {
  const { from, to } = (valueOf(how, id) ?? {}) as Range<unknown>;
  return { ...(fits(from) ? { from } : {}), ...(fits(to) ? { to } : {}) };
}
/** A `tags` filter: the options to have and to leave out, and the way each joins where it isn't the filter's first. */
export function tagsIn(how: How | undefined, id = 'tags'): { in: string[]; out: string[]; match?: 'all' | 'any'; matchOut?: 'all' | 'any' } {
  return { in: [], out: [], ...(valueOf(how, id) as object | undefined) };
}
