// The development start (runner/): record, live and the sign-in run in the app's own Electron, through the desktop
// host's real sender, site pages and session, against the stand-in site. Each test that starts Electron has a data
// folder of its own and removes it. These need the app built (`npm run build` in the app's folder).
import { spawn, spawnSync } from 'node:child_process';
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { caseFaults } from '../cases.ts';
import type { Manifest } from '../host.ts';
import { ownFault, record } from '../record.ts';
import { inputOf, live } from '../release.ts';
import { develop, signIn, writeWorking } from '../runner/start.ts';
import { recorder } from '../runner/recorder.ts';
import { keptHeaders, madeUp, nameOf, readAnswer, readCases, spent, writeRecording, type Package } from '../store.ts';
import { withBrowser } from '../replay/run.ts';
import { readInstalled } from '../../../desktop/source-library/packages.ts';
import { PAGED_DIR, PNG, STAND_IN, pagedManifest, standInSite } from './fixtures/paged.ts';

const HIDDEN = join(import.meta.dirname, 'fixtures/stand-in-hidden.ts');
const SLOW = { timeout: 240_000 };
const posix = (path: string) => JSON.stringify(path.replace(/\\/g, '/'));
const CASES = {
  'list-popular': { call: 'list', args: ['popular'] },
  'item-a1': { call: 'item', args: ['a1'] },
  'pages-a1': { call: 'pages', args: ['a1'] },
  'page-a1': { call: 'page', args: ['https://img.example.org/a1/1.png'] },
};

// A package in a folder of its own (the made-up one, fixtures/paged/), with its cases written and no recording yet.
function packageIn(base: string, manifest: Manifest = pagedManifest()): Package {
  const dir = join(base, 'paged');
  mkdirSync(join(dir, 'cases'), { recursive: true });
  writeFileSync(join(dir, 'source.ts'), `export { default } from ${posix(join(PAGED_DIR, 'source.ts'))};\n`);
  writeFileSync(join(dir, 'page.ts'), `export * from ${posix(join(PAGED_DIR, 'page.ts'))};\n`);
  for (const [name, c] of Object.entries(CASES)) writeFileSync(join(dir, 'cases', `${name}.json`), JSON.stringify({ ...c, asks: [] }));
  return reread({ id: 'paged', dir, manifest, cases: [], recordings: join(base, 'recordings') });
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
    rmSync(base, { recursive: true, force: true });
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
    const picture = files.find((f) => f.endsWith('.png'))!;
    assert.deepEqual(readFileSync(join(pkg.recordings, picture)), Buffer.from(madeUp('image/png', 1, 1)!), 'a placeholder of its size');
    assert.notDeepEqual(readFileSync(join(pkg.recordings, picture)), PNG);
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
    writeFileSync(join(pkg.recordings, 'spent.json'), JSON.stringify({ spent: 60 }));
    await assert.rejects(record(pkg, [], { data, prepare: STAND_IN, timeout: 60_000 }), /budget of 60 live requests is spent/);
    await assert.rejects(live(pkg, [], { data, prepare: STAND_IN, timeout: 60_000 }), /budget of 60 live requests is spent/);
    assert.equal(existsSync(data), false, 'no working folder, no profile: nothing started');
    assert.deepEqual(site.seen, []);
  });
});

test('live asks everything afresh: the same shape passes, a changed one fails, and the hosts reached are listed', SLOW, async () => {
  await withStandIn(async (site, base) => {
    const data = join(base, 'data');
    let pkg = packageIn(base);
    await record(pkg, [], { data, prepare: STAND_IN, timeout: 120_000 });
    pkg = reread(pkg);
    const recorded = spent(pkg.recordings);

    const before = site.seen.length;
    const same = await live(pkg, [], { data, prepare: STAND_IN, timeout: 120_000 });
    assert.deepEqual(same.record.cases, { 'item-a1': 'same', 'list-popular': 'same', 'page-a1': 'same', 'pages-a1': 'same' });
    assert.deepEqual(same.record.hosts, ['api.example.org', 'img.example.org', 'www.example.org']);
    assert.equal(same.live, site.seen.length - before);
    assert.equal(same.record.requests, same.live);
    assert.equal(spent(pkg.recordings), recorded + same.live);
    assert.equal(same.record.points['S5.4'], 'pass');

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
    const pkg = packageIn(base, pagedManifest({ auth: { kind: 'window', unlocks: ['limits'], page: 'https://www.example.org/sign-in', cookies: ['example.org'] } }));
    await signIn(pkg, { data, prepare: HIDDEN, timeout: 120_000 });
    assert.deepEqual(site.seen.map((s) => s.path), ['/sign-in']);
    assert.equal(spent(pkg.recordings), 0, 'signing in spends nothing of the budget');
    // What signing in set is the session's: the source's next request carries it.
    await develop(pkg, 'record', pkg.cases.filter((c) => c.name === 'pages-a1'), { data, prepare: STAND_IN, timeout: 120_000 });
    assert.match(site.seen.find((s) => s.path === '/pages/a1')!.cookie ?? '', /signed=/);

    await assert.rejects(signIn(packageIn(join(base, 'none')), { data, prepare: HIDDEN, timeout: 60_000 }), /no sign-in in a window/);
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

test('a recording never makes the source\'s own fault a case\'s expected failure', () => {
  assert.equal(ownFault({ code: 'changed', message: 'Cannot read properties of undefined (reading \'title\')' }), true, 'its own code threw');
  assert.equal(ownFault({ code: 'changed', message: 'item.title is needed' }), true, 'its answer didn\'t fit the model');
  assert.equal(ownFault({ code: 'changed', message: 'the answer is not JSON', status: 200 }), false, 'a site\'s answer it can\'t read is written');
  assert.equal(ownFault({ code: 'not-found', message: 'the site says it was removed' }), false, 'a code it gave itself, from what the site said, is written');
  assert.equal(ownFault({ code: 'check', message: 'the site answered 403', status: 403 }), false);
});

test('record keeps a case\'s asks in the order the source asked, where a recorded answer comes back before one still out to the site', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'sources-recorder-'));
  try {
    const manifest = pagedManifest();
    const url = (path: string) => `https://api.example.org/${path}`;
    const asked = (path: string) => ({ method: 'GET' as const, url: url(path), headers: {} });
    writeRecording(dir, asked('kept'), { status: 200, url: url('kept'), headers: { 'content-type': 'application/json' }, bytes: Buffer.from('{}') }, keptHeaders(manifest, url('kept')));
    // The site answers slowly; the second request fails there, and is in no `asks`.
    let release!: () => void;
    const slow = new Promise<void>((done) => { release = done; });
    const real = (channel: string) => async (_event: unknown, ...args: any[]) => {
      const sent = args[1] as { url: string };
      if (channel === 'sources:send') { await slow; if (sent.url.endsWith('down')) throw new Error('refused'); return { status: 200, url: sent.url, headers: { 'content-type': 'application/json' } }; }
      return { bytes: new Uint8Array(Buffer.from('{"fresh":true}')).buffer };
    };
    const rec = recorder({ mode: 'record', dir, manifest, real });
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

test('a recording keeps the headers its request went out with, and what the host attached as placeholders, never the key itself', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'sources-recorder-'));
  try {
    const settings = [{ id: 'key', name: 'Key', kind: 'secret' as const }];
    const real = (channel: string) => async (_event: unknown, ...args: any[]) => (channel === 'sources:send'
      ? { status: 200, url: (args[1] as { url: string }).url, headers: { 'content-type': 'application/json' } }
      : { bytes: new Uint8Array(Buffer.from('{}')).buffer });
    const sent = (manifest: Manifest, asked: Record<string, unknown>) => {
      const rec = recorder({ mode: 'record', dir, manifest, real });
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
    rmSync(base, { recursive: true, force: true });
  }
});
