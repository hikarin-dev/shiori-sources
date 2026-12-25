// tools/runner/browser.ts — the browser host: what asks a site whose check Shiori Desktop's windows don't pass (a package
// whose manifest needs `check`), for the development start (main.ts). It is the Edge installed here (or Chrome for
// Testing), started with nothing shown, on a profile of the runner's own that is kept between runs, with a small extension
// of the tools' (browser/) in it: a source in Shiori's browser extension asks its site the same way, by the browser's own
// `fetch` in a hidden page, the site's own page in a hidden frame there. The browser says of itself what it always
// says, and nothing answers a check for anyone: one that doesn't pass by itself is the owner's to pass (`show`).
//
// (Google Chrome loads no extension from its command line, so it can't be this host.)
import { spawn } from 'node:child_process';
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { join } from 'node:path';
import type { Asked } from '../../../desktop/source-library/sender.ts';
import type { PageAnswer } from '../../../desktop/source-library/site-pages.ts';
import { needsOf, signed, type Manifest } from '../host.ts';
import { GIVES } from '../../../desktop/source-library/packages.ts';

const EXTENSION = join(import.meta.dirname, 'browser');
const { name: NAME } = JSON.parse(readFileSync(join(EXTENSION, 'manifest.json'), 'utf8')) as { name: string };
/** How long a site's check has to pass by itself, and how often the site is asked whether it has. */
const PASSES = 40_000, ASKS = 4000;

/** The browser this host is, where one is installed here. */
export const browserHere = (): string | null => [process.env.SOURCES_BROWSER,
  ...[process.env['PROGRAMFILES(X86)'], process.env.PROGRAMFILES].map((root) => root && `${root}\\Microsoft\\Edge\\Application\\msedge.exe`),
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge', '/usr/bin/microsoft-edge'].find((path) => path && existsSync(path)) ?? null;
/**
 * What the runner gives a package here: Shiori Desktop's own, and `check` through this host where the package needs it
 * for a page that earns a pass alone (a page asked for its source runs in Shiori Desktop's windows).
 */
export const givesHere = (m: Pick<Manifest, 'pages'>): readonly string[] => (needsOf(m).includes('check') && m.pages!.every((p) => p.earns === 'session') && browserHere() ? [...GIVES, 'check'] : GIVES);

type Call = <T>(method: string, params?: object, session?: string) => Promise<T>;
const wait = (ms: number) => new Promise<void>((resolve) => { setTimeout(resolve, ms); });
const freePort = () => new Promise<number>((resolve) => { const s = createServer(); s.listen(0, '127.0.0.1', () => { const { port } = s.address() as { port: number }; s.close(() => resolve(port)); }); });
interface Target { targetId: string; type: string; url: string }

export interface BrowserHost {
  /** Asks the site. `body` is whole. Where the site led on, its `url` is where it ended. */
  send(asked: Asked): Promise<{ status: number; url: string; headers: Record<string, string>; body: Buffer }>;
  /** Opens page `name`, which earns a pass, till the site's check has passed in it. */
  pass(name: string): Promise<PageAnswer>;
  /** Opens `url`, hidden, and hands `read` a way to run code there in a world of its own; closed when it's done. */
  look<T>(url: string, read: (run: <R>(code: string) => Promise<R>, shot: () => Promise<string>) => Promise<T>): Promise<T>;
  /** Shows the owner the site's page at `url`, till they close its window. */
  show(url: string): Promise<void>;
  close(): Promise<void>;
}

/** Starts the host for `manifest` on `profile`. `reached` is told of every address that leaves for the network; after
 *  `allowed` of them nothing more leaves. */
export async function browserHost(o: { manifest: Manifest; profile: string; allowed: number; reached(url: string): void; args?: string[] }): Promise<BrowserHost> {
  // One a run killed outright left open still holds the profile: it is closed first, by its own address, which no other
  // program answers at. (One run at a time holds the profile, start.ts.)
  const note = `${o.profile}-open.txt`;
  const left = existsSync(note) ? readFileSync(note, 'utf8') : '';
  if (left) await new Promise<void>((done) => {
    const socket = new WebSocket(left);
    socket.onopen = () => socket.send('{"id":1,"method":"Browser.close"}');
    socket.onclose = () => done();
    socket.onerror = () => done();
    setTimeout(done, 5000);
  }).then(() => wait(1000));
  const port = await freePort();
  // (The process started here may hand over to another and end, so the browser is known by its port, then by the
  // process id it says it has.)
  const child = spawn(browserHere()!, [`--user-data-dir=${o.profile}`, `--remote-debugging-port=${port}`, `--load-extension=${EXTENSION}`, '--no-first-run', '--no-default-browser-check', '--no-startup-window',
    // (Edge signs a new profile in to the computer's own Microsoft account by itself: this one stays nobody's.)
    '--disable-features=msImplicitSignin,msForceBrowserSignIn', ...(o.args ?? [])], { stdio: 'ignore' });
  let failed = false;
  child.once('error', () => { failed = true; });
  let address = '';
  for (const until = Date.now() + 20_000; !address; await wait(150)) {
    if (failed || Date.now() > until) { child.kill(); throw new Error('the browser host didn\'t start'); }
    address = await fetch(`http://127.0.0.1:${port}/json/version`).then(async (r) => ((await r.json()) as { webSocketDebuggerUrl: string }).webSocketDebuggerUrl, () => '');
  }
  writeFileSync(note, address);
  const socket = new WebSocket(address);
  await new Promise<void>((resolve, reject) => { socket.onopen = () => resolve(); socket.onerror = () => reject(new Error('the browser host didn\'t answer')); });
  const over = new Promise<void>((resolve) => { socket.addEventListener('close', () => resolve()); });
  const gone = () => socket.readyState !== WebSocket.OPEN;
  const waiting = new Map<number, { resolve(value: any): void; reject(why: Error): void }>();
  let last = 0;
  socket.onmessage = ({ data }) => {
    const { id, result, error } = JSON.parse(String(data)) as { id?: number; result?: unknown; error?: { message: string } };
    const asked = waiting.get(id ?? 0);
    waiting.delete(id ?? 0);
    if (error) asked?.reject(new Error(error.message)); else asked?.resolve(result);
  };
  socket.onclose = () => { for (const { reject } of waiting.values()) reject(new Error('the browser host closed')); waiting.clear(); };
  const call: Call = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
    if (gone()) { reject(new Error('the browser host closed')); return; }
    const id = ++last;
    waiting.set(id, { resolve, reject });
    socket.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
  });

  const { processInfo } = await call<{ processInfo: { type: string; id: number }[] }>('SystemInfo.getProcessInfo');
  const kill = () => { try { process.kill(processInfo.find((p) => p.type === 'browser')!.id); } catch { /* ended already */ } };
  process.once('exit', kill);
  const close = async () => {
    process.off('exit', kill);
    call('Browser.close').catch(() => {});
    await Promise.race([over, wait(5000)]);
    // (Its last writes to the profile come after the port is shut.)
    await wait(500);
    kill();
    rmSync(note, { force: true });
  };
  try { return await host({ manifest: o.manifest, allowed: o.allowed, reached: o.reached, call, gone, close }); } catch (e) { await close(); throw e; }
}

async function host({ manifest, allowed, reached, call, gone, close }: { manifest: Manifest; allowed: number; reached(url: string): void; call: Call; gone(): boolean; close(): Promise<void> }): Promise<BrowserHost> {
  // Attached to: the extension's own two, and a page `look` reads. A page that passes a check is never attached to.
  const targets = async () => (await call<{ targetInfos: Target[] }>('Target.getTargets', { filter: [{}] })).targetInfos;
  const found = async (what: string, is: (t: Target) => boolean, within = 15_000): Promise<Target> => {
    for (const until = Date.now() + within; Date.now() < until; await wait(150)) { const t = (await targets()).find(is); if (t) return t; }
    throw new Error(`the browser host has no ${what}`);
  };
  const attach = async (t: Target) => (await call<{ sessionId: string }>('Target.attachToTarget', { targetId: t.targetId, flatten: true })).sessionId;
  const run = async <R>(session: string, expression: string, contextId?: number): Promise<R> => {
    const { result, exceptionDetails } = await call<{ result: { value: R }; exceptionDetails?: { exception?: { description?: string }; text: string } }>('Runtime.evaluate',
      { expression, awaitPromise: true, returnByValue: true, ...(contextId ? { contextId } : {}) }, session);
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
    return result.value;
  };
  const own = (file: string) => (t: Target) => t.url.startsWith('chrome-extension://') && t.url.endsWith(`/${file}`);
  // The browser switches an unpacked extension off on a profile it keeps, but where the profile's own Developer mode
  // is on: put on as a person does, on its extensions page (in a target shown nowhere).
  // (Refused for a moment after the port first answers, longer on a busy computer: asked till it is taken.)
  const hidden = async (until: number): Promise<{ targetId: string }> => {
    try { return await call('Target.createTarget', { url: 'chrome://extensions', hidden: true }); } catch (e) {
      if (gone() || Date.now() > until) throw e;
      await wait(100);
      return hidden(until);
    }
  };
  const { targetId } = await hidden(Date.now() + 10_000);
  const settings = await attach({ targetId } as Target);
  for (const until = Date.now() + 10_000; !await run<boolean>(settings, '!!globalThis.chrome?.developerPrivate'); await wait(50)) if (Date.now() > until) throw new Error('the browser host\'s extensions page didn\'t load');
  await run(settings, 'chrome.developerPrivate.updateProfileConfiguration({ inDeveloperMode: true })');
  // (By names no extension of the browser's own has.)
  const ready = async (what: string, file: string) => {
    const target = await found(what, own(file)), session = await attach(target);
    for (const until = Date.now() + 10_000; !await run<boolean>(session, '!!globalThis.host'); await wait(50)) if (Date.now() > until) throw new Error(`the browser host's ${what} didn't load`);
    return { session, id: target.targetId };
  };
  // (And loaded again: the kept profile would go on running the background script it met first, whatever the file says since.)
  // (Not before it runs: loaded again while it's first being put on, it never answers.)
  const first = await ready('background', 'sources-background.js');
  await run(settings, `chrome.developerPrivate.getExtensionsInfo().then((all) => { chrome.developerPrivate.reload(all.find((one) => one.name === ${JSON.stringify(NAME)}).id); })`);
  for (const until = Date.now() + 10_000; (await targets()).some((t) => t.targetId === first.id); await wait(50)) if (Date.now() > until) throw new Error('the browser host\'s extension didn\'t load again');
  await call('Target.closeTarget', { targetId });
  const background = (await ready('background', 'sources-background.js')).session, page = (await ready('hidden page', 'sources-page.html')).session;
  await run(background, `host.allow(${allowed})`);
  const said = (expression: string) => run<any>(page, `host.${expression}`);
  let left = allowed;
  const count = async () => { for (const url of gone() ? [] : await run<string[]>(background, 'host.left()')) { left--; reached(url); } };
  // (One the shut network stopped failed for that, whatever it says of the site.)
  const counted = async <T>(work: Promise<T>): Promise<T> => {
    try { return await work; } catch (e) { await count(); throw left <= 0 ? new Error('the budget of live requests is spent') : e; } finally { await count(); }
  };

  const set = new Map<string, Promise<unknown>>();
  const send: BrowserHost['send'] = async (a) => {
    const { hostname } = new URL(a.url);
    if (!set.has(hostname)) set.set(hostname, run(background, `host.headers(${JSON.stringify(hostname)}, ${JSON.stringify({ ...(a.referer ? { referer: a.referer } : {}), ...(a.origin ? { origin: a.origin } : {}), ...(a.as === 'client' ? { 'user-agent': 'Shiori' } : {}) })})`));
    await set.get(hostname);
    const { body, ...head } = await counted(said(`send(${JSON.stringify({ method: a.method, url: a.url, headers: a.headers, body: a.body, session: a.session, cache: a.cache })})`));
    return { ...head, body: Buffer.from(body, 'base64') };
  };
  /** The `check` sign the page at `url` fits, with the title it gives itself; null where it's clear of any. */
  const checked = async (url: string) => {
    const got = await send({ method: 'GET', url, headers: {}, session: true, as: 'browser', cache: false });
    const text = got.body.toString('utf8');
    const sign = signed(manifest.signs, { url: new URL(url), status: got.status, headers: got.headers, text, length: text.length }, { home: manifest.home, now: Date.now() });
    return sign?.is === 'check' ? { page: sign.page, title: /<title[^>]*>([^<]*)/i.exec(text)?.[1]?.trim().slice(0, 80) || `status ${got.status}` } : null;
  };
  let frames = 0;
  const framed = async (url: string) => { const id = ++frames; await run(background, `host.frames(${JSON.stringify(new URL(url).hostname)})`); await said(`open(${id}, ${JSON.stringify(url)})`); return id; };

  const made: BrowserHost = {
    send,
    async pass(name) {
      const { url } = manifest.pages!.find((p) => p.name === name)!, id = await framed(url);
      try {
        // (Asked when the frame has loaded, the check's own page first, then every few seconds: the site's page may never
        // end loading, for one picture of its that doesn't come.)
        let met: Awaited<ReturnType<typeof checked>> = null;
        for (let seen = 0, asked = Date.now(), until = asked + PASSES; Date.now() < until; await wait(300)) {
          // (Its loads first: what it asked to load is then in the count.)
          const loads = await said(`loads(${id})`);
          await count();
          if (left <= 0) throw new Error('the budget of live requests is spent');
          if (loads === seen && Date.now() < asked + ASKS) continue;
          seen = loads;
          met = await checked(url);
          if (!met) return { ok: true, value: null };
          // (A sign that names a page is one a person passes: waiting for it is no use.)
          if (met.page) return { ok: false, code: 'check', message: `the site asks something of a person at ${met.page} ("${met.title}")`, page: met.page };
          asked = Date.now();
        }
        return { ok: false, code: 'check', message: `the site's check didn't pass by itself at ${url}${met ? ` ("${met.title}")` : ''}`, page: url };
      } finally { await counted(said(`close(${id})`)); }
    },
    async look(url, read) {
      const passes = manifest.pages?.find((p) => p.earns === 'session');
      if (passes && await checked(url)) await made.pass(passes.name);
      if (left <= 0) throw new Error('the budget of live requests is spent');
      // The page counts as one request, as a visit to it is, whatever it loads.
      await run(background, 'host.reading(true)');
      left--;
      reached(url);
      // (A page of its own, shown nowhere, and not framed as a check's page is: a site may refuse to be.)
      const { targetId } = await call<{ targetId: string }>('Target.createTarget', { url: 'about:blank', hidden: true });
      try {
        const session = await attach({ targetId } as Target);
        await call('Emulation.setDeviceMetricsOverride', { width: 1280, height: 1600, deviceScaleFactor: 1, mobile: false }, session);
        await call('Page.navigate', { url }, session);
        for (const until = Date.now() + 30_000; Date.now() < until && await run(session, 'document.readyState').catch(() => '') !== 'complete'; await wait(200));
        const { frameTree } = await call<{ frameTree: { frame: { id: string } } }>('Page.getFrameTree', {}, session);
        const { executionContextId } = await call<{ executionContextId: number }>('Page.createIsolatedWorld', { frameId: frameTree.frame.id }, session);
        return await read((code) => run(session, code, executionContextId), 
          // (A page shown nowhere may never paint, and its picture never come, or fail: it is read without one then.)
          () => Promise.race([call<{ data: string }>('Page.captureScreenshot', { format: 'png' }, session).then(({ data }) => data, () => ''), wait(10_000).then(() => '')]));
      } finally { await call('Target.closeTarget', { targetId }); await run(background, 'host.reading(false)'); }
    },
    async show(url) {
      const { targetId } = await call<{ targetId: string }>('Target.createTarget', { url, newWindow: true });
      while (!gone() && (await targets().catch(() => [])).some((t) => t.targetId === targetId)) await wait(500);
    },
    close,
  };
  return made;
}
