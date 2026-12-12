// tools/runner/session.ts — whether the owner is signed in to a source whose sign-in is a window (tester.md, Cases):
// the cookies that carry its session, those its sign-in window set or changed on the domains its sign-in names
// (`auth.cookies`; of them, those `auth.holds` names, or else those meant to outlast the visit), named when the window
// closes (as Shiori Desktop notes them: desktop/source-library/sessions.ts), still in the runner's profile and
// unexpired. Only names and domains are ever read or written here, never a value.
// (Cookies pasted for a sign-in by pasting are kept as a key is, and never in the profile's cookie store: start.ts.)
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { sessionNotes, type Named, type Seen } from '../../../desktop/source-library/sessions.ts';

export type { Named, Seen };
/** The notes of the sign-in windows' sessions in the runner's `profile`, as Shiori Desktop keeps them in its data folder. */
export const notesIn = (profile: string) => sessionNotes(join(profile, 'source-sessions'));
/** The sources' session's cookie store in the runner's profile (`persist:sources`). */
const STORE = ['Partitions', 'sources', 'Network', 'Cookies'];
// The store counts time in microseconds from 1601.
const FROM_1601 = 11_644_473_600_000;

/**
 * What the sign-in window set, kept as the source's session: of the cookies on its domains when it closed, those new or
 * changed since it opened that carry the sign-in (sessions.ts). Where none is, the note stands; nothing there removes it.
 */
export const keepSession = (profile: string, id: string, before: Seen[], after: Seen[], o?: { holds?: string[]; now?: number }): void => notesIn(profile).keep(id, before, after, o);

/** The cookies source `id`'s sign-in kept, as `keepSession` named them; none where it has no session noted. */
export const sessionNames = (profile: string, id: string): Named[] => notesIn(profile).names(id);

/**
 * Whether source `id` has a session in the runner's `profile`: every cookie its sign-in set is still in the store and
 * unexpired. Read while no runner holds the profile; a store that can't be read then is said, not guessed.
 */
export function sessionKept(profile: string, id: string, now = Date.now()): boolean {
  const wanted = sessionNames(profile, id);
  if (!wanted.length) return false;
  // (Withheld by a run killed outright, it's put back as the next run starts: withheld.ts.)
  if (existsSync(join(profile, 'source-sessions', `${id}.held`))) return true;
  const store = join(profile, ...STORE);
  if (!existsSync(store)) return false;
  let db: DatabaseSync;
  // (Loaded here alone: the development start, in Electron, writes a session and never reads the store.)
  const sqlite = createRequire(import.meta.url)('node:sqlite') as typeof import('node:sqlite');
  try { db = new sqlite.DatabaseSync(store, { readOnly: true }); } catch (thrown) {
    throw new Error(`the runner's profile can't be read for its session (is a sign-in window still open?): ${(thrown as Error).message}`);
  }
  try {
    const live = db.prepare('SELECT host_key AS domain, name FROM cookies WHERE has_expires = 0 OR expires_utc > ?').all(BigInt(now + FROM_1601) * 1000n) as unknown as Named[];
    return wanted.every((c) => live.some((l) => l.domain === c.domain && l.name === c.name));
  } finally { db.close(); }
}
