// tools/runner/session.ts — whether the owner is signed in to a source whose sign-in is a window (tester.md, Cases):
// the cookies its sign-in window set on the domains its sign-in names (`auth.cookies`), named when the window closes,
// still in the runner's profile and unexpired. Only names and domains are ever read or written here, never a value.
// (Cookies pasted for a sign-in by pasting are kept as a key is, and never in the profile's cookie store: start.ts.)
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import type { DatabaseSync } from 'node:sqlite';

/** A cookie by what names it: its domain as the session keeps it (".example.org" for a whole domain's) and its name. */
export interface Named { domain: string; name: string }

const fileOf = (profile: string, id: string) => join(profile, 'source-sessions', `${id}.json`);
/** The sources' session's cookie store in the runner's profile (`persist:sources`). */
const STORE = ['Partitions', 'sources', 'Network', 'Cookies'];
// The store counts time in microseconds from 1601.
const FROM_1601 = 11_644_473_600_000;

/** Whether `cookie`'s domain is one of `domains` or under one: as signing out clears them. */
export const ofDomains = (domain: string, domains: string[]): boolean => {
  const bare = domain.replace(/^\./, '').toLowerCase();
  return !!bare && domains.some((d) => bare === d || bare.endsWith(`.${d}`));
};

/**
 * What the sign-in window set, kept as the source's session: the cookies on its domains that weren't there before it
 * opened, or, where it set none new (the owner was signed in already), all those there when it closed. None removes it.
 */
export function keepSession(profile: string, id: string, before: Named[], after: Named[]): void {
  const key = (c: Named) => `${c.domain}\n${c.name}`;
  const fresh = after.filter((c) => !before.some((b) => key(b) === key(c)));
  const kept = fresh.length ? fresh : after;
  if (!kept.length) { rmSync(fileOf(profile, id), { force: true }); return; }
  mkdirSync(join(profile, 'source-sessions'), { recursive: true });
  writeFileSync(fileOf(profile, id), `${JSON.stringify({ cookies: kept.map(({ domain, name }) => ({ domain, name })) }, null, 2)}\n`);
}

/** The cookies source `id`'s sign-in kept, as `keepSession` named them; none where it has no session noted. */
export const sessionNames = (profile: string, id: string): Named[] => (existsSync(fileOf(profile, id))
  ? (JSON.parse(readFileSync(fileOf(profile, id), 'utf8')) as { cookies: Named[] }).cookies : []);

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
