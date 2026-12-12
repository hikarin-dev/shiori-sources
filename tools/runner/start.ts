// tools/runner/start.ts — the one way the tools ask a site (host.md, Where development runs): the development start
// (main.ts) run by the app's own Electron for one job, and stopped. It builds the package's working folder (as the
// desktop host reads one), writes the job, starts Electron, waits for its result, and ends it with everything it
// started, whether the job is done, fails, runs past its time or the tools are interrupted. A build whose budget of
// live requests is spent, or an app that isn't built, is refused here, before anything starts. A case that runs
// signed in waits until the owner has signed in (`sign-in`): entered the key, or signed in in the site's window, whose
// session is then in the runner's profile. Until then it is left out of the run, and said to wait.
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { builtSite } from '../../../build/built.mjs';
import { KEYS, forgetKeys, hasKey } from '../../../desktop/source-library/keys.ts';
import { windowSignIn } from '../../../desktop/source-library/packages.ts';
import { ROOT, pageScriptOf, runnerScript, sourceScript } from '../build.ts';
import { budget, spent, type Package } from '../store.ts';
import type { Case } from '../replay/shapes.ts';
import { sessionKept } from './session.ts';
import type { Job, Result } from './shapes.ts';

/** The data folder the host keeps between runs: inside this repository, and ignored by its git. */
export const DATA = join(ROOT, '.runner');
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
  const chosen = cases.filter((c) => c.settings && Object.keys(c.settings).length);
  if (chosen.length) throw new Error(`the host's runner chooses no setting, so a case that names settings can't run in it yet: ${chosen.map((c) => c.name).join(', ')}`);
  const signedIn = cases.some((c) => c.signedIn) && signedInNow(pkg, o);
  const waiting = cases.filter((c) => c.signedIn && !signedIn).map((c) => c.name);
  const running = cases.filter((c) => !waiting.includes(c.name));
  if (!running.length) throw new Error(`${waiting.join(', ')} ${waiting.length === 1 ? 'runs' : 'run'} signed in, and ${notSignedIn(pkg.manifest)} (npm run sources -- sign-in ${pkg.id})`);
  const result = await run(pkg, mode, running, { timeout: LONGEST, ...o });
  if (result.failed) throw new Error(result.failed);
  return { ...result, ...(waiting.length ? { waiting } : {}) };
}

/**
 * Whether the owner is signed in to `pkg` in the runner: its key kept, for a sign-in by a key; for one in a window, the
 * session its sign-in window set still in the runner's profile (session.ts). A source with neither runs as it stands.
 */
export function signedInNow(pkg: Package, o: Start = {}): boolean {
  const kind = pkg.manifest.auth?.kind;
  return kind === 'key' ? keyKept(pkg, o) : kind === 'window' ? sessionKept(join(o.data ?? DATA, 'profile'), pkg.id) : true;
}
/** What a case that runs signed in waits for, said: the owner's key, or their sign-in. */
export const notSignedIn = (m: Pick<Package['manifest'], 'auth'>): string => (m.auth?.kind === 'key' ? 'the owner hasn\'t entered the key yet' : 'the owner hasn\'t signed in yet');

/** Where the runner keeps the keys the owner entered. */
const keysIn = (o: Start) => join(o.data ?? DATA, 'profile', KEYS);
/** Whether the owner has entered the key of `pkg`'s sign-in by a key. */
export const keyKept = (pkg: Package, o: Start = {}): boolean => {
  const setting = pkg.manifest.auth?.kind === 'key' ? pkg.manifest.auth.key?.setting : undefined;
  return setting !== undefined && hasKey(keysIn(o), pkg.id, setting);
};

/**
 * The owner signs in: the package's sign-in window, on the runner's own session, for a sign-in in a window; for one by a
 * key, the window the key is entered in, which keeps it encrypted in the runner's profile. Resolves once the window is
 * closed: `kept` where a key was entered and kept.
 */
export async function signIn(pkg: Package, o: Start = {}): Promise<{ kept?: boolean }> {
  const auth = pkg.manifest.auth;
  if (auth?.kind === 'key' ? !auth.key : !windowSignIn(pkg.manifest)) throw new Error('the package has no sign-in in a window (`auth` of the kind "window", its cookies within its hosts) or by a key (`auth.key`)');
  const result = await run(pkg, 'sign-in', [], o);
  if (result.failed) throw new Error(result.failed);
  return auth?.kind === 'key' ? { kept: !!result.kept } : {};
}

/** Removes the key the owner entered for `pkg`, with no window. Whether there was one. */
export function signOut(pkg: Package, o: Start = {}): boolean {
  if (pkg.manifest.auth?.kind !== 'key') throw new Error('the package has no sign-in by a key: a sign-in in a window is the session\'s, and stays until the site ends it');
  return forgetKeys(keysIn(o), pkg.id);
}

async function run(pkg: Package, mode: Job['mode'], cases: Case[], o: Start): Promise<Result> {
  builtSite();
  const data = o.data ?? DATA;
  const working = join(data, 'working', pkg.id);
  await writeWorking(pkg, working);
  const result = join(data, 'result.json');
  const jobFile = join(data, 'job.json');
  rmSync(result, { force: true });
  const job: Job = {
    mode, id: pkg.id, manifest: pkg.manifest, working, recordings: pkg.recordings, pictures: pkg.pictures, profile: join(data, 'profile'), runner: await runnerScript(),
    cases, result, ...(o.prepare ? { prepare: o.prepare } : {}),
  };
  writeFileSync(jobFile, JSON.stringify(job));
  const env: NodeJS.ProcessEnv = { ...process.env, SHIORI_DEVELOP_JOB: jobFile, SHIORI_DEVELOP_PARENT: String(process.pid) };
  delete env.ELECTRON_RUN_AS_NODE;

  // Hidden for every job but a sign-in: on Windows, a process started hidden shows its first window hidden too, so the
  // window the owner signs in or types a key in would never appear.
  const child = spawn(electron(), [join(import.meta.dirname, 'main.ts')], { env, windowsHide: mode !== 'sign-in', stdio: ['ignore', 'pipe', 'pipe'] });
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
