// tools/sources.ts — the one command: `npm run sources -- <command> <id> …`. Everything an author does to a
// package goes through here, so there is one way to ask a site (counted, at the source's pace) and one way a
// case is run.
import { join } from 'node:path';
import { bootScript, sourceScript } from './build.ts';
import { caseFaults } from './cases.ts';
import { manifestFaults, type Json } from './host.ts';
import { LIVE_REQUESTS, plainSender, spent } from './sender.ts';
import { readAnswer, readPackage, readRecordings, writeAnswer, writeCase, type Package } from './store.ts';
import { withBrowser } from './replay/run.ts';
import type { Case, Input, Ran } from './replay/shapes.ts';

const USAGE = `npm run sources -- <command>

  record <id> [case…]   run cases against the site: what was already recorded is free, the rest is asked once,
                        recorded and counted (${LIVE_REQUESTS} live requests for a build). Writes each case's
                        \`asks\` and the answer it gave, for the author to read and accept.
  replay <id>           run every case from the recordings, offline, and say what fails.
  spent <id>            how many live requests the build has used.`;

async function input(pkg: Package, mode: Input['mode'], cases: Case[]): Promise<Input> {
  const faults = manifestFaults(pkg.manifest);
  if (faults.length) throw new Error(`the manifest doesn't fit:\n${faults.map((f) => `  ${f.point} ${f.at} ${f.says}`).join('\n')}`);
  const [boot, source] = await Promise.all([bootScript(), sourceScript(pkg.dir, pkg.family)]);
  return { mode, boot, source, manifest: pkg.manifest, recordings: readRecordings(pkg.id), cases };
}
const answerOf = (pkg: Package, c: Case): Json | undefined => (c.gives ? readAnswer(join(pkg.dir, 'cases'), c.gives) : undefined);
function tell(pkg: Package, c: Case, ran: Ran): boolean {
  const faults = caseFaults(c, ran, answerOf(pkg, c));
  console.log(`${faults.length ? 'FAIL' : 'pass'}  ${c.name}  (${c.call}, ${ran.asked.length} request${ran.asked.length === 1 ? '' : 's'})`);
  for (const fault of faults) console.log(`      ${fault}`);
  for (const finding of ran.findings) console.log(`      note ${finding.point} ${finding.at} ${finding.says}`);
  return !faults.length;
}

async function record(id: string, names: string[]): Promise<number> {
  const pkg = readPackage(id);
  const cases = pkg.cases.filter((c) => !names.length || names.includes(c.name));
  if (!cases.length) throw new Error(names.length ? `no case named ${names.join(', ')}` : 'the package has no case yet');
  const sender = plainSender(id, pkg.manifest);
  const out = await withBrowser(async (run) => run(await input(pkg, 'live', cases), sender.send as never));
  if (out.failed) throw new Error(out.failed);
  for (const ran of out.ran) {
    const c = cases.find((one) => one.name === ran.name)!;
    const asks = ran.asked.map((ask) => ask.recording).filter((name): name is string => name !== null);
    const { gives: _gives, throws: _throws, ...kept } = c;
    if (ran.error) writeCase(join(pkg.dir, 'cases'), { ...kept, asks, throws: ran.error.code });
    else {
      writeAnswer(join(pkg.dir, 'cases'), `${c.name}.answer.json`, ran.value ?? null);
      writeCase(join(pkg.dir, 'cases'), { ...kept, asks, gives: `${c.name}.answer.json` });
    }
    console.log(`${ran.error ? `failed as "${ran.error.code}": ${ran.error.message}` : 'answered'}  ${c.name}  (${asks.length} request${asks.length === 1 ? '' : 's'})`);
    for (const finding of ran.findings) console.log(`      note ${finding.point} ${finding.at} ${finding.says}`);
  }
  for (const line of out.said) console.log(`      the page said: ${line}`);
  console.log(`${sender.live()} asked of the site now; ${spent(id)} of ${LIVE_REQUESTS} live requests used.`);
  return 0;
}

async function replay(id: string): Promise<number> {
  const pkg = readPackage(id);
  if (!pkg.cases.length) throw new Error('the package has no case yet');
  const out = await withBrowser(async (run) => run(await input(pkg, 'replay', pkg.cases)));
  if (out.failed) throw new Error(out.failed);
  const passed = out.ran.map((ran) => tell(pkg, pkg.cases.find((c) => c.name === ran.name)!, ran));
  for (const line of out.said) console.log(`      the page said: ${line}`);
  console.log(`${passed.filter(Boolean).length} of ${passed.length} cases pass.`);
  return passed.every(Boolean) ? 0 : 1;
}

const [command, id, ...rest] = process.argv.slice(2);
try {
  if (command === 'record' && id) process.exitCode = await record(id, rest);
  else if (command === 'replay' && id) process.exitCode = await replay(id);
  else if (command === 'spent' && id) console.log(`${spent(id)} of ${LIVE_REQUESTS} live requests used.`);
  else console.log(USAGE);
} catch (thrown) {
  console.error(thrown instanceof Error ? thrown.message : String(thrown));
  process.exitCode = 1;
}
