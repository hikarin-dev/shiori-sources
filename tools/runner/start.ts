// tools/runner/start.ts — the one way the tools ask a site (host.md, Where development runs): the development start
// (main.ts) run by the app's own Electron for one job, and stopped. It builds the package's working folder (as the
// desktop host reads one), writes the job, starts Electron, waits for its result, and ends it with everything it
// started, whether the job is done, fails, runs past its time or the tools are interrupted. A build whose budget of
// live requests is spent, or an app that isn't built, is refused here, before anything starts. A case that runs
// signed in waits until the owner has signed in (`sign-in`): entered the key, or signed in in the site's window, whose
// session is then in the runner's profile. Until then it is left out of the run, and said to wait.
//
// The runner's data folder (DATA) is the user's, outside every checkout and shared by them all, so the owner signs in or
// enters a key once for every worktree. One run at a time holds it (holding): another, from any checkout, is refused.
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { builtSite } from '../../../build/built.mjs';
import { KEYS, PASTED, forgetKeys, forgetPasted, hasKey, hasPasted } from '../../../desktop/source-library/keys.ts';
import { pastedSignIn, windowSignIn } from '../../../desktop/source-library/packages.ts';
import { ROOT, pageScriptOf, runnerScript, sourceScript } from '../build.ts';
import { LOCAL, budget, spent, type Package } from '../store.ts';
import { hostWait, neededElsewhere, type Case, type PageCase } from '../replay/shapes.ts';
import { givesHere } from './browser.ts';
import { sessionKept } from './session.ts';
import type { Job, Result } from './shapes.ts';

/**
 * The data folder the host keeps between runs: its profile (the session's cookies, the keys the owner entered, the
 * sessions noted) and the working folder of the run. On this computer alone, outside every checkout (LOCAL), and
 * shared by every checkout, so a sign-in or a key is kept once for them all.
 */
export const DATA = join(LOCAL, 'runner');
/** The file in a data folder that says which run holds it. */
const LOCK = 'in-use.json';
/** How long a run of cases may take before it is stopped. */
const LONGEST = 30 * 60_000;

export interface Start {
  /** The data folder, where it isn't DATA: a test's own. */
  data?: string;
  /** A module of the tools' own tests that prepares the session for a stand-in site (shapes.ts Prepare). */
  prepare?: string;
  /** How long the run may take before it is stopped, in milliseconds. */
  timeout?: number;
}

/** Writes `pkg` into `dir` as the desktop host reads a working folder: its manifest, `source.js`, and `page.js` where a site page runs it. */
export async function writeWorking(pkg: Package, dir: string): Promise<void> {
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'manifest.json'), `${JSON.stringify(pkg.manifest, null, 2)}\n`);
  writeFileSync(join(dir, 'source.js'), await sourceScript(pkg.dir, pkg.family));
  const page = pkg.manifest.pages?.some((p) => p.run) ? await pageScriptOf(pkg.dir, pkg.family) : null;
  if (page !== null) writeFileSync(join(dir, 'page.js'), page);
}

/** Runs `cases` in the host's runner: `record` answers what is recorded and records the rest, `live` asks everything afresh. */
export async function develop(pkg: Package, mode: 'record' | 'live', cases: Case[], o: Start = {}): Promise<Result> {
  if (spent(pkg.recordings) >= budget(pkg.recordings)) throw new Error(`the budget of ${budget(pkg.recordings)} live requests is spent: only the owner raises it`);
  return holding(o, () => developing(pkg, mode, cases, o));
}
async function developing(pkg: Package, mode: 'record' | 'live', cases: Case[], o: Start): Promise<Result> {
  // (A case that needs what this runner's host can't give is asked in another host's runner.)
  const gives = givesHere(pkg.manifest);
  const elsewhere = cases.filter((c) => neededElsewhere(c, gives).length).map((c) => c.name);
  const signedIn = cases.some((c) => c.signedIn) && signedInNow(pkg, o);
  const waiting = cases.filter((c) => c.signedIn && !signedIn && !elsewhere.includes(c.name)).map((c) => c.name);
  const running = cases.filter((c) => !waiting.includes(c.name) && !elsewhere.includes(c.name));
  if (!running.length && !waiting.length) throw new Error(`${elsewhere.join(', ')} ${hostWait(cases.flatMap((c) => neededElsewhere(c, gives)))}: ${elsewhere.length === 1 ? 'it isn\'t' : 'they aren\'t'} asked in this runner`);
  if (!running.length) throw new Error(`${waiting.join(', ')} ${waiting.length === 1 ? 'runs' : 'run'} signed in, and ${notSignedIn(pkg.manifest)} (npm run sources -- sign-in ${pkg.id})`);
  const result = await run(pkg, mode, running, { timeout: LONGEST, ...o });
  if (result.failed) throw new Error(result.failed);
  return { ...result, ...(waiting.length ? { waiting } : {}), ...(elsewhere.length ? { elsewhere } : {}) };
}

/**
 * Whether the owner is signed in to `pkg` in the runner: its key kept, for a sign-in by a key; for one in a window, the
 * session its sign-in window set still in the runner's profile (session.ts). A source with neither runs as it stands.
 */
export function signedInNow(pkg: Package, o: Start = {}): boolean {
  const kind = pkg.manifest.auth?.kind;
  return kind === 'key' ? keyKept(pkg, o) : kind === 'cookies' ? hasPasted(pastedIn(o), pkg.id) : kind === 'window' ? sessionKept(join(o.data ?? DATA, 'profile'), pkg.id) : true;
}
/** What a case that runs signed in waits for, said: the owner's key, or their sign-in. */
export const notSignedIn = (m: Pick<Package['manifest'], 'auth'>): string => (m.auth?.kind === 'key' ? 'the owner hasn\'t entered the key yet' : 'the owner hasn\'t signed in yet');

/** A sign-in of another kind than the manifest's that is kept for `pkg`, said: the manifest has the wrong kind. */
export const otherKept = (pkg: Package, o: Start = {}): string => (pkg.manifest.auth?.kind !== 'cookies' && hasPasted(pastedIn(o), pkg.id)
  ? '. Cookies are kept for it, though: its sign-in is of the kind "cookies" (requests.md, Accounts)' : '');

/** Where the runner keeps the keys the owner entered, and the cookies they pasted. */
const keysIn = (o: Start) => join(o.data ?? DATA, 'profile', KEYS);
const pastedIn = (o: Start) => join(o.data ?? DATA, 'profile', PASTED);
/** Whether the owner has entered the key of `pkg`'s sign-in by a key. */
export const keyKept = (pkg: Package, o: Start = {}): boolean => {
  const setting = pkg.manifest.auth?.kind === 'key' ? pkg.manifest.auth.key?.setting : undefined;
  return setting !== undefined && hasKey(keysIn(o), pkg.id, setting);
};

/**
 * The owner signs in: the package's sign-in window, on the runner's own session, for a sign-in in a window; for one by
 * pasting, Shiori Desktop's window its site's cookies are pasted in, and for one by a key, the window the key is
 * entered in, each kept encrypted in the runner's profile. Resolves once the window is closed: `kept` where the key, or
 * the cookies, are kept.
 */
export async function signIn(pkg: Package, o: Start = {}): Promise<{ kept?: boolean }> {
  const auth = pkg.manifest.auth;
  if (auth?.kind === 'key' ? !auth.key : !windowSignIn(pkg.manifest) && !pastedSignIn(pkg.manifest)) {
    throw new Error('the package has no sign-in in a window (`auth` of the kind "window", its cookies within its hosts), by pasting its site\'s cookies (of the kind "cookies", the same) or by a key (`auth.key`)');
  }
  const result = await holding(o, () => run(pkg, 'sign-in', [], o));
  if (result.failed) throw new Error(result.failed);
  return auth?.kind === 'key' || auth?.kind === 'cookies' ? { kept: !!result.kept } : {};
}

/**
 * The owner passes what the site shows a person before it answers (an age page, a warning, a check): its page at
 * `address` in a window on the runner's own session. Resolves once the window is closed.
 */
export async function pass(pkg: Package, address: string, o: Start = {}): Promise<void> {
  const result = await holding(o, () => run(pkg, 'pass', [], o, address));
  if (result.failed) throw new Error(result.failed);
}

/**
 * Removes the key the owner entered for `pkg`, or the cookies they pasted for it, with no window (pasted cookies are
 * set on the session only while a run goes on). Whether there was anything to remove.
 */
export function signOut(pkg: Package, o: Start = {}): Promise<boolean> {
  const kind = pkg.manifest.auth?.kind;
  if (kind === 'key') return holding(o, () => forgetKeys(keysIn(o), pkg.id));
  if (kind === 'cookies') return holding(o, () => forgetPasted(pastedIn(o), pkg.id));
  throw new Error('the package has no sign-in by a key or by pasting: a sign-in in a window is the session\'s, and stays until the site ends it');
}

/**
 * Runs `work` holding the data folder: every checkout shares it, and two Electrons on one profile would spoil its
 * cookie store, so one run at a time. Another run that holds it, from any checkout, refuses this one, saying which; a
 * hold left by a run that ended without letting go (its process is gone) is taken over.
 */
export async function holding<T>(o: Start, work: () => T | Promise<T>): Promise<T> {
  const data = o.data ?? DATA;
  const file = join(data, LOCK);
  mkdirSync(data, { recursive: true });
  const mine = { pid: process.pid, checkout: ROOT, since: new Date().toISOString() };
  for (;;) {
    try { writeFileSync(file, JSON.stringify(mine), { flag: 'wx' }); break; } catch (thrown) {
      if ((thrown as NodeJS.ErrnoException).code !== 'EEXIST') throw thrown;
    }
    let held: typeof mine | undefined;
    try { held = JSON.parse(readFileSync(file, 'utf8')) as typeof mine; } catch { held = undefined; }
    if (held && alive(held.pid)) throw new Error(`another run holds the runner's data folder (${data}): process ${held.pid}, from ${held.checkout}, since ${held.since}. Every checkout shares it, so one run at a time: wait for that one to end`);
    rmSync(file, { force: true });
  }
  try { return await work(); } finally {
    // (Only its own: a hold another run took over after this one was thought gone stays.)
    try { if ((JSON.parse(readFileSync(file, 'utf8')) as typeof mine).pid === process.pid) rmSync(file, { force: true }); } catch { /* gone already */ }
  }
}
/** Whether process `pid` is still running. */
function alive(pid: number): boolean {
  try { process.kill(pid, 0); return true; } catch (thrown) { return (thrown as NodeJS.ErrnoException).code === 'EPERM'; }
}

/** Asks one address of the site as a source's own request is asked, counted and recorded: the name of its recording. (No script of a page of the source's is run for it.) */
export async function askFor(pkg: Package, address: string, o: Start = {}): Promise<{ recording?: string; error?: string }> {
  const { pages, ...manifest } = pkg.manifest, plain = pages?.filter((p) => !p.run);
  const asking = { ...pkg, dir: join(import.meta.dirname, '../asking'), manifest: { ...manifest, ...(plain?.length ? { pages: plain } : {}) } };
  delete asking.family;
  const { ran } = await develop(asking, 'record', [{ name: 'ask', call: 'search', args: [address], asks: [], needs: givesHere(pkg.manifest).includes('check') ? ['check'] : undefined }], o);
  return { recording: ran[0]?.asks.at(-1), error: ran[0]?.error?.message };
}

/** Opens each of `pages` on the site, one after another, counted, and gives what `script` (pages.ts lookScript) saw of each. */
export async function lookAt(pkg: Package, pages: PageCase[], script: string, { picture, ...o }: Start & { picture?: boolean } = {}): Promise<NonNullable<Result['looked']>> {
  const result = await holding(o, () => run(pkg, 'look', [], { timeout: LONGEST, ...o }, undefined, { pages, script, ...(picture ? { picture } : {}) }));
  if (result.failed) throw new Error(result.failed);
  return result.looked ?? [];
}

async function run(pkg: Package, mode: Job['mode'], cases: Case[], o: Start, page?: string, looks?: Job['looks']): Promise<Result> {
  builtSite();
  const data = o.data ?? DATA;
  const working = join(data, 'working', pkg.id);
  await writeWorking(pkg, working);
  const result = join(data, 'result.json');
  const jobFile = join(data, 'job.json');
  rmSync(result, { force: true });
  const job: Job = {
    mode, id: pkg.id, manifest: pkg.manifest, working, recordings: pkg.recordings, pictures: pkg.pictures, profile: join(data, 'profile'), runner: await runnerScript(),
    ...(givesHere(pkg.manifest).includes('check') ? { browser: join(data, 'browser') } : {}),
    cases, result, ...(page ? { page } : {}), ...(looks ? { looks } : {}), ...(o.prepare ? { prepare: o.prepare } : {}),
  };
  writeFileSync(jobFile, JSON.stringify(job));
  const env: NodeJS.ProcessEnv = { ...process.env, SHIORI_DEVELOP_JOB: jobFile, SHIORI_DEVELOP_PARENT: String(process.pid) };
  delete env.ELECTRON_RUN_AS_NODE;

  // Hidden for every job but the owner's own: on Windows, a process started hidden shows its first window hidden too, so the
  // window the owner signs in or types a key in would never appear.
  const child = spawn(electron(), [join(import.meta.dirname, 'main.ts')], { env, windowsHide: mode === 'record' || mode === 'live' || mode === 'look', stdio: ['ignore', 'pipe', 'pipe'] });
  // What it printed, the last of it kept for a run that ends without a result.
  const printed: string[] = [];
  for (const stream of [child.stdout, child.stderr]) stream.on('data', (chunk: Buffer) => { printed.push(...String(chunk).split(/\r?\n/).filter(Boolean)); printed.splice(0, Math.max(0, printed.length - 40)); });
  const stop = () => end(child);
  const interrupted = () => { stop(); process.exit(130); };
  process.once('exit', stop);
  process.once('SIGINT', interrupted);
  process.once('SIGTERM', interrupted);
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const code = await new Promise<number | null>((resolve, reject) => {
      child.once('exit', resolve);
      child.once('error', reject);
      if (o.timeout) timer = setTimeout(() => { stop(); reject(new Error(`the development start ran past ${Math.round(o.timeout! / 1000)} s and was stopped`)); }, o.timeout);
    });
    if (!existsSync(result)) throw new Error(`the development start ended (${code}) without a result:\n${printed.join('\n')}`);
    return JSON.parse(readFileSync(result, 'utf8')) as Result;
  } finally {
    clearTimeout(timer);
    stop();
    process.off('exit', stop);
    process.off('SIGINT', interrupted);
    process.off('SIGTERM', interrupted);
    rmSync(jobFile, { force: true });
    rmSync(result, { force: true });
  }
}

/** The app's own Electron: the desktop app's, as it is installed beside this repository. */
const electron = (): string => createRequire(join(ROOT, '../desktop/package.json'))('electron') as string;

// Ends the process and every process it started, by its own id.
function end(child: ChildProcess): void {
  if (child.exitCode !== null || child.signalCode !== null || child.pid === undefined) return;
  if (process.platform === 'win32') spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' });
  else child.kill('SIGKILL');
}
