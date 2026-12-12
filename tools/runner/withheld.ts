// tools/runner/withheld.ts — a sign-in in a window, kept off the cases that run signed out (tester.md, Cases), as pasted
// cookies are (main.ts). Its session is the cookies its window set, noted by name (session.ts); for a case that runs
// signed out they're taken off the runner's session, with whatever the site set under their names meanwhile, and they're
// put back, as they were, for a case that runs signed in and when the run ends. While they're off they're held encrypted
// in the profile (the system's own store, as a key is), so a run killed outright leaves them for the next start to put
// back. Only the run reads their values: nothing here writes one as itself.
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Cookie, Session } from 'electron';
import type { Named } from './session.ts';

/** What encrypts: Electron's safeStorage. */
export interface Crypt { isEncryptionAvailable(): boolean; encryptString(text: string): Buffer; decryptString(data: Buffer): string }

const heldFile = (profile: string, id: string) => join(profile, 'source-sessions', `${id}.held`);
const key = (c: Pick<Cookie, 'domain' | 'name'>) => `${c.domain ?? ''}\n${c.name}`;

/** Sets `cookie` on `session` as it was: host-only or a domain's, its path, its flags and its expiry. */
async function put(session: Session, cookie: Cookie): Promise<void> {
  const host = (cookie.domain ?? '').replace(/^\./, '');
  await session.cookies.set({
    url: `https://${host}${cookie.path ?? '/'}`, name: cookie.name, value: cookie.value, path: cookie.path ?? '/',
    secure: cookie.secure ?? true, httpOnly: cookie.httpOnly ?? false, ...(cookie.sameSite ? { sameSite: cookie.sameSite } : {}),
    ...(cookie.hostOnly ? {} : { domain: cookie.domain! }), ...(cookie.expirationDate !== undefined ? { expirationDate: cookie.expirationDate } : {}),
  });
}

/** Takes every cookie on `session` named as one of `named` (on its domain) off it. */
async function takeOff(session: Session, named: Named[]): Promise<void> {
  const wanted = new Set(named.map(key));
  for (const cookie of await session.cookies.get({})) {
    if (!wanted.has(key(cookie))) continue;
    await session.cookies.remove(`https://${(cookie.domain ?? '').replace(/^\./, '')}${cookie.path ?? '/'}`, cookie.name);
  }
}

/**
 * Puts back what a run of source `id` killed outright left held in `profile`, if anything, and forgets it. Run first,
 * before the session is read.
 */
export async function restoreHeld(o: { session: Session; profile: string; id: string; crypt: Crypt }): Promise<void> {
  const file = heldFile(o.profile, o.id);
  if (!existsSync(file)) return;
  try {
    for (const cookie of JSON.parse(o.crypt.decryptString(readFileSync(file))) as Cookie[]) await put(o.session, cookie);
  } finally { rmSync(file, { force: true }); }
}

/**
 * The window's session of source `id` (the cookies noted as `named`, as they are on `session` now), withheld from each
 * case that runs signed out: `forCase(signedIn)` before each case, and `end()` once the run is done.
 */
export async function withholder(o: { session: Session; profile: string; id: string; named: Named[]; crypt: Crypt }): Promise<{ forCase(signedIn: boolean): Promise<void>; end(): Promise<void> }> {
  const wanted = new Set(o.named.map(key));
  const kept = (await o.session.cookies.get({})).filter((c) => wanted.has(key(c)));
  const file = heldFile(o.profile, o.id);
  let off = false;
  const putBack = async () => {
    if (!off) return;
    await takeOff(o.session, o.named);
    for (const cookie of kept) await put(o.session, cookie);
    off = false;
    rmSync(file, { force: true });
  };
  return {
    async forCase(signedIn) {
      if (!kept.length) return;
      if (signedIn) { await putBack(); return; }
      if (!off && o.crypt.isEncryptionAvailable()) {
        mkdirSync(join(o.profile, 'source-sessions'), { recursive: true });
        writeFileSync(file, o.crypt.encryptString(JSON.stringify(kept)));
      }
      // (Taken off afresh for each case: what the site set under their names in the case before goes too.)
      await takeOff(o.session, o.named);
      off = true;
    },
    end: putBack,
  };
}
