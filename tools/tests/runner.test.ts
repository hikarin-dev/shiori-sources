// The development start (runner/): record, live and the sign-in run in the app's own Electron, through the desktop
// host's real sender, site pages and session, against the stand-in site. Each test that starts Electron has a data
// folder of its own and removes it. These need the app built (`npm run build` in the app's folder).
import { spawn, spawnSync } from 'node:child_process';
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { caseFaults } from '../cases.ts';
import type { Manifest } from '../host.ts';
import { ownFault, record } from '../record.ts';
import { ACCOUNT, SESSION } from '../runner/personal.ts';
import { inputOf, live } from '../release.ts';
import { DATA, develop, holding, keyKept, lookAt, pass, signIn, signOut, signedInNow, writeWorking } from '../runner/start.ts';
import { keepSession, sessionKept, sessionNames } from '../runner/session.ts';
import { browserHere, browserHost } from '../runner/browser.ts';
import { recorder } from '../runner/recorder.ts';
import { LIVE_REQUESTS, LOCAL, keptHeaders, madeUp, nameOf, readAnswer, readCases, spent, writeRecording, type Package } from '../store.ts';
import { withBrowser } from '../replay/run.ts';
import { WHOLE } from '../pages.ts';
import { readInstalled } from '../../../desktop/source-library/packages.ts';
import { browserArgs } from './fixtures/stand-in.ts';
import { MADE_UP_COOKIES, MADE_UP_KEY, PAGED_DIR, PNG, STAND_IN, pagedManifest, standInSite } from './fixtures/paged.ts';

const HIDDEN = join(import.meta.dirname, 'fixtures/stand-in-hidden.ts');
const KEYED = join(import.meta.dirname, 'fixtures/key-hidden.ts');
const PASTE = join(import.meta.dirname, 'fixtures/paste-hidden.ts');
const SLOW = { timeout: 240_000 };
const posix = (path: string) => JSON.stringify(path.replace(/\\/g, '/'));
const CASES = {
  'list-popular': { call: 'list', args: ['popular'] },
  'item-a1': { call: 'item', args: ['a1'] },
  'pages-a1': { call: 'pages', args: ['a1'] },
  'page-a1': { call: 'page', args: ['https://img.example.org/a1/1.png'] },
};

// A package in a folder of its own (the made-up one, fixtures/paged/), with its cases written and no recording yet.
// `source`: its source.ts, where it isn't the made-up one as it is.
function packageIn(base: string, manifest: Manifest = pagedManifest(), source = `export { default } from ${posix(join(PAGED_DIR, 'source.ts'))};\n`): Package {
  const dir = join(base, 'paged');
  mkdirSync(join(dir, 'cases'), { recursive: true });
  writeFileSync(join(dir, 'source.ts'), source);
  writeFileSync(join(dir, 'page.ts'), `export * from ${posix(join(PAGED_DIR, 'page.ts'))};\n`);
  for (const [name, c] of Object.entries(CASES)) writeFileSync(join(dir, 'cases', `${name}.json`), JSON.stringify({ ...c, asks: [] }));
  return reread({ id: 'paged', dir, manifest, cases: [], recordings: join(base, 'recordings'), pictures: join(base, 'pictures') });
}
const reread = (pkg: Package): Package => ({ ...pkg, cases: readCases(join(pkg.dir, 'cases')) });

// The stand-in site and a scratch folder, both gone when `work` ends however it ends.
async function withStandIn(work: (site: Awaited<ReturnType<typeof standInSite>>, base: string) => Promise<void>): Promise<void> {
  const base = mkdtempSync(join(tmpdir(), 'sources-runner-'));
  let site: Awaited<ReturnType<typeof standInSite>> | undefined;
  try {
    site = await standInSite();
    process.env.SOURCES_TEST_SITE_PORT = String(site.port);
    await work(site, base);
  } finally {
    site?.close();
    delete process.env.SOURCES_TEST_SITE_PORT;
    // (A browser that has just closed may hold its profile a moment longer: `rm` tries again, and `rmSync` doesn't.)
    await rm(base, { recursive: true, force: true, maxRetries: 20, retryDelay: 100 });
  }
}

test('record asks through the host\'s runner: what the sender sent and a site page answered is recorded, pictures as placeholders, tokens as stand-ins, and every request that reached the site counted', SLOW, async () => {
  await withStandIn(async (site, base) => {
    const data = join(base, 'data');
    let pkg = packageIn(base);
    const out = await record(pkg, [], { data, prepare: STAND_IN, timeout: 120_000 });
    pkg = reread(pkg);

    const files = readdirSync(pkg.recordings).sort();
    assert.deepEqual(files.filter((f) => f.endsWith('.exchange.json')).length, 2, 'the list asked of one site page, the token earned from another');
    assert.deepEqual(files.filter((f) => f.endsWith('.recording.json')).length, 3, 'the item, the page list and the picture');
    assert.ok(!files.some((f) => f.endsWith('.png')), 'no picture beside the recordings, which go to git');
    const pictures = readdirSync(pkg.pictures);
    assert.equal(pictures.length, 1, 'the picture is in the store, outside git');
    assert.deepEqual(readFileSync(join(pkg.pictures, pictures[0]!)), Buffer.from(madeUp('image/png', 1, 1)!), 'a placeholder of its size');
    assert.notDeepEqual(readFileSync(join(pkg.pictures, pictures[0]!)), PNG);
    const named = files.filter((f) => f.endsWith('.recording.json')).map((f) => JSON.parse(readFileSync(join(pkg.recordings, f), 'utf8')) as { answer: { picture?: { type: string; sha256: string; width?: number } } }).find((r) => r.answer.picture);
    assert.deepEqual([named?.answer.picture?.type, named?.answer.picture?.width, `${named?.answer.picture?.sha256}.png`], ['image/png', 1, pictures[0]], 'its recording names it by its type, size and hash');
    const written = files.map((f) => readFileSync(join(pkg.recordings, f), 'latin1')).join('\n');
    assert.ok(!written.includes('tok-'), 'no token the site gave is written');
    assert.ok(!/visit=|set-cookie/i.test(written), 'no cookie is written');
    assert.ok(written.includes('"x-token": "token-1"'), 'the token stands in by its number');

    // Each case's asks name what it was answered from, in order; a report was told, never sent.
    const byName = new Map(pkg.cases.map((c) => [c.name, c]));
    assert.deepEqual(byName.get('item-a1')!.asks, [files.find((f) => f.startsWith('page-gate-'))!.replace('.exchange.json', ''), files.find((f) => f.startsWith('get-api-') && f.endsWith('.recording.json'))!.replace('.recording.json', '')]);
    assert.equal(byName.get('list-popular')!.asks.length, 1);
    assert.equal((readAnswer(join(pkg.dir, 'cases'), byName.get('item-a1')!.gives!) as { description?: string }).description, 'About it.', 'answered with what the token unlocked');
    assert.deepEqual(out.ran.find((r) => r.name === 'pages-a1')!.told, [{ url: 'https://www.example.org/report', body: '{"read":"a1"}' }]);
    assert.ok(!site.seen.some((s) => s.path === '/report'));

    // The count is what reached the site, a site page's own requests included.
    assert.equal(out.live, site.seen.length);
    assert.equal(spent(pkg.recordings), out.live);
    assert.deepEqual(out.hosts, ['api.example.org', 'img.example.org', 'www.example.org']);

    // Again: what is recorded is free; a token is earned afresh, and counted.
    const before = site.seen.length;
    const again = await record(pkg, [], { data, prepare: STAND_IN, timeout: 120_000 });
    assert.equal(again.live, site.seen.length - before);
    assert.deepEqual(site.seen.slice(before).map((s) => s.path).sort(), ['/reader', '/token']);
    assert.equal(spent(pkg.recordings), out.live + again.live);

    // Replay from them: offline, with no Electron, every case gives what was recorded.
    const replayed = await withBrowser(async (run) => run(await inputOf(reread(pkg))));
    assert.equal(replayed.failed, undefined);
    for (const ran of replayed.ran) {
      const c = byName.get(ran.name)!;
      assert.deepEqual(caseFaults(c, ran, readAnswer(join(pkg.dir, 'cases'), c.gives!)), [], ran.name);
    }
  });
});

test('a build whose budget is spent is refused before anything starts', SLOW, async () => {
  await withStandIn(async (site, base) => {
    const data = join(base, 'data');
    const pkg = packageIn(base);
    mkdirSync(pkg.recordings, { recursive: true });
    writeFileSync(join(pkg.recordings, 'spent.json'), JSON.stringify({ spent: LIVE_REQUESTS }));
    await assert.rejects(record(pkg, [], { data, prepare: STAND_IN, timeout: 60_000 }), /budget of 500 live requests is spent/);
    await assert.rejects(live(pkg, [], { data, prepare: STAND_IN, timeout: 60_000 }), /budget of 500 live requests is spent/);
    assert.equal(existsSync(data), false, 'no working folder, no profile: nothing started');
    assert.deepEqual(site.seen, []);
  });
});

test('live asks everything afresh: the same shape passes, a changed one fails, and the hosts reached are listed', SLOW, async () => {
  await withStandIn(async (site, base) => {
    const data = join(base, 'data');
    let pkg = packageIn(base);
    writeFileSync(join(pkg.dir, 'cases', 'list-again.json'), JSON.stringify({ call: 'list', args: ['popular'], asks: [] }));
    writeFileSync(join(pkg.dir, 'cases', 'list-latest.json'), JSON.stringify({ call: 'list', args: ['latest'], asks: [] }));
    pkg = reread(pkg);
    await record(pkg, [], { data, prepare: STAND_IN, timeout: 120_000 });
    pkg = reread(pkg);
    // A page asked again until it's ready: each ask is recorded in order, the second as one of its own.
    const polled = pkg.cases.find((c) => c.name === 'list-latest')!.asks;
    assert.deepEqual([polled.length, polled[1], (JSON.parse(readFileSync(join(pkg.recordings, `${polled[1]}.exchange.json`), 'utf8')) as { nth: number }).nth], [2, `${polled[0]}-2`, 2]);
    const recorded = spent(pkg.recordings);

    const before = site.seen.length;
    const same = await live(pkg, [], { data, prepare: STAND_IN, timeout: 120_000 });
    assert.deepEqual(same.record.cases, { 'item-a1': 'same', 'list-again': 'same', 'list-latest': 'same', 'list-popular': 'same', 'page-a1': 'same', 'pages-a1': 'same' });
    // A site page stays open across the run's cases: each page (the reader, and the one that earns the token) loads once.
    assert.equal(site.seen.slice(before).filter((s) => s.path === '/reader').length, 2);
    assert.deepEqual(same.record.hosts, ['api.example.org', 'img.example.org', 'www.example.org']);
    assert.equal(same.live, site.seen.length - before);
    assert.equal(same.record.requests, same.live);
    assert.equal(spent(pkg.recordings), recorded + same.live);
    assert.equal(same.record.points['S5.4'], 'pass');
    assert.deepEqual(same.record.asked, Object.fromEntries(Object.keys(same.record.cases).map((name) => [name, same.record.at])), 'each verdict is kept with when it was given');

    site.state.changed = true;
    const changed = await live(pkg, [], { data, prepare: STAND_IN, timeout: 120_000 });
    assert.match(changed.record.cases['item-a1']!, /now lacks .*description/);
    assert.equal(changed.record.points['S3.15'], 'fail');
  });
});

test('the data folder is kept: a cookie the site set in one run is sent in the next', SLOW, async () => {
  await withStandIn(async (site, base) => {
    const data = join(base, 'data');
    const pkg = packageIn(base);
    await develop(pkg, 'record', pkg.cases.filter((c) => c.name === 'pages-a1'), { data, prepare: STAND_IN, timeout: 120_000 });
    // Recorded afresh, so it is asked again, from the same profile.
    await develop({ ...pkg, recordings: join(base, 'again') }, 'record', pkg.cases.filter((c) => c.name === 'pages-a1'), { data, prepare: STAND_IN, timeout: 120_000 });
    const asked = site.seen.filter((s) => s.path === '/pages/a1');
    assert.equal(asked.length, 2);
    assert.equal(asked[0]!.cookie, null);
    assert.match(asked[1]!.cookie ?? '', /visit=/);
  });
});

test('the sign-in opens the source\'s own page on the runner\'s session and ends when its window closes (kept hidden here)', SLOW, async () => {
  await withStandIn(async (site, base) => {
    const data = join(base, 'data');
    let pkg = packageIn(base, pagedManifest({ auth: { kind: 'window', unlocks: ['adult'], page: 'https://www.example.org/sign-in', cookies: ['example.org'] } }));
    writeFileSync(join(pkg.dir, 'cases', 'item-signed.json'), JSON.stringify({ call: 'item', args: ['a1'], asks: [], signedIn: true }));
    pkg = reread(pkg);
    // With no session, the case that runs signed in waits, as for a key; the rest run (and the site sets a visitor's cookie).
    const o = { data, prepare: STAND_IN, timeout: 120_000 };
    const before = await develop(pkg, 'record', pkg.cases.filter((c) => c.name === 'pages-a1' || c.name === 'item-signed'), o);
    assert.deepEqual(before.waiting, ['item-signed']);
    await assert.rejects(develop(pkg, 'record', pkg.cases.filter((c) => c.name === 'item-signed'), o), /item-signed runs signed in, and the owner hasn't signed in yet/);
    assert.equal(signedInNow(pkg, { data }), false);

    const seen = site.seen.length, used = spent(pkg.recordings);
    await signIn(pkg, { data, prepare: HIDDEN, timeout: 120_000 });
    assert.deepEqual(site.seen.slice(seen).map((s) => s.path), ['/sign-in']);
    assert.equal(spent(pkg.recordings), used, 'signing in spends nothing of the budget');
    // Its session is what the window set, by name alone: the visitor's cookie set before isn't it, nor the advert's
    // counter gone within the day, and no value is written.
    const session = readFileSync(join(data, 'profile', 'source-sessions', 'paged.json'), 'utf8');
    assert.deepEqual(JSON.parse(session), { cookies: [{ domain: 'www.example.org', name: 'signed' }] });
    assert.equal(signedInNow(pkg, { data }), true);
    // What signing in set is the session's: the source's next request carries it, and the signed-in case runs.
    // (Recorded afresh, so it is asked again.)
    // A case that runs signed out runs without it, as without pasted cookies; it is the session's again after the run.
    const now = site.seen.length;
    const after = await develop({ ...pkg, recordings: join(base, 'again') }, 'record', pkg.cases.filter((c) => c.name === 'pages-a1' || c.name === 'item-signed'), o);
    assert.equal(after.waiting, undefined);
    const run = site.seen.slice(now);
    assert.match(run.find((s) => s.path === '/reader')!.cookie ?? '', /signed=/, 'the signed-in case\'s page carried it');
    assert.doesNotMatch(run.find((s) => s.path === '/pages/a1')!.cookie ?? '', /signed=/, 'the signed-out case\'s request did not');
    assert.match(run.find((s) => s.path === '/pages/a1')!.cookie ?? '', /visit=/, 'what isn\'t the sign-in\'s still goes');
    assert.equal(existsSync(join(data, 'profile', 'source-sessions', 'paged.held')), false, 'nothing left held');
    assert.equal(signedInNow(pkg, { data }), true);
    const again = site.seen.length;
    await develop({ ...pkg, recordings: join(base, 'third') }, 'record', pkg.cases.filter((c) => c.name === 'item-signed'), o);
    assert.match(site.seen.slice(again).find((s) => s.path === '/reader')!.cookie ?? '', /signed=/, 'put back for the next run');

    await assert.rejects(signIn(packageIn(join(base, 'none')), { data, prepare: HIDDEN, timeout: 60_000 }), /no sign-in in a window/);
    // A page of the site for the owner to pass what it shows a person first: on the same session, and free.
    const passing = site.seen.length;
    await pass(pkg, 'https://www.example.org/pages/door', { data, prepare: HIDDEN, timeout: 120_000 });
    assert.deepEqual(site.seen.slice(passing).map((s) => s.path), ['/pages/door']);
    assert.equal(spent(pkg.recordings), used);
  });
});

test('a window\'s sign-in carried by a cookie every visitor has, which the manifest names (holds): noted as its value changes, and withheld from the cases that run signed out', SLOW, async () => {
  await withStandIn(async (site, base) => {
    const data = join(base, 'data');
    let pkg = packageIn(base, pagedManifest({ auth: { kind: 'window', unlocks: ['adult'], page: 'https://www.example.org/sign-in?visit', cookies: ['example.org'], holds: ['visit'] } }));
    writeFileSync(join(pkg.dir, 'cases', 'item-signed.json'), JSON.stringify({ call: 'item', args: ['a1'], asks: [], signedIn: true }));
    pkg = reread(pkg);
    const o = { data, prepare: STAND_IN, timeout: 120_000 };
    // A visitor's cookie first; signing in changes its value, and sets the advert's counter.
    await develop(pkg, 'record', pkg.cases.filter((c) => c.name === 'pages-a1'), o);
    await signIn(pkg, { data, prepare: HIDDEN, timeout: 120_000 });
    assert.match(site.seen.find((s) => s.path === '/sign-in?visit')!.cookie ?? '', /visit=/, 'the window opened with the visitor\'s cookie');
    assert.deepEqual(JSON.parse(readFileSync(join(data, 'profile', 'source-sessions', 'paged.json'), 'utf8')), { cookies: [{ domain: 'www.example.org', name: 'visit' }] });
    assert.equal(signedInNow(pkg, { data }), true);
    const now = site.seen.length;
    await develop({ ...pkg, recordings: join(base, 'again') }, 'record', pkg.cases.filter((c) => c.name === 'pages-a1' || c.name === 'item-signed'), o);
    const run = site.seen.slice(now);
    assert.ok(run.find((s) => s.path === '/reader')!.cookie?.includes(`visit=${site.state.member}`), 'the signed-in case\'s page carried the member\'s value');
    assert.ok(!run.find((s) => s.path === '/pages/a1')!.cookie?.includes(site.state.member), 'the signed-out case\'s request did not');
    assert.match(run.find((s) => s.path === '/pages/a1')!.cookie ?? '', /counter=/, 'what doesn\'t carry the sign-in still goes');
    assert.equal(existsSync(join(data, 'profile', 'source-sessions', 'paged.held')), false, 'nothing left held');
    const again = site.seen.length;
    await develop({ ...pkg, recordings: join(base, 'third') }, 'record', pkg.cases.filter((c) => c.name === 'item-signed'), o);
    assert.ok(site.seen.slice(again).find((s) => s.path === '/reader')!.cookie?.includes(`visit=${site.state.member}`), 'put back for the next run');
  });
});

test('a case that needs a host whose site pages pass the site\'s check is left out of the runner\'s run, and the rest run', SLOW, async () => {
  await withStandIn(async (site, base) => {
    const data = join(base, 'data');
    const m = pagedManifest();
    let pkg = packageIn(base, { ...m, pages: m.pages!.map((p) => (p.name === 'gate' ? { ...p, check: true as const } : p)) });
    writeFileSync(join(pkg.dir, 'cases', 'item-a1.json'), JSON.stringify({ ...CASES['item-a1'], asks: [], needs: ['check'] }));
    pkg = reread(pkg);
    const o = { data, prepare: STAND_IN, timeout: 120_000 };
    await assert.rejects(record(pkg, ['item-a1'], o), /item-a1 waits for a host whose site pages pass the site's check \(Shiori Desktop's don't\): it isn't asked in this runner/);
    assert.equal(site.seen.length, 0, 'nothing started');
    const out = await record(pkg, ['item-a1', 'list-popular'], o);
    assert.deepEqual([out.elsewhere, out.ran.map((r) => r.name)], [['item-a1'], ['list-popular']]);
    assert.ok(!site.seen.some((s) => s.path === '/token' || s.host === 'api.example.org'), 'the page behind the check never earned a token');
    assert.deepEqual(reread(pkg).cases.find((c) => c.name === 'item-a1')!.asks, [], 'left as it was');
  });
});

test('a site whose check only a browser\'s own page passes is asked through the browser host: the pass earned in a hidden frame, the check kept nowhere, every request counted', { ...SLOW, skip: !browserHere() && 'no browser here the host can be' }, async () => {
  await withStandIn(async (site, base) => {
    site.state.checked = true;
    const { pages: _pages, ...m } = pagedManifest();
    let pkg = packageIn(base, { ...m, signs: [{ is: 'check', status: 403, text: 'Just checking' }], pages: [{ name: 'site', url: 'https://www.example.org/check', earns: 'session', check: true }] });
    writeFileSync(join(pkg.dir, 'cases', 'pages-a1.json'), JSON.stringify({ ...CASES['pages-a1'], asks: [], needs: ['check'] }));
    pkg = reread(pkg);
    const o = { data: join(base, 'data'), prepare: STAND_IN, timeout: 120_000 };
    const out = await record(pkg, ['pages-a1', 'page-a1'], o);
    pkg = reread(pkg);
    assert.deepEqual([out.elsewhere, out.ran.map((r) => [r.name, r.error])], [undefined, [['page-a1', undefined], ['pages-a1', undefined]]]);
    const asks = pkg.cases.find((c) => c.name === 'pages-a1')!.asks;
    assert.deepEqual([asks.length, out.ran[1]!.pages], [1, 0], 'one recording: the list itself');
    const written = readdirSync(pkg.recordings).map((f) => readFileSync(join(pkg.recordings, f), 'latin1')).join('\n');
    assert.ok(!/Just checking|passed=1/.test(written), 'neither the check nor its pass is kept');
    assert.equal(out.live, site.seen.length);
    assert.equal(spent(pkg.recordings), out.live);
    assert.ok(site.seen.filter((s) => s.host === 'img.example.org').every((s) => !s.cookie));
    // Kept between runs: the next is let straight in.
    const before = site.seen.length;
    const again = await develop({ ...pkg, recordings: join(base, 'again') }, 'record', pkg.cases.filter((c) => c.name === 'pages-a1'), o);
    assert.deepEqual([again.ran[0]!.error, site.seen.slice(before).map((s) => s.path)], [undefined, ['/pages/a1']]);
    // The budget holds for what its pages ask too: with two left, the check's page is the last thing asked (and counted,
    // though it may be dropped on its way, the run ending there).
    const few = join(base, 'few'), then = site.seen.length;
    mkdirSync(few);
    writeFileSync(join(few, 'spent.json'), JSON.stringify({ spent: LIVE_REQUESTS - 2 }));
    const short = await develop({ ...pkg, recordings: few }, 'record', pkg.cases.filter((c) => c.name === 'pages-a1'), { ...o, data: join(base, 'other') });
    assert.match(short.ran[0]!.error?.message ?? '', /budget/);
    const last = site.seen.slice(then).map((s) => s.path);
    assert.deepEqual([last, spent(few)], [['/pages/a1', '/check'].slice(0, Math.max(1, last.length)), LIVE_REQUESTS]);
  });
});

const checkedManifest = (sign: object = {}): Manifest => {
  const { pages: _pages, ...m } = pagedManifest();
  return { ...m, signs: [{ is: 'check', status: 403, text: 'Just checking', ...sign }], pages: [{ name: 'site', url: 'https://www.example.org/check', earns: 'session', check: true }] };
};
const NO_BROWSER = !browserHere() && 'no browser here the host can be';
const hostOf = (site: { port: number }, base: string, manifest: Manifest, reached: string[] = []) => browserHost({ manifest, profile: join(base, 'browser'), allowed: 60, reached: (url) => { reached.push(url); },
  args: browserArgs.map((arg) => arg.replace(/127\.0\.0\.1:\w+/g, `127.0.0.1:${site.port}`)) });

test('a pass is earned in the hidden frame though the site left a service worker in the browser when a person opened it', { ...SLOW, skip: NO_BROWSER }, async () => {
  await withStandIn(async (site, base) => {
    site.state.checked = site.state.helper = true;
    // The site's page opened as a person opens it, its check passed there: a manifest with no page to earn a pass from.
    const { pages: _pages, ...plain } = checkedManifest();
    const reached: string[] = [], person = await hostOf(site, base, plain, reached);
    try {
      // (The check leads on by itself in a moment; the page is then opened again, passed.)
      const opened = () => person.look('https://www.example.org/check', () => new Promise((r) => { setTimeout(r, 1500); }));
      await opened();
      await opened();
      assert.deepEqual(reached, ['https://www.example.org/check', 'https://www.example.org/check'], 'a page opened to be read counts as one request, whatever it loads');
      assert.ok(site.seen.some((s) => s.path === '/helper.js'), 'the page was passed, and left its service worker');
    } finally { await person.close(); }
    const host = await hostOf(site, base, checkedManifest());
    try { assert.deepEqual(await host.pass('site'), { ok: true, value: null }); } finally { await host.close(); }
  });
});

test('a check only a person passes is said at once, with its page and what it calls itself', { ...SLOW, skip: NO_BROWSER }, async () => {
  await withStandIn(async (site, base) => {
    site.state.checked = site.state.asksPerson = true;
    const reached: string[] = [];
    const host = await hostOf(site, base, checkedManifest({ page: '{url}' }), reached);
    try {
      assert.deepEqual(await host.pass('site'), { ok: false, code: 'check', page: 'https://www.example.org/check',
        message: 'the site asks something of a person at https://www.example.org/check ("Just checking")' });
    } finally { await host.close(); }
    assert.ok(reached.filter((url) => url.endsWith('/check')).length <= 2, `asked no more than once: ${reached.join(' ')}`);
  });
});

// The made-up source with its sign-in by a key: whose key it is, from the site's profile; a work's signed link, by the
// account's id.
const KEYED_SOURCE = `import paged from ${posix(join(PAGED_DIR, 'source.ts'))};
import { defineSource } from ${posix(join(import.meta.dirname, '../../lib/index.ts'))};
export default defineSource((h, site) => ({ ...paged(h, site), account: async () => {
  const got = await h.fetch('https://api.example.org/me', { as: 'json', see: [401] });
  return got.status === 401 ? null : { name: got.json.username };
}, archive: async (ref) => {
  const me = await h.fetch('https://api.example.org/me', { as: 'json', see: [401] });
  return { url: (await h.fetch('https://api.example.org/users/' + me.json.id + '/archive/' + ref, { as: 'json' })).json.url };
} }));
`;
const keyedManifest = () => pagedManifest({ settings: [{ id: 'key', name: 'API key', kind: 'secret' }],
  auth: { kind: 'key', unlocks: ['archive'], key: { setting: 'key', header: 'authorization', format: 'Key {key}', on: ['api.example.org'] } } });

test('the owner\'s key: entered in its window, kept encrypted, handed only to the cases that run signed in, and written nowhere, nor the account\'s name', SLOW, async () => {
  await withStandIn(async (site, base) => {
    const data = join(base, 'data');
    const o = { data, prepare: STAND_IN, timeout: 120_000 };
    let pkg = packageIn(base, keyedManifest(), KEYED_SOURCE);
    writeFileSync(join(pkg.dir, 'cases', 'account-signed-out.json'), JSON.stringify({ call: 'account', args: [], asks: [] }));
    writeFileSync(join(pkg.dir, 'cases', 'account.json'), JSON.stringify({ call: 'account', args: [], asks: [], signedIn: true }));
    writeFileSync(join(pkg.dir, 'cases', 'archive-a1.json'), JSON.stringify({ call: 'archive', args: ['a1'], asks: [], signedIn: true }));
    pkg = reread(pkg);

    // With no key, the cases that run signed in wait, and the rest run.
    const before = await record(pkg, [], o);
    assert.deepEqual(before.waiting, ['account', 'archive-a1']);
    assert.ok(before.ran.every((r) => !r.error));
    assert.ok(!before.ran.some((r) => r.name === 'account'));
    await assert.rejects(record(pkg, ['account'], o), /account runs signed in, and the owner hasn't entered the key yet/);
    assert.equal(keyKept(pkg, { data }), false);

    // The owner enters it (here a hidden window types a made-up one and presses Keep). It's kept, never in plain text.
    assert.deepEqual(await signIn(pkg, { ...o, prepare: KEYED }), { kept: true });
    assert.equal(keyKept(pkg, { data }), true);
    const profile = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? profile(join(dir, e.name)) : [join(dir, e.name)]));
    assert.ok(profile(join(data, 'profile', 'source-keys')).length === 1);
    assert.ok(profile(join(data, 'profile', 'source-keys')).every((file) => !readFileSync(file, 'latin1').includes(MADE_UP_KEY)));

    // Recorded: the profile asked with the key is another request than the one without, and its answer names no one.
    const seenBefore = site.seen.length;
    const signed = await record(reread(pkg), ['account'], o);
    pkg = reread(pkg);
    assert.equal(signed.waiting, undefined);
    assert.deepEqual(site.seen.slice(seenBefore).filter((s) => s.path === '/me').map((s) => s.key), [`Key ${MADE_UP_KEY}`]);
    assert.deepEqual(readAnswer(join(pkg.dir, 'cases'), pkg.cases.find((c) => c.name === 'account')!.gives!), { name: ACCOUNT });
    assert.deepEqual(readAnswer(join(pkg.dir, 'cases'), pkg.cases.find((c) => c.name === 'account-signed-out')!.gives!), null);
    const files = readdirSync(pkg.recordings);
    const kept = files.filter((f) => f.endsWith('.recording.json')).map((f) => JSON.parse(readFileSync(join(pkg.recordings, f), 'utf8')) as { request: { url: string; headers: Record<string, string> }; signedIn?: true });
    const me = kept.filter((r) => r.request.url.endsWith('/me'));
    assert.deepEqual(me.map((r) => [r.request.headers.authorization ?? null, r.signedIn ?? null]).sort(), [[null, null], ['Key <key>', true]]);
    const written = [...files.map((f) => join(pkg.recordings, f)), ...readdirSync(join(pkg.dir, 'cases')).map((f) => join(pkg.dir, 'cases', f))].map((f) => readFileSync(f, 'latin1')).join('\n');
    assert.ok(!written.includes(MADE_UP_KEY), 'the key is written nowhere');
    assert.ok(!written.includes('Made Up Person'), 'nor the account\'s name');
    assert.ok(written.includes(`"${ACCOUNT} reads here."`), 'which stands in where the site said it');

    // A signed-in case asks whose account it is first, afresh: the account's id goes out as itself, and its id, its
    // slug and the link's signature are written, and handed on, as their stand-ins.
    const seenArchive = site.seen.length;
    await record(reread(pkg), ['archive-a1'], o);
    pkg = reread(pkg);
    assert.deepEqual(site.seen.slice(seenArchive).filter((s) => s.host === 'api.example.org').map((s) => s.path), ['/me', '/users/48213/archive/a1']);
    const archive = pkg.cases.find((c) => c.name === 'archive-a1')!;
    assert.match((readAnswer(join(pkg.dir, 'cases'), archive.gives!) as { url: string }).url, /^https:\/\/img\.example\.org\/archive\/a1\.zip\?u=100000001&sig=sig-[0-9a-f]{8}&expires=1893456000$/);
    const all = [...readdirSync(pkg.recordings).map((f) => join(pkg.recordings, f)), ...readdirSync(join(pkg.dir, 'cases')).map((f) => join(pkg.dir, 'cases', f))].map((f) => readFileSync(f, 'latin1')).join('\n');
    for (const value of ['48213', 'made-up-person', '5f3a9c1e7b2d0a4c', 'Made Up Person']) assert.ok(!all.includes(value), `${value} is written nowhere`);
    assert.ok(all.includes('/users/100000001/archive/a1'), 'the request as the source asked it, from what it was handed');

    // Live: the key goes with the case that runs signed in, and with no other.
    const asked = site.seen.length;
    const ran = await live(pkg, [], o);
    assert.deepEqual(ran.waiting, []);
    assert.deepEqual(ran.record.cases.account, 'same');
    const sent = site.seen.slice(asked).filter((s) => s.host === 'api.example.org');
    assert.deepEqual(sent.filter((s) => s.path === '/me').map((s) => s.key).sort(), [`Key ${MADE_UP_KEY}`, `Key ${MADE_UP_KEY}`, null]);
    assert.ok(sent.filter((s) => s.path !== '/me' && !s.path.startsWith('/users/')).every((s) => s.key === null), 'the item asked with no key');

    // Replay: offline, the signed-in case is handed the key as its recordings have it, and finds its own.
    const replayed = await withBrowser(async (run) => run(await inputOf(pkg)));
    for (const one of replayed.ran) {
      const c = pkg.cases.find((x) => x.name === one.name)!;
      assert.deepEqual(caseFaults(c, one, readAnswer(join(pkg.dir, 'cases'), c.gives!)), [], one.name);
    }

    // Signed out, the key is gone, and the case waits again.
    assert.equal(await signOut(pkg, { data }), true);
    assert.equal(keyKept(pkg, { data }), false);
    assert.equal(await signOut(pkg, { data }), false);
    assert.deepEqual((await record(pkg, [], o)).waiting, ['account', 'archive-a1']);
  });
});

// The made-up source with its sign-in by pasting its site's cookies: whose they are, from a page of the site that says
// its member's number and more.
const PASTED_SOURCE = `import paged from ${posix(join(PAGED_DIR, 'source.ts'))};
import { defineSource } from ${posix(join(import.meta.dirname, '../../lib/index.ts'))};
export default defineSource((h, site) => ({ ...paged(h, site), account: async () => {
  const got = await h.fetch('https://www.example.org/whoami', { as: 'json' });
  return got.json.member ? { name: got.json.name } : null;
} }));
`;

test('the owner\'s pasted cookies: kept encrypted, set on the runner\'s session for the cases that run signed in and carried by their requests (and by no other case\'s), written nowhere as themselves, standing in wherever a run meets them, and removed by signing out', SLOW, async () => {
  await withStandIn(async (site, base) => {
    const data = join(base, 'data');
    const o = { data, prepare: STAND_IN, timeout: 120_000 };
    const { member, pass } = MADE_UP_COOKIES;
    let pkg = packageIn(base, pagedManifest({ auth: { kind: 'cookies', unlocks: ['adult'], cookies: ['www.example.org'], asks: ['member', 'pass'] } }), PASTED_SOURCE);
    writeFileSync(join(pkg.dir, 'cases', 'account.json'), JSON.stringify({ call: 'account', args: [], asks: [], signedIn: true }));
    writeFileSync(join(pkg.dir, 'cases', 'account-signed-out.json'), JSON.stringify({ call: 'account', args: [], asks: [] }));
    pkg = reread(pkg);

    // Not yet pasted: the case that runs signed in waits; the one that runs signed out is recorded so.
    await assert.rejects(record(pkg, ['account'], o), /account runs signed in, and the owner hasn't signed in yet/);
    assert.equal(signedInNow(pkg, { data }), false);
    await record(pkg, ['account-signed-out'], o);
    pkg = reread(pkg);
    assert.equal(readAnswer(join(pkg.dir, 'cases'), pkg.cases.find((c) => c.name === 'account-signed-out')!.gives!), null);

    // The owner pastes them (here a hidden window types made-up ones and presses Keep). They're kept encrypted, as a
    // key is; nothing in the profile holds a value as itself, the session's cookie store included.
    const used = spent(pkg.recordings);
    assert.deepEqual(await signIn(pkg, { ...o, prepare: PASTE }), { kept: true });
    assert.equal(spent(pkg.recordings), used, 'pasting asks nothing of the site');
    assert.deepEqual(readdirSync(join(data, 'profile', 'source-cookies')), ['paged.cookies']);
    assert.equal(existsSync(join(data, 'profile', 'source-sessions', 'paged.json')), false);
    assert.equal(signedInNow(pkg, { data }), true);
    const everything = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? everything(join(dir, e.name)) : [join(dir, e.name)]));
    const holdingThem = () => everything(join(data, 'profile')).filter((file) => [member, pass].some((value) => readFileSync(file, 'latin1').includes(value)));
    assert.deepEqual(holdingThem(), [], 'the profile holds them encrypted');

    // Recorded: the request carried them; the site's answer, and the case's, hold only their stand-ins.
    const seen = site.seen.length;
    assert.equal((await record(pkg, [], o)).waiting, undefined);
    pkg = reread(pkg);
    const asked = site.seen.slice(seen).filter((s) => s.path === '/whoami');
    assert.ok(asked.length && asked.every((s) => s.cookie?.includes(`member=${member}`) && s.cookie.includes(`pass=${pass}`)), 'sent as the site\'s own cookies');
    const written = [...everything(pkg.recordings), ...everything(join(pkg.dir, 'cases'))].map((f) => readFileSync(f, 'latin1')).join('\n');
    for (const value of [member, pass]) assert.ok(!written.includes(value), `${value} is written nowhere`);
    assert.ok(written.includes(`"said":"member 100000001, pass ${SESSION}"`), 'its stand-ins where the site said them');
    assert.deepEqual(readAnswer(join(pkg.dir, 'cases'), pkg.cases.find((c) => c.name === 'account')!.gives!), { name: ACCOUNT });
    // The same request asked signed in is another than signed out: both are kept, and the signed-out case keeps its own.
    const [whoOut, whoIn] = ['account-signed-out', 'account'].map((name) => pkg.cases.find((c) => c.name === name)!.asks);
    assert.equal(whoOut!.length, 1);
    assert.notDeepEqual(whoIn, whoOut);
    assert.equal(readAnswer(join(pkg.dir, 'cases'), pkg.cases.find((c) => c.name === 'account-signed-out')!.gives!), null);

    // Live, the same; what it writes holds neither. Replay finds its own. The case that runs signed out runs without
    // them, as it would without a key, so it's the same as recorded before pasting.
    const live0 = site.seen.length;
    const ran = await live(pkg, [], o);
    assert.equal(ran.record.cases.account, 'same');
    assert.equal(ran.record.cases['account-signed-out'], 'same');
    assert.deepEqual(site.seen.slice(live0).filter((s) => s.path === '/whoami').map((s) => !!s.cookie?.includes(`member=${member}`)).sort(), [false, true]);
    assert.ok(!readFileSync(join(pkg.dir, 'live.json'), 'latin1').includes(pass));
    assert.deepEqual(holdingThem(), [], 'nor after its runs');

    // A page opened to be read is what a visitor sees, but for a case that says it is an account's.
    const looks = site.seen.length, address = `${pkg.manifest.home.replace(/\/$/, '')}/whoami`;
    await lookAt(pkg, [{ name: 'visitor', address }, { name: 'member', address, signedIn: true }], WHOLE, o);
    assert.deepEqual(site.seen.slice(looks).filter((s) => s.path === '/whoami').map((s) => !!s.cookie?.includes(`member=${member}`)), [false, true]);
    const replayed = await withBrowser(async (run) => run(await inputOf(pkg)));
    for (const one of replayed.ran) {
      const c = pkg.cases.find((x) => x.name === one.name)!;
      assert.deepEqual(caseFaults(c, one, readAnswer(join(pkg.dir, 'cases'), c.gives!)), [], one.name);
    }

    // Signed out: what was pasted is removed, the case waits again, and the site's pages are asked without them.
    assert.equal(await signOut(pkg, { data }), true);
    assert.deepEqual(readdirSync(join(data, 'profile', 'source-cookies')), []);
    assert.equal(signedInNow(pkg, { data }), false);
    assert.equal(await signOut(pkg, { data }), false);
    const after = site.seen.length;
    await develop({ ...pkg, recordings: join(base, 'again') }, 'record', pkg.cases.filter((c) => c.name === 'pages-a1'), o);
    assert.ok(site.seen.slice(after).every((s) => !s.cookie?.includes('member=')));
  });
});

test('a run that goes past its time is stopped with every process it started', SLOW, async () => {
  await withStandIn(async (site, base) => {
    const data = join(base, 'data');
    const pkg = packageIn(base);
    const stuck = { name: 'pages-never', call: 'pages' as const, args: ['never'], asks: [] };
    await assert.rejects(develop(pkg, 'record', [stuck], { data, prepare: STAND_IN, timeout: 6_000 }), /ran past 6 s and was stopped/);
    assert.ok(site.seen.some((s) => s.path === '/pages/never'), 'it was stopped mid-request');
    // The processes Electron started name the profile in the data folder on their command lines.
    assert.deepEqual(processesNaming(base), []);
  });
});

test('a run whose tools are killed outright ends by itself', SLOW, async () => {
  await withStandIn(async (site, base) => {
    const pkg = packageIn(base);
    const stuck = { name: 'pages-never', call: 'pages', args: ['never'], asks: [] };
    const script = `import { develop } from ${JSON.stringify(pathToFileURL(join(import.meta.dirname, '../runner/start.ts')).href)};
      await develop(${JSON.stringify({ ...pkg, cases: [] })}, 'record', [${JSON.stringify(stuck)}], { data: ${posix(join(base, 'data'))}, prepare: ${posix(STAND_IN)} });`;
    const tools = spawn(process.execPath, ['--input-type=module', '-e', script], { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
    let said = '';
    for (const stream of [tools.stdout, tools.stderr]) stream.on('data', (chunk: Buffer) => { said += chunk; });
    try {
      for (let i = 0; i < 300 && tools.exitCode === null && !site.seen.some((s) => s.path === '/pages/never'); i++) await new Promise((r) => setTimeout(r, 100));
      assert.ok(site.seen.some((s) => s.path === '/pages/never'), `it got as far as the site:\n${said}`);
      assert.notDeepEqual(processesNaming(base), []);
      tools.kill('SIGKILL');
      for (let i = 0; i < 100 && processesNaming(base).length; i++) await new Promise((r) => setTimeout(r, 200));
      assert.deepEqual(processesNaming(base), []);
    } finally {
      if (tools.exitCode === null) tools.kill('SIGKILL');
    }
  });
});

// The ids of processes whose command line names `text`, but this test's own query.
function processesNaming(text: string): number[] {
  const found = process.platform === 'win32'
    ? spawnSync('powershell', ['-NoProfile', '-Command', `Get-CimInstance Win32_Process | Where-Object { $_.ProcessId -ne $PID -and $_.CommandLine -like '*${text.replace(/'/g, "''")}*' } | ForEach-Object { $_.ProcessId }`], { encoding: 'utf8', windowsHide: true }).stdout
    : spawnSync('pgrep', ['-f', text], { encoding: 'utf8' }).stdout;
  return found.split(/\s+/).filter(Boolean).map(Number).filter((pid) => pid !== process.pid);
}

test('a sign-in in a window is known by the cookies it set, by name alone, still in the profile and unexpired', async () => {
  const profile = mkdtempSync(join(tmpdir(), 'sources-session-'));
  try {
    const { DatabaseSync } = await import('node:sqlite');
    mkdirSync(join(profile, 'Partitions', 'sources', 'Network'), { recursive: true });
    const db = new DatabaseSync(join(profile, 'Partitions', 'sources', 'Network', 'Cookies'));
    db.exec('CREATE TABLE cookies (host_key TEXT, name TEXT, value TEXT, has_expires INTEGER, expires_utc INTEGER)');
    const at = (ms: number) => BigInt(ms + 11_644_473_600_000) * 1000n;
    const now = Date.UTC(2026, 11, 12);
    const put = db.prepare('INSERT INTO cookies VALUES (?, ?, ?, ?, ?)');
    put.run('.example.org', 'member', 'made-up-1', 1, at(now + 86_400_000));
    put.run('www.example.org', 'visit', 'made-up-2', 1, at(now + 86_400_000));
    put.run('.example.org', 'pass', 'made-up-3', 1, at(now - 1000));
    db.close();
    assert.equal(sessionKept(profile, 'paged', now), false, 'no sign-in yet');
    // As the window saw them: a digest of each value, and its expiry (seconds).
    const cookie = (domain: string, name: string, digest: string, expires = now / 1000 + 30 * 86_400) => ({ domain, name, digest, expires });
    const visit = cookie('www.example.org', 'visit', 'v1');
    keepSession(profile, 'paged', [visit], [visit, cookie('.example.org', 'member', 'm1'), cookie('.example.org', 'counter', 'c1', now / 1000 + 600)], { now: now / 1000 });
    assert.deepEqual(sessionNames(profile, 'paged'), [{ domain: '.example.org', name: 'member' }], 'what the window set to last: not the visitor\'s cookie before it, nor one gone within the day');
    assert.equal(readFileSync(join(profile, 'source-sessions', 'paged.json'), 'utf8').includes('made-up'), false, 'no value is written');
    assert.equal(sessionKept(profile, 'paged', now), true, 'what the window set is there');
    keepSession(profile, 'paged', [visit], [{ ...visit, digest: 'v2' }], { holds: ['visit'], now: now / 1000 });
    assert.deepEqual(sessionNames(profile, 'paged'), [{ domain: 'www.example.org', name: 'visit' }], 'the cookie the manifest names, there before and changed');
    keepSession(profile, 'paged', [], [cookie('.example.org', 'member', 'm1'), cookie('.example.org', 'pass', 'p1')], { now: now / 1000 });
    assert.equal(sessionKept(profile, 'paged', now), false, 'one of them has expired');
    keepSession(profile, 'paged', [], []);
    assert.equal(existsSync(join(profile, 'source-sessions', 'paged.json')), false, 'a window closed with nothing set keeps no session');
  } finally { rmSync(profile, { recursive: true, force: true }); }
});

test('the runner\'s data folder is the user\'s, shared by every checkout, and held by one run at a time', async () => {
  assert.equal(DATA.startsWith(join(import.meta.dirname, '../..')), false, 'it is outside the checkout');
  assert.equal(DATA, join(LOCAL, 'runner'));
  const data = mkdtempSync(join(tmpdir(), 'sources-held-'));
  const lock = join(data, 'in-use.json');
  try {
    const held = await holding({ data }, () => JSON.parse(readFileSync(lock, 'utf8')) as { pid: number; checkout: string });
    assert.equal(held.pid, process.pid, 'the run that holds it is named');
    assert.equal(existsSync(lock), false, 'and lets go when it ends');
    await assert.rejects(holding({ data }, () => { throw new Error('its own failure'); }), /its own failure/);
    assert.equal(existsSync(lock), false, 'however it ends');

    // Another run, from another checkout, still going: this one is refused, and told which.
    const other = spawn(process.execPath, ['-e', 'setTimeout(() => {}, 60000)'], { stdio: 'ignore' });
    try {
      writeFileSync(lock, JSON.stringify({ pid: other.pid, checkout: 'C:/elsewhere', since: '2026-12-12T00:00:00.000Z' }));
      let ran = false;
      await assert.rejects(holding({ data }, () => { ran = true; }), new RegExp(`another run holds the runner's data folder .*process ${other.pid}, from C:/elsewhere`));
      assert.equal(ran, false);
      assert.equal((JSON.parse(readFileSync(lock, 'utf8')) as { pid: number }).pid, other.pid, 'its hold stays');
    } finally { other.kill(); }
    await new Promise((done) => other.once('exit', done));

    // A hold left by a run whose process is gone is taken over.
    assert.equal(await holding({ data }, () => 'ran'), 'ran');
    assert.equal(existsSync(lock), false);
  } finally { rmSync(data, { recursive: true, force: true }); }
});

test('a recording never makes the source\'s own fault a case\'s expected failure', () => {
  assert.equal(ownFault({ code: 'changed', message: 'Cannot read properties of undefined (reading \'title\')' }), true, 'its own code threw');
  assert.equal(ownFault({ code: 'changed', message: 'item.title is needed' }), true, 'its answer didn\'t fit the model');
  assert.equal(ownFault({ code: 'changed', message: 'the answer is not JSON', status: 200 }), false, 'a site\'s answer it can\'t read is written');
  assert.equal(ownFault({ code: 'not-found', message: 'the site says it was removed' }), false, 'a code it gave itself, from what the site said, is written');
  assert.equal(ownFault({ code: 'check', message: 'the site answered 403', status: 403 }), false);
});

test('a request the gate gave up on, slow to come, is no part of what the case asked: the try after it is', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'sources-recorder-'));
  try {
    const ask = { method: 'GET' as const, url: 'https://api.example.org/slow', headers: {} };
    let release!: () => void;
    const slow = new Promise<void>((done) => { release = done; });
    const real = (channel: string) => async () => (channel === 'sources:send' ? (await slow, { status: 200, url: ask.url, headers: { 'content-type': 'application/json' } }) : { bytes: new Uint8Array(Buffer.from('{}')).buffer });
    const rec = recorder({ mode: 'record', dir, pictures: join(dir, 'pictures'), manifest: pagedManifest(), real });
    rec.begin();
    const first = rec.handlers['sources:send']!({} as never, 'paged', ask, 1);
    await rec.handlers['sources:stop']!({} as never, 1);
    const second = rec.handlers['sources:send']!({} as never, 'paged', ask, 2);
    release();
    await Promise.all([first, second]);
    await rec.handlers['sources:stop']!({} as never, 2);
    assert.deepEqual(rec.end().asks, [nameOf(ask)]);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('record keeps a case\'s asks in the order the source asked, where a recorded answer comes back before one still out to the site', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'sources-recorder-'));
  try {
    const manifest = pagedManifest();
    const url = (path: string) => `https://api.example.org/${path}`;
    const asked = (path: string) => ({ method: 'GET' as const, url: url(path), headers: {} });
    writeRecording(dir, join(dir, 'pictures'), asked('kept'), { status: 200, url: url('kept'), headers: { 'content-type': 'application/json' }, bytes: Buffer.from('{}') }, keptHeaders(manifest, url('kept')));
    // The site answers slowly; the second request fails there, and is in no `asks`.
    let release!: () => void;
    const slow = new Promise<void>((done) => { release = done; });
    const real = (channel: string) => async (_event: unknown, ...args: any[]) => {
      const sent = args[1] as { url: string };
      if (channel === 'sources:send') { await slow; if (sent.url.endsWith('down')) throw new Error('refused'); return { status: 200, url: sent.url, headers: { 'content-type': 'application/json' } }; }
      return { bytes: new Uint8Array(Buffer.from('{"fresh":true}')).buffer };
    };
    const rec = recorder({ mode: 'record', dir, pictures: join(dir, 'pictures'), manifest, real });
    const send = rec.handlers['sources:send']!;
    rec.begin();
    const fresh = send({} as never, 'paged', asked('fresh'), 1);
    const down = (send({} as never, 'paged', asked('down'), 2) as Promise<unknown>).catch(() => 'failed');
    const kept = await send({} as never, 'paged', asked('kept'), 3) as { status: number };
    release();
    await Promise.all([fresh, down]);
    assert.equal(kept.status, 200);
    assert.deepEqual(rec.end().asks, [nameOf(asked('fresh')), nameOf(asked('kept'))], 'the order asked, not the order answered');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('the site\'s check, where a page of the source\'s earns its pass, is handed on and recorded nowhere: the answer to the retry is', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'sources-recorder-'));
  try {
    const url = 'https://www.example.org/list';
    let sent = 0;
    const real = (channel: string) => async (_event: unknown, ...args: any[]) => {
      if (channel === 'sources:send') { sent++; return { status: 200, url: (args[1] as { url: string }).url, headers: { 'content-type': 'text/html' } }; }
      return { bytes: new Uint8Array(Buffer.from(sent % 2 ? '<p>Not a bot? You ask from 192.0.2.44' : '<p>the list')).buffer };
    };
    const ask = { method: 'GET', url, headers: {}, session: true, as: 'browser', cache: false };
    const run = async (mode: 'record' | 'live', manifest: Manifest) => {
      const rec = recorder({ mode, dir, pictures: join(dir, 'pictures'), manifest, real });
      const got: string[] = [];
      rec.begin();
      for (const nth of [1, 2]) {
        await rec.handlers['sources:send']!({} as never, 'paged', ask, nth);
        got.push(Buffer.from((await rec.handlers['sources:read']!({} as never, nth, 1 << 20) as { bytes: ArrayBuffer }).bytes).toString());
      }
      return { asks: rec.end().asks.length, got, files: readdirSync(dir).filter((f) => /^get-/.test(f)).map((f) => readFileSync(join(dir, f), 'utf8')).join('\n') };
    };
    const signs = [{ is: 'check' as const, text: 'not a bot' }];
    const passing = pagedManifest({ signs, pages: [{ name: 'door', url: 'https://www.example.org/', earns: 'session' }] });
    for (const mode of ['live', 'record'] as const) {
      const { asks, got, files } = await run(mode, passing);
      assert.deepEqual([asks, got], [1, ['<p>Not a bot? You ask from 192.0.2.44', '<p>the list']], mode);
      assert.ok(!files.includes('192.0.2.44'));
      assert.equal(files.includes('the list'), mode === 'record');
    }
    assert.equal(sent, 4);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('the site\'s word to slow down is handed on and recorded nowhere: the case asks again the next time', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'sources-recorder-'));
  try {
    const url = 'https://api.example.org/list';
    let sent = 0;
    const real = (channel: string) => async (): Promise<unknown> => (channel === 'sources:send'
      ? { status: ++sent === 1 ? 429 : 200, url, headers: { 'content-type': 'application/json', 'retry-after': '60' } } : { bytes: new Uint8Array(Buffer.from('{}')).buffer });
    const run = async () => {
      const rec = recorder({ mode: 'record', dir, pictures: join(dir, 'pictures'), manifest: pagedManifest(), real });
      rec.begin();
      const { status } = await rec.handlers['sources:send']!({} as never, 'paged', { method: 'GET', url, headers: {} }, 1) as { status: number };
      return [status, rec.end().asks.length];
    };
    assert.deepEqual([await run(), await run(), await run(), sent], [[429, 0], [200, 1], [200, 1], 2]);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('record keeps a request made signed in by the session apart from the same one signed out: a signed-in case is never answered from a signed-out recording, nor a signed-out one from its', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'sources-recorder-'));
  try {
    const url = 'https://www.example.org/whoami';
    let sent = 0;
    const real = (channel: string) => async (_event: unknown, ...args: any[]) => {
      if (channel === 'sources:send') { sent++; return { status: 200, url: (args[1] as { url: string }).url, headers: { 'content-type': 'application/json' } }; }
      return { bytes: new Uint8Array(Buffer.from(`{"asked":${sent}}`)).buffer };
    };
    const ask = { method: 'GET', url, headers: {}, session: true, as: 'browser', cache: false };
    const recordAs = async (manifest: Manifest, signedIn: boolean) => {
      const rec = recorder({ mode: 'record', dir, pictures: join(dir, 'pictures'), manifest, real });
      rec.begin(signedIn);
      await rec.handlers['sources:send']!({} as never, 'paged', ask, 1);
      await rec.handlers['sources:read']!({} as never, 1, 1 << 20);
      return rec.end().asks;
    };
    const pasted = pagedManifest({ auth: { kind: 'cookies', unlocks: ['adult'], cookies: ['www.example.org'], asks: ['member'] } });
    const out = await recordAs(pasted, false);
    const signed = await recordAs(pasted, true);
    assert.equal(sent, 2, 'signed in, it was asked of the site, though recorded signed out');
    assert.notDeepEqual(signed, out);
    assert.deepEqual([await recordAs(pasted, false), await recordAs(pasted, true), sent], [out, signed, 2], 'each then answered from its own');
    const kept = (name: string) => JSON.parse(readFileSync(join(dir, `${name}.recording.json`), 'utf8')) as { signedIn?: true; request: { headers: Record<string, string> } };
    assert.deepEqual([kept(out[0]!).signedIn, kept(signed[0]!).signedIn, kept(signed[0]!).request.headers.cookie], [undefined, true, '<session>']);
    assert.equal(readFileSync(join(dir, `${out[0]}.json`), 'utf8'), '{"asked":1}', 'the signed-out answer stays as it was');
    // In a window, the same; by a key, a request the key doesn't go with is the same signed in or out.
    const windowed = pagedManifest({ auth: { kind: 'window', unlocks: ['adult'], page: 'https://www.example.org/sign-in', cookies: ['example.org'] } });
    assert.deepEqual([await recordAs(windowed, false), await recordAs(windowed, true), sent], [out, signed, 2]);
    const keyed = pagedManifest({ settings: [{ id: 'key', name: 'API key', kind: 'secret' }], auth: { kind: 'key', unlocks: ['archive'], key: { setting: 'key', header: 'authorization', format: 'Key {key}', on: ['api.example.org'] } } });
    assert.deepEqual([await recordAs(keyed, true), sent], [out, 2]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('in a live run too, the session\'s own values stand in: in what the source is handed, its answer, the words it failed with, its reports and what the page said; and go out as themselves', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'sources-recorder-'));
  try {
    const out: string[] = [];
    const real = (channel: string) => async (_event: unknown, ...args: any[]) => {
      if (channel === 'sources:send') { out.push((args[1] as { url: string }).url); return { status: 200, url: (args[1] as { url: string }).url, headers: { 'content-type': 'application/json' } }; }
      return { bytes: new Uint8Array(Buffer.from('{"member":"73519","said":"pass made-up-pass-0123abcd"}')).buffer };
    };
    const rec = recorder({ mode: 'live', dir, pictures: join(dir, 'pictures'), manifest: pagedManifest(), real, session: ['73519', 'made-up-pass-0123abcd'] });
    rec.begin(true);
    const ask = { method: 'GET', headers: {}, session: true, as: 'browser', cache: false };
    await rec.handlers['sources:send']!({} as never, 'paged', { ...ask, url: 'https://www.example.org/whoami' }, 1);
    const body = await rec.handlers['sources:read']!({} as never, 1, 1 << 20) as { bytes: ArrayBuffer };
    assert.equal(Buffer.from(body.bytes).toString(), `{"member":"100000001","said":"pass ${SESSION}"}`, 'handed on as its stand-ins');
    await rec.handlers['sources:send']!({} as never, 'paged', { ...ask, url: 'https://www.example.org/u/100000001' }, 2);
    assert.deepEqual(out, ['https://www.example.org/whoami', 'https://www.example.org/u/73519'], 'and goes out as itself');
    const ended = rec.end({ name: 'made-up-pass-0123abcd' }, { code: 'changed', message: 'no 73519 here' });
    assert.deepEqual([ended.value, ended.error], [{ name: SESSION }, { code: 'changed', message: 'no 100000001 here' }]);
    assert.equal(rec.scrubbed('said made-up-pass-0123abcd'), `said ${SESSION}`);
    assert.deepEqual(readdirSync(dir), [], 'a live run writes nothing');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('record stands in for a pass in the path a signed-in request is redirected to: in the redirect, the request that follows it and what that was answered; the site is asked the pass itself, and nothing written holds it', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'sources-recorder-'));
  try {
    const pass = 'Zx9-madeUpPass_0123456789abcdefGHIJ';
    const out: string[] = [];
    const real = (channel: string) => async (_event: unknown, ...args: any[]) => {
      if (channel === 'sources:read') return { bytes: new Uint8Array(Buffer.from(out.length === 1 ? '' : `P (${pass})`)).buffer };
      const url = (args[1] as { url: string }).url;
      out.push(url);
      return url.endsWith('/zip/a1')
        ? { status: 303, url, headers: { location: `https://dl.example.org/zip/${pass}` } }
        : { status: 206, url, headers: { 'content-type': 'application/zip' } };
    };
    const manifest = pagedManifest({ auth: { kind: 'window', unlocks: ['archive'], page: 'https://www.example.org/sign-in', cookies: ['example.org'] } });
    const rec = recorder({ mode: 'record', dir, pictures: join(dir, 'pictures'), manifest, real });
    rec.begin(true);
    const ask = { method: 'GET', headers: { range: 'bytes=0-0' }, session: true, as: 'browser', cache: false };
    const moved = await rec.handlers['sources:send']!({} as never, 'paged', { ...ask, url: 'https://www.example.org/zip/a1' }, 1) as { headers: Record<string, string> };
    await rec.handlers['sources:read']!({} as never, 1, 1 << 20);
    assert.match(moved.headers.location!, /^https:\/\/dl\.example\.org\/zip\/pass-[0-9a-f]{8}$/, 'handed on as its stand-in');
    await rec.handlers['sources:send']!({} as never, 'paged', { ...ask, url: moved.headers.location!, session: false }, 2);
    await rec.handlers['sources:read']!({} as never, 2, 1 << 20);
    assert.deepEqual(out, ['https://www.example.org/zip/a1', `https://dl.example.org/zip/${pass}`], 'the redirect is followed to the pass itself');
    const ended = rec.end({ url: `https://dl.example.org/zip/${pass}` });
    assert.deepEqual(ended.value, { url: moved.headers.location! });
    assert.equal(ended.asks.length, 2);
    const written = readdirSync(dir).map((f) => f + readFileSync(join(dir, f), 'utf8')).join('\n');
    assert.ok(!written.includes(pass), 'no file holds the pass');
    assert.match(written, /dl\.example\.org\/zip\/pass-[0-9a-f]{8}/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('a recording keeps the headers its request went out with, and what the host attached as placeholders, never the key itself', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'sources-recorder-'));
  try {
    const settings = [{ id: 'key', name: 'Key', kind: 'secret' as const }];
    const real = (channel: string) => async (_event: unknown, ...args: any[]) => (channel === 'sources:send'
      ? { status: 200, url: (args[1] as { url: string }).url, headers: { 'content-type': 'application/json' } }
      : { bytes: new Uint8Array(Buffer.from('{}')).buffer });
    const sent = (manifest: Manifest, asked: Record<string, unknown>) => {
      const rec = recorder({ mode: 'record', dir, pictures: join(dir, 'pictures'), manifest, real });
      rec.begin();
      return (rec.handlers['sources:send']!({} as never, 'paged', { method: 'GET', headers: {}, session: false, as: 'browser', cache: false, ...asked }, 1) as Promise<unknown>).then(() => rec.end().asks[0]!);
    };
    const written = (name: string) => JSON.parse(readFileSync(join(dir, `${name}.recording.json`), 'utf8')) as { request: { url: string; headers: Record<string, string> } };

    const byHeader = pagedManifest({ settings, auth: { kind: 'key', unlocks: ['limits'], key: { setting: 'key', header: 'authorization', format: 'Key {key}', on: ['api.example.org'] }, pace: { interval: 100, basis: { from: 'published', url: 'https://www.example.org/limits' } } } });
    const api = await sent(byHeader, { url: 'https://api.example.org/me', headers: { accept: 'application/json', authorization: 'Key s3cret-key' }, as: 'client' });
    assert.deepEqual(written(api).request.headers, { accept: 'application/json', authorization: 'Key <key>', 'user-agent': '<client>' });
    const www = await sent(byHeader, { url: 'https://www.example.org/title/a1', session: true, referer: 'https://www.example.org/' });
    assert.deepEqual(written(www).request.headers, { referer: 'https://www.example.org/', cookie: '<session>' });

    const byParam = pagedManifest({ settings, auth: { kind: 'key', unlocks: ['archive'], key: { setting: 'key', param: 'api_key', on: ['api.example.org'] } } });
    const param = await sent(byParam, { url: 'https://api.example.org/list?page=2&api_key=s3cret-key', as: 'client' });
    assert.equal(written(param).request.url, 'https://api.example.org/list?page=2&api_key=<key>');
    assert.ok(readdirSync(dir).every((file) => !readFileSync(join(dir, file), 'utf8').includes('s3cret')), 'the key is written nowhere');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('the working folder the tools write is read by the desktop host: manifest, source.js and page.js', async () => {
  const base = mkdtempSync(join(tmpdir(), 'sources-working-'));
  try {
    const pkg = packageIn(base);
    const working = join(base, 'working');
    await writeWorking(pkg, working);
    const [found] = await readInstalled({ working });
    assert.equal(found!.id, 'paged');
    assert.equal(found!.version, null);
    assert.deepEqual(found!.unavailable, []);
    assert.equal(found!.script, readFileSync(join(working, 'source.js'), 'utf8'));
    assert.equal(found!.page, readFileSync(join(working, 'page.js'), 'utf8'));
    assert.match(found!.page!, /var __page\b/);
  } finally {
    await rm(base, { recursive: true, force: true, maxRetries: 20, retryDelay: 100 });
  }
});
