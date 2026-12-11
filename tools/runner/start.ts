// tools/runner/start.ts — the one way the tools ask a site (host.md, Where development runs): the development start
// (main.ts) run by the app's own Electron for one job, and stopped. It builds the package's working folder (as the
// desktop host reads one), writes the job, starts Electron, waits for its result, and ends it with everything it
// started, whether the job is done, fails, runs past its time or the tools are interrupted. A build whose budget of
// live requests is spent, or an app that isn't built, is refused here, before anything starts.
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { builtSite } from '../../../build/built.mjs';
import { windowSignIn } from '../../../desktop/source-library/packages.ts';
import { ROOT, pageScriptOf, runnerScript, sourceScript } from '../build.ts';
import { budget, spent, type Package } from '../store.ts';
import type { Case } from '../replay/shapes.ts';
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
  const result = await run(pkg, mode, cases, { timeout: LONGEST, ...o });
  if (result.failed) throw new Error(result.failed);
  return result;
}

/** Opens the package's sign-in window, for the owner to sign in there; resolves once it is closed. */
export async function signIn(pkg: Package, o: Start = {}): Promise<void> {
  if (!windowSignIn(pkg.manifest)) throw new Error('the package has no sign-in in a window (`auth` of the kind "window", its cookies within its hosts)');
  const result = await run(pkg, 'sign-in', [], o);
  if (result.failed) throw new Error(result.failed);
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
    mode, id: pkg.id, manifest: pkg.manifest, working, recordings: pkg.recordings, profile: join(data, 'profile'), runner: await runnerScript(),
    cases, result, ...(o.prepare ? { prepare: o.prepare } : {}),
  };
  writeFileSync(jobFile, JSON.stringify(job));
  const env: NodeJS.ProcessEnv = { ...process.env, SHIORI_DEVELOP_JOB: jobFile, SHIORI_DEVELOP_PARENT: String(process.pid) };
  delete env.ELECTRON_RUN_AS_NODE;

  const child = spawn(electron(), [join(import.meta.dirname, 'main.ts')], { env, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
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
