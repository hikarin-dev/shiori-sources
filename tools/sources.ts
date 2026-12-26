// tools/sources.ts — the one command: `npm run sources -- <command> <id> …`. Everything an author does to a
// package goes through here, so there is one way to ask a site (the host's runner, started for development:
// counted, at the source's pace) and one way a case is run.
import { createHash } from 'node:crypto';
import { join, relative } from 'node:path';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { ROOT, bootScript, sourceScript } from './build.ts';
import { caseFaults } from './cases.ts';
import { points, signInWait } from './checks.ts';
import { manifestFaults, type Json } from './host.ts';
import { lintPackage, lintSite } from './lint.ts';
import { awaySaid, elsewhereSaid, examine, inDesktop, live, release, reportOf, stops } from './release.ts';
import { record } from './record.ts';
import { markReviewed } from './review.ts';
import { scaffold } from './scaffold.ts';
import { LIVE_REQUESTS, budget, packageDir, pruneRecordings, readAnswer, readExchanges, readPackage, readRecordings, recordingsDir, spent, writeAnswer, type Package } from './store.ts';
import { lookScript, readPageCases, readSnapshots, writePageCase, writeSnapshot, WHOLE } from './pages.ts';
import { askFor, lookAt, notSignedIn, otherKept, pass, signIn, signOut } from './runner/start.ts';
import { withBrowser } from './replay/run.ts';
import { byHand } from './offered.ts';
import { givesHere } from './runner/browser.ts';
import { PICTURE_AWAY, hostWait, neededElsewhere, picturesAway, waitsForHost, waitsForOwner, type Case, type Input, type Ran } from './replay/shapes.ts';

const USAGE = `npm run sources -- <command>

  new <id> --kind <works|series|both> [--family <name>]
                        write a new package to start from.
  record <id> [case…]   run cases in the host's runner, against the site: what was already recorded is free, the
                        rest is asked once, recorded and counted (${LIVE_REQUESTS} live requests for a build). Writes
                        each case's \`asks\` and the answer it gave, for the author to read and accept.
  replay <id>           run every case from the recordings, offline, and say what fails.
  accept <id> <case…>   write what the cases named answer from their recordings as they stand, asking nothing: for a
                        change in how an answer is read. Their answer files are read again after it.
  lint <id|family>      read the package's files (a site's family's too) and say what breaks a rule; by a family's
                        name, its folder's alone.
  check <id>            the type check, the lint, replay and the tester's own checks: one verdict per point. Lists
                        the recordings no case asks, and those that say something of people other than the owner.
  reviewed <id>         mark the recordings that say something of people reviewed, as they are now: after reading
                        each and clearing by hand what no case reads.
  prune <id>            remove the recordings and exchanges no case asks (a recorded picture stays in the local
                        store, which every checkout shares).
  live <id> [case…]     ask the real site for every case afresh, in the host's runner (counted), and write
                        live.json. With cases named, ask those alone again and put their verdicts into the
                        record of this code (\`icon\`: the manifest's icon, as the app asks for it).
  sign-in <id>          the owner's alone: open the source's sign-in window, on the runner's own session, and
                        end when it is closed. For a sign-in by pasting, Shiori Desktop's window the site's
                        cookies are pasted into: they're kept encrypted in the runner's profile, and set on its
                        session for the cases that run signed in. For a sign-in by a key, the window the key is
                        typed or pasted into: it's kept encrypted in the runner's profile, and handed only to the
                        cases that run signed in (\`signedIn\`).
  sign-out <id>         remove the key entered for the source, or the cookies pasted for it.
  pass <id> [address]   the owner's alone: open a page of the site (its home, or \`address\`) in a window on the runner's
                        own session, for the owner to pass what the site shows a person first (an age page, a
                        warning, a check), and end when it is closed. Nothing but this and sign-in shows a window.
  look <id> [name [address]]
                        open the pages of the site that capture.ts's cases name (or one alone; or a new one, at
                        \`address\`), each counted as a request, cut each down to what capture.ts reads of it, and
                        write the snapshot and what it says, for the author to read and accept. A case's \`press\` is
                        pressed first: a way of reading only the reader's own menu turns on.
  read <id> <address> [press…]
                        open one page of the site whole, for research: what it says and links and how it looks,
                        written to .work/<id>/ (never committed), counted as a request. Each \`press\` is the words on
                        a control to press first, in turn (a "Show filters"). It needs the manifest's \`home\` and \`hosts\` alone,
                        and for a site behind a check its \`signs\` and \`pages\`.
  ask <id> <address>    ask one address of the site as a source's own request is asked, for research: an API's answer, a page as
                        the site sends it, before its scripts have changed it. Recorded and counted as one: a case that
                        asks the same later has it free, and \`prune\` removes it where none does.
  spent <id>            how many live requests the build has used.
  release [id…]         the release job: pack every package that passes, and write the index.`;

async function input(pkg: Package, cases: Case[]): Promise<Input> {
  const faults = manifestFaults(pkg.manifest);
  if (faults.length) throw new Error(`the manifest doesn't fit:\n${faults.map((f) => `  ${f.point} ${f.at} ${f.says}`).join('\n')}`);
  const [boot, source] = await Promise.all([bootScript(), sourceScript(pkg.dir, pkg.family)]);
  return { mode: 'replay', boot, source, manifest: pkg.manifest, recordings: readRecordings(pkg.recordings, pkg.pictures), exchanges: readExchanges(pkg.recordings), cases };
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

/** A case nothing was asked for now, its recordings all older than this run: its answer is written as its replay gives it, by the
 *  recordings' own day. The run gave it by today's, where "15 minutes ago" is another time and a lock may have ended. */
async function asRecorded(id: string, names: string[], began: number): Promise<void> {
  const pkg = readPackage(id), recordings = readRecordings(pkg.recordings, pkg.pictures), away = picturesAway(pkg.cases, recordings);
  const older = pkg.cases.filter((c) => names.includes(c.name) && c.gives && c.asks.length && !away.includes(c.name)
    && c.asks.every((ask) => { const at = recordings.find((r) => r.name === ask)?.at; return at !== undefined && Date.parse(at) < began; }));
  if (!older.length) return;
  const out = await withBrowser(async (run) => run(await input(pkg, older)));
  if (out.failed) throw new Error(out.failed);
  for (const ran of out.ran) if (!ran.error && ran.value !== undefined && ran.asked.every((ask) => ask.recording !== null)) writeAnswer(join(pkg.dir, 'cases'), `${ran.name}.answer.json`, ran.value);
}

async function recorded(id: string, names: string[]): Promise<number> {
  const was = readPackage(id), began = Date.now();
  // (A family's case changed since the site recorded it is asked as it is now.)
  const pkg = { ...was, cases: was.cases.map((c) => { const of = was.familyCases?.find((one) => one.name === c.name); return of ? { ...c, call: of.call, args: of.args } : c; }) };
  const out = await record(pkg, names);
  await asRecorded(id, out.ran.filter((ran) => !ran.error).map((ran) => ran.name), began);
  for (const ran of out.ran) {
    console.log(`${ran.error ? `failed as "${ran.error.code}": ${ran.error.message}` : 'answered'}  ${ran.name}  (${ran.asks.length} recording${ran.asks.length === 1 ? '' : 's'})`);
    for (const report of ran.told) console.log(`      a report, not sent from here: ${report.url} ${report.body ?? ''}`);
  }
  for (const { name, why } of out.unwritten) console.log(`NOT WRITTEN  ${name}: ${why}. Mend what it says and record it again.`);
  waitingFor(pkg, out.waiting);
  elsewhereFor(pkg, out.elsewhere);
  for (const line of out.said) console.log(`      the page said: ${line}`);
  console.log(`${out.live} asked of the site now; ${spent(pkg.recordings)} of ${budget(pkg.recordings)} live requests used.`);
  return out.unwritten.length ? 1 : 0;
}

/** Writes what the cases named answer from their recordings as they stand: a change in how an answer is read, accepted with nothing asked. */
async function accepted(id: string, names: string[]): Promise<number> {
  const pkg = readPackage(id), cases = pkg.cases.filter((c) => names.includes(c.name) && c.gives), lost = names.filter((name) => !cases.some((c) => c.name === name));
  if (!names.length || lost.length) throw new Error(lost.length ? `no recorded case that answers named ${lost.join(', ')}` : 'name the cases whose answers changed');
  const out = await withBrowser(async (run) => run(await input(pkg, cases)));
  if (out.failed) throw new Error(out.failed);
  let left = 0;
  for (const ran of out.ran) {
    const why = ran.error ? `it fails as "${ran.error.code}": ${ran.error.message}` : ran.asked.some((ask) => ask.recording === null) ? 'it asks for something never recorded: record it' : null;
    if (why) { left++; console.log(`NOT WRITTEN  ${ran.name}: ${why}`); continue; }
    writeAnswer(join(pkg.dir, 'cases'), `${ran.name}.answer.json`, ran.value ?? null);
    console.log(`accepted  ${ran.name}: read its answer file`);
  }
  return left ? 1 : 0;
}

async function replay(id: string): Promise<number> {
  const pkg = readPackage(id);
  if (!pkg.cases.length) throw new Error('the package has no case yet');
  const away = picturesAway(pkg.cases, readRecordings(pkg.recordings, pkg.pictures));
  // A case that needs what this host can't give, never recorded, has nothing to replay until that host's runner records it.
  const elsewhere = pkg.cases.filter((c) => waitsForHost(c, givesHere(pkg.manifest))).map((c) => c.name);
  const owners = pkg.cases.filter(waitsForOwner).map((c) => c.name);
  const out = await withBrowser(async (run) => run(await input(pkg, pkg.cases.filter((c) => !away.includes(c.name) && !owners.includes(c.name) && !pkg.unrecorded?.includes(c.name) && !elsewhere.includes(c.name)))));
  if (out.failed) throw new Error(out.failed);
  const passed = out.ran.map((ran) => tell(pkg, pkg.cases.find((c) => c.name === ran.name)!, ran));
  for (const name of away) console.log(`untested  ${name}: ${PICTURE_AWAY}. Record it again to have it (npm run sources -- record ${id} ${name})`);
  for (const name of pkg.unrecorded ?? []) console.log(`untested  ${name}: its family's case, not yet recorded for this site (npm run sources -- record ${id} ${name})`);
  for (const name of owners) console.log(`untested  ${name}: it runs signed in and ${signInWait(pkg.manifest)}`);
  for (const name of elsewhere) console.log(`untested  ${name}: it ${hostWait(neededElsewhere(pkg.cases.find((c) => c.name === name)!, givesHere(pkg.manifest)))}, and is recorded in that host's runner`);
  for (const line of out.said) console.log(`      the page said: ${line}`);
  console.log(`${passed.filter(Boolean).length} of ${passed.length} cases pass.${away.length ? ` ${away.length} untested: ${PICTURE_AWAY}.` : ''}`);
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

// A package's lint, its family's folder's with it; or, by a family's name, that folder's alone.
function linted(id: string): number {
  const family = join(ROOT, 'families', id);
  const found = !existsSync(join(packageDir(id), 'manifest.json')) && existsSync(join(family, 'family.json'))
    ? lintPackage(family).map((f) => ({ ...f, file: `families/${id}/${f.file}` }))
    : lintSite(readPackage(id).dir);
  for (const f of found) console.log(`${f.review ? 'carries' : 'FAIL'}  ${f.point}  ${f.file}${f.line ? `:${f.line}` : ''}  ${f.says}`);
  console.log(found.length ? `${found.filter((f) => !f.review).length} to fix, ${found.filter((f) => f.review).length} carried from the site, listed.` : 'The lint finds nothing.');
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
  if (x.away.length) console.log(`untested: ${awaySaid(x)}`);
  if (x.elsewhere.length) console.log(`waits for a host: ${elsewhereSaid(x)}`);
  for (const line of x.needless) console.log(`FAIL      ${line}`);
  if (x.owedLive.length) console.log(`needs live: ${x.owedLive.join(', ')} ${x.owedLive.length === 1 ? 'asks the site and has' : 'ask the site and have'} no verdict against it since recorded (npm run sources -- live ${id} ${x.owedLive.join(' ')})`);
  if (x.signedOut.length) console.log(`${signInWait(x.pkg.manifest)}: ${x.signedOut.join(', ')} ${x.signedOut.length === 1 ? 'runs' : 'run'} signed in, and ${x.signedOut.length === 1 ? 'is' : 'are'} recorded once they have (npm run sources -- sign-in ${id}, then record ${x.signedOut.join(' ')})`);
  for (const name of x.unused) console.log(`unused    ${name}`);
  if (x.unused.length) console.log(`${x.unused.length} recording(s) no case asks: npm run sources -- prune ${id} removes them.`);
  for (const { name, found } of x.people) console.log(`people    ${name}: ${Object.entries(found).map(([what, n]) => `${what} ×${n}`).join(', ')}`);
  if (x.people.length) console.log(`${x.people.length} recording(s) say something of people other than the owner: read each before committing, clear by hand what no case reads, then npm run sources -- reviewed ${id}.`);
  for (const f of x.evidence.lint.filter((l) => l.review)) console.log(`carries   ${f.point}  ${f.file}${f.line ? `:${f.line}` : ''}  ${f.says}`);
  for (const line of byHand(x.pkg.manifest, x.pkg.cases.flatMap((c) => c.throws ?? []))) console.log(`by hand   ${line}.`);
  for (const line of x.evidence.out.said) console.log(`the page said: ${line}`);
  mkdirSync(join(ROOT, '.work', id), { recursive: true });
  writeFileSync(join(ROOT, '.work', id, 'report.json'), `${JSON.stringify(reportOf(x, '0'), null, 2)}\n`);
  const why = stops(x);
  const desktop = inDesktop(x.pkg.manifest);
  if (desktop) console.log(`In Shiori Desktop: ${desktop}.`);
  console.log(`${by('pass').length} pass, ${by('fail').length} fail, ${by('untested').length} untested, ${by('n/a').length} not applicable.${x.liveIsCurrent ? '' : ' No run against the site for this code yet.'}`);
  console.log(why.length ? `Not ready for release: ${why.length} thing(s) in the way.` : 'Ready for release.');
  return why.length ? 1 : 0;
}

function reviewedAll(id: string): number {
  const marked = markReviewed(readPackage(id).recordings);
  console.log(marked.length ? `${marked.length} recording(s) that say something of people are marked reviewed as they are now.` : 'No recording says anything of people.');
  return 0;
}

function pruned(id: string): number {
  const removed = pruneRecordings(readPackage(id));
  for (const name of removed) console.log(`removed   ${name}`);
  console.log(removed.length ? `${removed.length} recording(s) no case asks are removed.` : 'Every recording is asked by a case.');
  return 0;
}

async function ranLive(id: string, names: string[]): Promise<number> {
  const pkg = readPackage(id);
  const { record, said, live: asked, waiting, elsewhere } = await live(pkg, names);
  const now = (name: string) => !names.length || record.asked[name] === record.at;   // (with cases named, what was asked before isn't said again)
  for (const [name, verdict] of Object.entries(record.cases).filter(([name]) => now(name))) console.log(`${verdict === 'same' ? 'same' : 'FAIL'}  ${name}${verdict === 'same' ? '' : `  ${verdict}`}`);
  if (record.icon) console.log(record.icon === 'same' ? 'same  icon' : `FAIL  icon  ${record.icon}`);
  for (const [name, verdict] of Object.entries(record.lists ?? {}).filter(([name]) => !names.length || names.includes(name))) console.log(verdict === 'same' ? `same  ${name} (a list against the site's page of it)` : `FAIL  ${name}  ${verdict}`);
  waitingFor(pkg, waiting);
  elsewhereFor(pkg, elsewhere);
  for (const line of said) console.log(`      the page said: ${line}`);
  console.log(`Hosts its requests reached: ${record.hosts.join(', ') || 'none'}`);
  console.log(`${asked} asked of the site now; ${spent(pkg.recordings)} of ${budget(pkg.recordings)} live requests used. Wrote live.json.`);
  return [...Object.values(record.cases), ...Object.values(record.lists ?? {}), record.icon ?? 'same'].every((verdict) => verdict === 'same') ? 0 : 1;
}

// The cases a run left out, since they run signed in and the owner hasn't signed in: no key entered, or no session.
function waitingFor(pkg: Package, names: string[] | undefined): void {
  if (names?.length) console.log(`NOT ASKED  ${names.join(', ')}: ${names.length === 1 ? 'it runs' : 'they run'} signed in, and ${notSignedIn(pkg.manifest)}${otherKept(pkg)} (npm run sources -- sign-in ${pkg.id}).`);
}

// The cases a run left out, since they need what Shiori Desktop's runner can't give (`needs`).
function elsewhereFor(pkg: Package, names: string[] | undefined): void {
  if (!names?.length) return;
  const needs = [...new Set(pkg.cases.filter((c) => names.includes(c.name)).flatMap((c) => neededElsewhere(c, givesHere(pkg.manifest))))];
  console.log(`NOT ASKED  ${names.join(', ')}: ${names.length === 1 ? `it ${hostWait(needs)}` : `they ${hostWait(needs).replace(/^waits/, 'wait')}`}, and ${names.length === 1 ? 'is' : 'are'} recorded and asked in that host's runner.`);
}

async function signedIn(id: string): Promise<number> {
  const pkg = readPackage(id);
  const { kept } = await signIn(pkg);
  const what = pkg.manifest.auth?.kind === 'key' ? 'key' : 'cookies';
  if (kept === undefined) console.log('The sign-in window was closed.');
  else console.log(kept ? `The ${what === 'key' ? 'key is' : 'cookies are'} kept, encrypted, for the cases that run signed in.` : `The window was closed, and no ${what} ${what === 'key' ? 'was' : 'were'} kept.`);
  return 0;
}

async function signedOut(id: string): Promise<number> {
  const pkg = readPackage(id);
  const had = await signOut(pkg);
  if (pkg.manifest.auth?.kind === 'key') console.log(had ? 'The key is removed.' : 'No key was kept for it.');
  else console.log(had ? 'The pasted cookies are removed.' : 'No cookies were kept for it.');
  return 0;
}

async function looked(id: string, name?: string, address?: string): Promise<number> {
  const pkg = readPackage(id);
  const script = await lookScript(pkg);
  if (script === null) throw new Error('the package has no capture.ts');
  if (name && address && !readPageCases(pkg).some((c) => c.name === name)) writePageCase(pkg, { name, address });
  const cases = readPageCases(pkg).filter((c) => !name || c.name === name);
  if (!cases.length) throw new Error(name ? `no page case named ${name}: give its address too` : 'the package has no case of a page yet (cases/pages/)');
  let missed = 0;
  for (const got of await lookAt(pkg, cases, script)) {
    if (got.address.startsWith('chrome-error:')) { missed++; console.log(`DIDN'T LOAD  ${got.name}: the site wasn't reached, which says nothing of capture.ts. Look again`); continue; }
    if (!got.html || !got.seen) { missed++; console.log(`NOTHING SEEN  ${got.name}: the page at ${got.address} is titled "${got.title}", and capture.ts saw no reader and no list in it. It answered ${got.met}`); continue; }
    writeSnapshot(pkg, got.name, got.html);
    const c = cases.find((one) => one.name === got.name)!;
    const seen = (await readSnapshots(pkg, [c])).get(c.name)!;
    writePageCase(pkg, { ...c, gives: seen });
    const listed = (of: typeof seen) => of.listed?.length ?? 0;
    console.log(`looked  ${c.name}: on the site ${JSON.stringify(got.seen.open)}, ${got.seen.pages.length} pictures, ${listed(got.seen)} listed; in the snapshot ${JSON.stringify(seen.open)}, ${seen.pages.length} pictures, ${listed(seen)} listed`);
    if (JSON.stringify(seen.open) !== JSON.stringify(got.seen.open) || seen.pages.length !== got.seen.pages.length || !!listed(seen) !== !!listed(got.seen)) { missed++; console.log('      the snapshot lost what the page says: name what it needs in the case\'s `keep`, and look again'); }
  }
  return missed ? 1 : 0;
}

// One address of the site as it answers a request, for research: its recording, where it lies.
async function askedOf(id: string, address: string): Promise<number> {
  const pkg = readPackage(id), { recording, error } = await askFor(pkg, address);
  if (!recording) { console.log(`NOTHING CAME  ${error ?? 'the site didn\'t answer'}`); return 1; }
  const { answer } = readRecordings(pkg.recordings, pkg.pictures).find((r) => r.name === recording)!;
  console.log(`asked  ${address}: ${answer.status} ${answer.headers['content-type'] ?? ''}${answer.url === address ? '' : ` at ${answer.url}`}\n      ${answer.body ? relative(ROOT, join(pkg.recordings, answer.body)) : 'a picture'}`);
  console.log(`${spent(pkg.recordings)} of ${budget(pkg.recordings)} live requests used.`);
  return 0;
}

// A page of the site as it stands, for research: its markup, its words and how it looks, in `.work/<id>/`.
async function readWhole(id: string, address: string, presses: string[]): Promise<number> {
  const pkg = readPackage(id);
  const [got] = await lookAt(pkg, [{ name: 'read', address, press: presses }], WHOLE, { picture: true });
  if (!got?.html) { console.log(`NOTHING SEEN  the page at ${address} didn't open. It answered ${got?.met ?? 'nothing'}`); return 1; }
  if (got.address.startsWith('chrome-error:')) { console.log(`DIDN'T LOAD  ${address}: the site wasn't reached. Read it again`); return 1; }
  const file = join(ROOT, '.work', id, `read-${createHash('sha256').update([address, ...presses].join('\n')).digest('hex').slice(0, 8)}`);
  mkdirSync(join(ROOT, '.work', id), { recursive: true });
  const { html, words, asked } = JSON.parse(got.html) as { html: string; words: string; asked: string[] };
  writeFileSync(`${file}.html`, html);
  writeFileSync(`${file}.txt`, `${got.title}\n${got.address}\n\n${words}\n`);
  writeFileSync(`${file}.asked.txt`, asked.map((url) => `${url}\n`).join(''));
  if (got.picture) writeFileSync(`${file}.png`, Buffer.from(got.picture, 'base64'));
  console.log(`read  ${got.address}: "${got.title}", ${words.length} characters of words\n      ${relative(ROOT, file)}.html\n      ${relative(ROOT, file)}.txt\n      ${relative(ROOT, file)}.asked.txt (${asked.length} requests its scripts made)\n${got.picture ? `      ${relative(ROOT, file)}.png\n` : ''}${spent(pkg.recordings)} of ${budget(pkg.recordings)} live requests used.`);
  return 0;
}

async function released(ids: string[]): Promise<number> {
  const result = await release(ids.length ? ids : undefined);
  for (const line of result.released) console.log(`released  ${line}`);
  for (const [id, why] of Object.entries(result.stopped)) { console.log(`stopped   ${id}`); for (const line of why) console.log(`          ${line}`); }
  for (const line of result.news) console.log(`new       ${line}`);
  return Object.keys(result.stopped).length ? 1 : 0;
}

// (A package's folder, as a shell completes it, ends in a slash.)
const [command, id, ...rest] = process.argv.slice(2).map((said) => (said.startsWith('http') ? said : said.replace(/[\\/]+$/, '')));
try {
  if (command === 'record' && id) process.exitCode = await recorded(id, rest);
  else if (command === 'replay' && id) process.exitCode = await replay(id);
  else if (command === 'accept' && id) process.exitCode = await accepted(id, rest);
  else if (command === 'new' && id) process.exitCode = made(id, rest);
  else if (command === 'lint' && id) process.exitCode = linted(id);
  else if (command === 'check' && id) process.exitCode = await check(id);
  else if (command === 'prune' && id) process.exitCode = pruned(id);
  else if (command === 'reviewed' && id) process.exitCode = reviewedAll(id);
  else if (command === 'live' && id) process.exitCode = await ranLive(id, rest);
  else if (command === 'release') process.exitCode = await released([id, ...rest].filter((one): one is string => !!one));
  else if (command === 'sign-in' && id) process.exitCode = await signedIn(id);
  else if (command === 'sign-out' && id) process.exitCode = await signedOut(id);
  else if (command === 'pass' && id) { const pkg = readPackage(id); await pass(pkg, rest[0] ?? pkg.manifest.home); console.log('The window was closed.'); }
  else if (command === 'look' && id) process.exitCode = await looked(id, rest[0], rest[1]);
  else if (command === 'read' && id && rest[0]) process.exitCode = await readWhole(id, rest[0], rest.slice(1));
  else if (command === 'ask' && id && rest[0]) process.exitCode = await askedOf(id, rest[0]);
  else if (command === 'spent' && id) console.log(`${spent(recordingsDir(id))} of ${budget(recordingsDir(id))} live requests used.`);
  else console.log(USAGE);
} catch (thrown) {
  console.error(thrown instanceof Error ? thrown.message : String(thrown));
  process.exitCode = 1;
}
