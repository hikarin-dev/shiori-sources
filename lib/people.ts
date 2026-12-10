// people.ts — the people who made a work, with their roles (model.md: people are never tags). A site lists
// them in one text ("A, B & C") or as a list; a name given twice is one person with both roles, so a site that
// says "Author: A" and "Artist: A, B" gives A the roles story and art, and B art.
import type { Role } from './host.ts';
import { text } from './absent.ts';

export type Person = { name: string; roles?: Role[] };

// What stands between two names in one text. "x" only as the sign "×": the letter is too often part of a name.
// The middle dot isn't one: it joins the parts of one name written in katakana far more often than it parts two.
const BETWEEN = /\s*(?:[,，、;；&＆/／×]|\sand\s)\s*/iu;

/** The people one text names, or a list of texts names (one name each), each with `roles`. `undefined` for none. */
export function people(value: unknown, roles?: Role[]): Person[] | undefined {
  // The whole text is read first: "N/A" is nothing, not two people.
  const names = Array.isArray(value) ? value : typeof value === 'string' ? text(value)?.split(BETWEEN) ?? [] : [];
  return mergePeople(names.flatMap((n) => {
    const name = text(n);
    return name ? [roles?.length ? { name, roles: [...roles] } : { name }] : [];
  }));
}

/** Several lists of people as one: a name met twice (in any letter case) is one person, with every role either
 *  gave, spelled as it was first met. `undefined` for none. */
export function mergePeople(...lists: (Person[] | undefined)[]): Person[] | undefined {
  const byName = new Map<string, Person>();
  for (const person of lists.flat()) {
    if (!person) continue;
    const key = person.name.toLowerCase();
    const met = byName.get(key);
    if (!met) {
      byName.set(key, person.roles?.length ? { name: person.name, roles: [...person.roles] } : { name: person.name });
      continue;
    }
    const roles = [...new Set([...(met.roles ?? []), ...(person.roles ?? [])])];
    if (roles.length) met.roles = roles;
  }
  return byName.size ? [...byName.values()] : undefined;
}
