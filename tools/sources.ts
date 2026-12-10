// tools/sources.ts — the one command: `npm run sources -- <command> <id> …`. Everything an author does to a
// package goes through here, so there is one way to ask a site (counted, at the source's pace) and one way a
// case is run.
import { join } from 'node:path';
import { mkdirSync, writeFileSync } from 'node:fs';
import { ROOT, bootScript, sourceScript } from './build.ts';
import { caseFaults, recordingsOf } from './cases.ts';
import { points } from './checks.ts';
import { manifestFaults, type Json } from './host.ts';
import { lintPackage } from './lint.ts';
import { examine, live, release, reportOf, stops } from './release.ts';
import { scaffold } from './scaffold.ts';
import { LIVE_REQUESTS, plainSender, spent } from './sender.ts';
import { readAnswer, readExchanges, readPackage, readRecordings, writeAnswer, writeCase, type Package } from './store.ts';
import { withBrowser } from './replay/run.ts';
import type { Case, Input, Ran } from './replay/shapes.ts';

const USAGE = `npm run sources -- <command>

  new <id> --kind <works|series|both> [--family <name>]
                        write a new package to start from.
  record <id> [case…]   run cases against the site: what was already recorded is free, the rest is asked once,
                        recorded and counted (${LIVE_REQUESTS} live requests for a build). Writes each case's
                        \`asks\` and the answer it gave, for the author to read and accept.
  replay <id>           run every case from the recordings, offline, and say what fails.
  lint <id>             read the package's files and say what breaks a rule.
  check <id>            the type check, the lint, replay and the tester's own checks: one verdict per point.
  live <id> [case…]     ask the real site for every case afresh (counted) and write live.json. With cases
                        named, ask those alone again and put their verdicts into the record of this code.
  spent <id>            how many live requests the build has used.
  release [id…]         the release job: pack every package that passes, and write the index.`;

async function input(pkg: Package, mode: Input['mode'], cases: Case[]): Promise<Input> {
  const faults = manifestFaults(pkg.manifest);
  if (faults.length) throw new Error(`the manifest doesn't fit:\n${faults.map((f) => `  ${f.point} ${f.at} ${f.says}`).join('\n')}`);
  const [boot, source] = await Promise.all([bootScript(), sourceScript(pkg.dir, pkg.family)]);
  return { mode, boot, source, manifest: pkg.manifest, recordings: readRecordings(pkg.recordings), exchanges: readExchanges(pkg.recordings), cases };
}
const answerOf = (pkg: Package, c: Case): Json | undefined => (c.gives ? readAnswer(join(pkg.dir, 'cases'), c.gives) : undefined);
function tell(pkg: Package, c: Case, ran: Ran): boolean {
  const faults = caseFaults(c, ran, answerOf(pkg, c));
  console.log(`${faults.length ? 'FAIL' : 'pass'}  ${c.name}  (${c.call}, ${ran.asked.length} request${ran.asked.length === 1 ? '' : 's'})`);
  for (const fault of faults) console.log(`      ${fault}`);
  for (const finding of ran.findings) console.log(`      note ${finding.point} ${finding.at} ${finding.says}`);
  for (const report of ran.told) console.log(`      a report, not sent from here: ${report.url} ${report.body ?? ''}`);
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
    const asks = recordingsOf(ran).filter((name): name is string => name !== null);
    const { gives: _gives, throws: _throws, ...kept } = c;
    if (ran.error) writeCase(join(pkg.dir, 'cases'), { ...kept, asks, throws: ran.error.code });
    else {
      writeAnswer(join(pkg.dir, 'cases'), `${c.name}.answer.json`, ran.value ?? null);
      writeCase(join(pkg.dir, 'cases'), { ...kept, asks, gives: `${c.name}.answer.json` });
    }
    console.log(`${ran.error ? `failed as "${ran.error.code}": ${ran.error.message}` : 'answered'}  ${c.name}  (${asks.length} request${asks.length === 1 ? '' : 's'})`);
    for (const finding of ran.findings) console.log(`      note ${finding.point} ${finding.at} ${finding.says}`);
    for (const report of ran.told) console.log(`      a report, not sent from here: ${report.url} ${report.body ?? ''}`);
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

function made(id: string, flags: string[]): number {
  const value = (name: string) => { const at = flags.indexOf(name); return at < 0 ? undefined : flags[at + 1]; };
  const kind = value('--kind');
  if (kind !== 'works' && kind !== 'series' && kind !== 'both') throw new Error('say what it holds: --kind works, series or both');
  const family = value('--family');
  for (const file of scaffold(ROOT, id, { kind, ...(family ? { family } : {}) })) console.log(`wrote ${file}`);
  return 0;
}

function linted(id: string): number {
  const found = lintPackage(readPackage(id).dir);
  for (const f of found) console.log(`${f.review ? 'look' : 'FAIL'}  ${f.point}  ${f.file}${f.line ? `:${f.line}` : ''}  ${f.says}`);
  console.log(found.length ? `${found.filter((f) => !f.review).length} to fix, ${found.filter((f) => f.review).length} for the owner's look.` : 'The lint finds nothing.');
  return found.some((f) => !f.review) ? 1 : 0;
}

async function check(id: string): Promise<number> {
  const x = await examine(id);
  const words = new Map(points().map((p) => [p.id, p.words]));
  const by = (is: string) => Object.entries(x.all).filter(([, verdict]) => verdict.is === is);
  for (const is of ['fail', 'untested', 'n/a'] as const) {
    for (const [point, verdict] of by(is)) console.log(`${is.padEnd(8)}  ${point.padEnd(6)}  ${words.get(point)}${verdict.why ? `: ${verdict.why}` : ''}`);
  }
  for (const wait of x.waits) console.log(`waits for the owner: ${wait}`);
  for (const line of x.evidence.out.said) console.log(`the page said: ${line}`);
  mkdirSync(join(ROOT, '.work', id), { recursive: true });
  writeFileSync(join(ROOT, '.work', id, 'report.json'), `${JSON.stringify(reportOf(x, 0), null, 2)}\n`);
  const why = stops(x);
  console.log(`${by('pass').length} pass, ${by('fail').length} fail, ${by('untested').length} untested, ${by('n/a').length} not applicable.${x.liveIsCurrent ? '' : ' No run against the site for this code yet.'}`);
  console.log(why.length ? `Not ready for release: ${why.length} thing(s) in the way.` : 'Ready for release.');
  return why.length ? 1 : 0;
}

async function ranLive(id: string, names: string[]): Promise<number> {
  const record = await live(id, names);
  for (const [name, verdict] of Object.entries(record.cases)) console.log(`${verdict === 'same' ? 'same' : 'FAIL'}  ${name}${verdict === 'same' ? '' : `  ${verdict}`}`);
  console.log(`Hosts its requests reached: ${record.hosts.join(', ') || 'none'}`);
  console.log(`${record.requests} asked of the site; ${spent(id)} of ${LIVE_REQUESTS} live requests used. Wrote live.json.`);
  return Object.values(record.cases).every((verdict) => verdict === 'same') ? 0 : 1;
}

async function released(ids: string[]): Promise<number> {
  const result = await release(ids.length ? ids : undefined);
  for (const line of result.released) console.log(`released  ${line}`);
  for (const [id, why] of Object.entries(result.stopped)) { console.log(`stopped   ${id}`); for (const line of why) console.log(`          ${line}`); }
  for (const line of result.news) console.log(`new       ${line}`);
  return Object.keys(result.stopped).length ? 1 : 0;
}

const [command, id, ...rest] = process.argv.slice(2);
try {
  if (command === 'record' && id) process.exitCode = await record(id, rest);
  else if (command === 'replay' && id) process.exitCode = await replay(id);
  else if (command === 'new' && id) process.exitCode = made(id, rest);
  else if (command === 'lint' && id) process.exitCode = linted(id);
  else if (command === 'check' && id) process.exitCode = await check(id);
  else if (command === 'live' && id) process.exitCode = await ranLive(id, rest);
  else if (command === 'release') process.exitCode = await released([id, ...rest].filter((one): one is string => !!one));
  else if (command === 'spent' && id) console.log(`${spent(id)} of ${LIVE_REQUESTS} live requests used.`);
  else console.log(USAGE);
} catch (thrown) {
  console.error(thrown instanceof Error ? thrown.message : String(thrown));
  process.exitCode = 1;
}
