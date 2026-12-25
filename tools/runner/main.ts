// tools/runner/main.ts — the development start: Shiori Desktop's own host for installed sources, started by the tools
// (start.ts) with the app's Electron, for one job (host.md, Where development runs). It wires the app's real modules as
// the app's main process does: the wall around each source's frame, the sender on the sources' own session
// (`persist:sources`), the site pages on that same session, the sign-in window, and the surface the runner page asks
// through; the package is the working folder the tools built, listed as unreleased. Its runner page loads the host the
// site was built with (assets/installed-sources.js) and runs the job's cases one at a time (page.ts); what reaches the
// site is recorded on its way (recorder.ts) and counted against the budget of live requests where it leaves.
//
// The data folder is its own and is kept between runs, so a site signed in to stays signed in and no library is
// touched; a key the owner entered is kept there too, encrypted (key.ts), and handed to the cases that run signed in
// and to no other. Nothing is shown: every window is hidden, but the site's page a job of `pass` opens for the owner,
// and the sign-in window a job of `sign-in` does (the site's page, the app's window its cookies are pasted in, or the window a key is entered in). Cookies
// pasted there are kept encrypted in the data folder as the app keeps them, and set on the session for each run while
// a case that runs signed in runs: a case that doesn't runs without them, as it runs without the key. So does the
// session a sign-in in a window set (withheld.ts). The values of the cookies a sign-in kept are read for the recorder
// alone, which stands in for them.
// It ends once its job is done, or as soon as the process that started it is gone.
import { app, BrowserWindow, ipcMain, net, protocol, safeStorage, session, type IpcMainInvokeEvent } from 'electron';
import { readFileSync, writeFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { extname, join, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { builtSite } from '../../../build/built.mjs';
import { pastedRestorer, prepareSession, signInWindows } from '../../../desktop/source-sign-in.js';
import { browserSignIn, installedBrowser } from '../../../desktop/source-library/browser-sign-in.ts';
import { KEYS, PASTED, hasPasted, pastedCookies, sourceKeys } from '../../../desktop/source-library/keys.ts';
import { pastedSignIn, readInstalled, type Installed } from '../../../desktop/source-library/packages.ts';
import { onSession, type Asked } from '../../../desktop/source-library/sender.ts';
import { sitePages } from '../../../desktop/source-library/site-pages.ts';
import { sourceLibrary } from '../../../desktop/source-library/surface.ts';
import { NO_HINTS, WALL, wall } from '../../../desktop/source-library/wall.ts';
import { budget, spend, spent } from '../store.ts';
import type { Case } from '../replay/shapes.ts';
import { browserHost, type BrowserHost } from './browser.ts';
import { enterKey } from './key.ts';
import { look } from './look.ts';
import { recorder, type Handler } from './recorder.ts';
import { notesIn, sessionNames } from './session.ts';
import { restoreHeld, withholder } from './withheld.ts';
import type { Job, Prepare, Ran, Result } from './shapes.ts';

const DESKTOP = resolve(import.meta.dirname, '../../../desktop');
const job = JSON.parse(readFileSync(process.env.SHIORI_DEVELOP_JOB!, 'utf8')) as Job;
const prepared: Prepare = job.prepare ? await import(pathToFileURL(job.prepare).href) as Prepare : {};
const finish = (result: Partial<Result>, code: number) => {
  writeFileSync(job.result, JSON.stringify({ ran: [], live: 0, hosts: [], said: [], ...result } satisfies Result));
  app.exit(code);
};

// As the app's main process starts (desktop/main.js): its data folder, no HTTP cache, the wall's one setting.
app.setPath('userData', job.profile);
app.commandLine.appendSwitch('disable-http-cache');
app.commandLine.appendSwitch(...NO_HINTS);
protocol.registerSchemesAsPrivileged([WALL]);
prepared.early?.(app);
app.on('window-all-closed', () => {});
// Gone with the process that started it.
const parent = Number(process.env.SHIORI_DEVELOP_PARENT);
setInterval(() => { try { process.kill(parent, 0); } catch { app.exit(1); } }, 1000).unref();

let checked: BrowserHost | null = null;
app.whenReady().then(async () => {
  const sources = session.fromPartition('persist:sources');
  prepareSession(sources);
  prepared.session?.(sources);
  // A window's session a run killed outright left withheld is put back first.
  await restoreHeld({ session: sources, profile: job.profile, id: job.id, crypt: safeStorage });
  const keys = sourceKeys(join(job.profile, KEYS), safeStorage);
  // The cookies pasted for a sign-in by pasting, kept encrypted as the app keeps them, and put back on the session as
  // the package is read, before it runs.
  const pasted = pastedCookies(join(job.profile, PASTED), safeStorage);
  const restore = pastedRestorer({ session: sources, store: pasted });
  // (A package that needs a host whose site pages pass its site's check runs here for the cases that don't need it: those
  // that do are left out before the run, start.ts.)
  const installed = (): Promise<Installed[]> => readInstalled({ working: job.working, gives: ['check'] }).then(restore);
  if (job.mode === 'sign-in' && job.manifest.auth?.kind === 'key') {
    const entered = await enterKey({ BrowserWindow: prepared.BrowserWindow ?? BrowserWindow, keys, manifest: job.manifest });
    finish(entered, 0);
    return;
  }
  if (job.mode === 'sign-in') {
    // In a window, what it sets on the sign-in's domains is named (never a value) as the source's session, as Shiori
    // Desktop names it.
    const found = prepared.BrowserWindow ? null : installedBrowser();
    const browser = found && { name: found.name, open: (o: Omit<Parameters<typeof browserSignIn>[0], 'browser' | 'dir'>) => browserSignIn({ browser: found, dir: join(job.profile, 'sign-in-browser'), ...o }) };
    await signInWindows({ sources: [], installed, session: sources, BrowserWindow: prepared.BrowserWindow ?? BrowserWindow, pasted, sessions: notesIn(job.profile), browser }).signIn(job.id);
    await sources.cookies.flushStore();
    finish(job.manifest.auth?.kind === 'cookies' ? { kept: hasPasted(join(job.profile, PASTED), job.id) } : {}, 0);
    return;
  }
  // Every address that leaves for the network is counted, a site page's own among them.
  let live = 0;
  const hosts = new Set<string>();
  const reached = (url: string) => { spend(job.recordings); live++; hosts.add(new URL(url).host); };
  const spentAll = () => spent(job.recordings) >= budget(job.recordings);
  checked = job.browser ? await browserHost({ manifest: job.manifest, profile: job.browser, reached,
    allowed: job.mode === 'pass' ? Infinity : budget(job.recordings) - spent(job.recordings), args: prepared.browserArgs ?? [] }) : null;
  if (job.mode === 'pass' && checked) {
    await checked.show(job.page!);
    await checked.close();
    finish({}, 0);
    return;
  }
  if (job.mode === 'pass') {
    await signInWindows({ sources: [], installed, session: sources, BrowserWindow: prepared.BrowserWindow ?? BrowserWindow }).passCheck(job.id, job.page!);
    await sources.cookies.flushStore();
    finish({}, 0);
    return;
  }
  const list = await installed();   // (which puts the cookies pasted for its sign-in on the session)
  const noted = sessionNames(job.profile, job.id);
  const kept = await pasted.get(job.id);
  // The pasted cookies, set on the session as the package was read, are taken off it for a case or a page that runs
  // signed out (and whatever the site set under their names with them), and put back, as the app sets them, for one
  // that runs signed in.
  const pastes = pastedSignIn(job.manifest);
  const pastedFor = async (signedIn: boolean) => {
    if (!pastes || !kept) return;
    for (const domain of pastes.cookies) {
      for (const name of pastes.asks) {
        for (const cookie of await sources.cookies.get({ url: `https://${domain}/`, name })) await sources.cookies.remove(`https://${(cookie.domain ?? domain).replace(/^\./, '')}${cookie.path ?? '/'}`, name);
        if (signedIn) await sources.cookies.set({ url: `https://${domain}/`, domain, path: '/', name, value: kept[name]!, secure: true, httpOnly: true });
      }
    }
  };
  // And the session a sign-in in a window set: taken off for a case that runs signed out, put back for one that runs
  // signed in and when the run ends.
  const windowed = await withholder({ session: sources, profile: job.profile, id: job.id, named: noted, crypt: safeStorage });
  const signed = async (c: { signedIn?: true }) => { await pastedFor(!!c.signedIn); await windowed.forCase(!!c.signedIn); };
  if (job.mode === 'look') {
    // (A site that shows nothing without a sign-in is read signed in, whatever the page's case says.)
    const everything = !!job.manifest.auth?.unlocks.includes('all');
    const looked = await look(job, sources, prepared.BrowserWindow ?? BrowserWindow, checked, (c) => signed(everything ? { signedIn: true } : c)).finally(windowed.end);
    await checked?.close();
    finish(looked, 0);
    return;
  }
  const listed = list.find((p) => p.id === job.id);
  if (!listed?.script) { finish({ failed: `the package can't run in the host: ${listed?.unavailable.map((r) => r.says).join('; ') ?? 'it isn\'t listed'}` }, 1); return; }

  // On the sources' session it is counted the moment it leaves; once the budget is spent, nothing more leaves.
  const network = { ...onSession(net as never, sources, (url) => {
    if (!/^(?:https?|wss?):/.test(url)) return true;
    if (spentAll()) return false;
    reached(url);
    return true;
  }), ...(prepared.resolve ? { resolve: prepared.resolve } : {}) };

  const site = builtSite();
  const server = await serve(site, job.runner);
  let runner: BrowserWindow | null = null;
  // The main process's own handlers, with the recorder in front of those that reach a site.
  const own = new Map<string, Handler>();
  // The values of the cookies the source's sign-in kept (pasted, or set in its window), read here alone, for the
  // recorder to stand in for wherever the run meets them.
  const values = [...Object.values(kept ?? {}),
    ...(noted.length ? (await sources.cookies.get({})).filter((c) => noted.some((n) => n.domain === c.domain && n.name === c.name)).map((c) => c.value) : [])];
  const recording = recorder({ mode: job.mode, dir: job.recordings, pictures: job.pictures, manifest: job.manifest, real: (channel) => own.get(channel)!, session: values });
  // The case running: the key goes only to one that runs signed in.
  let current: Case | null = null;
  let pages = null as ReturnType<typeof sitePages> | null;
  sourceLibrary({
    ipc: { handle: (channel: string, handler: Handler) => {
      own.set(channel, handler);
      const first = recording.handlers[channel] ?? handler;
      ipcMain.handle(channel, (event: IpcMainInvokeEvent, ...args: unknown[]) => {
        if (event.sender !== runner?.webContents) throw new Error('not available');
        return first(event, ...args);
      });
    } } as never,
    isRunner: (contents) => contents === runner?.webContents,
    client: `Shiori/${(JSON.parse(readFileSync(join(DESKTOP, 'package.json'), 'utf8')) as { version: string }).version}`,
    installed,
    boot: () => readFile(join(site, 'source-frame', 'boot.js'), 'utf8'),
    wall: () => wall({ session: session.fromPartition('source-wall'), BrowserWindow, dir: join(site, 'source-frame'), preload: join(DESKTOP, 'source-relay-preload.cjs') }),
    network: () => network,
    // A site page stays open across the run's cases, as it stays across a source's calls in the app: each case's source
    // is fresh (its frame, and what it keeps in h.cache), and closing it doesn't close the page. Closed when the run ends.
    pages: () => { pages = sitePages({ session: sources, BrowserWindow }); return { ask: pages.ask, pass: pages.pass, close: () => {} }; },
    // (What the case says the person chose; else nothing, each setting at its default.)
    setting: async (id, setting) => (id === job.id ? current?.settings?.[setting] : undefined),
    secret: async (id, setting) => (current?.signedIn && id === job.id ? keys.get(id, setting) : undefined),
  });
  const asks = checked;
  if (asks) {
    // The browser host asks instead: the same answers, whole as they come. (Where the site led a request on, the gate is
    // told of one step to where it ended, and the answer that came of it is its next request's.)
    type Came = Awaited<ReturnType<typeof asks.send>>;
    const bodies = new Map<number, Buffer>(), ended = new Map<string, Came>();
    own.set('sources:send', async (_event, _id, asked: Asked, ask: number) => {
      if (spentAll()) throw new Error('the budget of live requests is spent');
      const came = ended.get(asked.url) ?? await asks.send(asked);
      ended.delete(asked.url);
      const on = came.url !== asked.url;
      if (on) ended.set(came.url, came);
      bodies.set(ask, on ? Buffer.alloc(0) : came.body);
      return on ? { status: 302, url: asked.url, headers: { location: came.url } } : { status: came.status, url: came.url, headers: came.headers };
    });
    own.set('sources:read', (_event, ask: number) => { const body = bodies.get(ask)!; bodies.delete(ask); return { bytes: body.buffer.slice(body.byteOffset, body.byteOffset + body.byteLength) }; });
    own.set('sources:stop', () => undefined);
    ipcMain.removeHandler('sources:pass');
    ipcMain.handle('sources:pass', (_event, _id, name: string) => asks.pass(name));
  }
  // The preload gives the runner page the sources' surface where the main process answers it its config.
  ipcMain.on('shiori:config', (event) => { event.returnValue = event.sender === runner?.webContents ? { url: server.url, token: '' } : null; });

  const said: string[] = [];
  const ran: Ran[] = [];
  try {
    runner = new BrowserWindow({ show: false, webPreferences: { preload: join(DESKTOP, 'preload.cjs'), contextIsolation: true, sandbox: true } });
    runner.webContents.on('console-message', (details) => { if (details.level === 'warning' || details.level === 'error') said.push(details.message); });
    await runner.loadURL(`${server.url}/runner.html`);
    const contents = runner.webContents;
    await contents.executeJavaScript('shioriDevelop.ready()');
    for (const c of job.cases) {
      current = c;
      await signed(c);
      // (A signed-in case that says whose account it is teaches the recorder what is the owner's: record.ts runs it first.)
      recording.begin(!!c.signedIn, job.mode === 'record' && !!c.signedIn && c.call === 'account');
      const out = await contents.executeJavaScript(`shioriDevelop.run(${JSON.stringify(job.id)}, ${JSON.stringify({ call: c.call, args: c.args })})`) as Pick<Ran, 'value' | 'error'>;
      ran.push({ name: c.name, ...out, ...recording.end(out.value, out.error) });
    }
  } finally {
    pages?.close(job.id);
    await checked?.close();
    server.close();
    await windowed.end();
    await sources.cookies.flushStore();
  }
  finish({ ran, live, hosts: [...hosts].sort(), said: said.map(recording.scrubbed) }, 0);
}).catch(async (e: Error) => { await checked?.close(); finish({ failed: String(e?.stack ?? e) }, 1); });

// The runner page, and the built site its module and that module's own imports come from, on this machine alone.
async function serve(site: string, script: string): Promise<{ url: string; close(): void }> {
  const TYPES: Record<string, string> = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.wasm': 'application/wasm' };
  const own: Record<string, [string, string]> = {
    // Its own scripts alone, as the app's runner page allows: everything it asks for goes through the surface.
    '/runner.html': ['text/html; charset=utf-8', `<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'self'; object-src 'none'; base-uri 'self'"><title>runner</title><script src="/runner.js"></script>`],
    '/runner.js': ['text/javascript; charset=utf-8', script],
  };
  const server = createServer((req, res) => {
    const path = decodeURIComponent(new URL(req.url ?? '/', 'http://runner').pathname);
    const mine = own[path];
    if (mine) { res.writeHead(200, { 'content-type': mine[0] }).end(mine[1]); return; }
    const file = resolve(site, `.${path}`);
    if (!file.startsWith(site + sep)) { res.writeHead(404).end(); return; }
    readFile(file).then((body) => res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(body), () => res.writeHead(404).end());
  });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  return { url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, close: () => { server.closeAllConnections(); server.close(); } };
}
