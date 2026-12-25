// tools/runner/look.ts — pages of the site opened for `look` (sources.ts), on the runner's own session: each in a hidden
// window, as a visit to it is, but for its sounds and fonts. (Its pictures are loaded: a reader whose pictures fail shows
// something else in their place.) The script that reads it runs in a world of its own, as a host puts it there, once the page has loaded, and is
// asked until it says the same twice, or LONGEST has passed. Each page counts as one request of the build's budget. (Where
// the browser host asks the site, `browser`, it opens the page, and what leaves for it is counted there.)
import type { BrowserWindow, Session } from 'electron';
import { budget, spend, spent } from '../store.ts';
import type { BrowserHost } from './browser.ts';
import type { PageSeen } from '../replay/shapes.ts';
import type { Job, Result } from './shapes.ts';

const LONGEST = 25_000, AGAIN = 700, BETWEEN = 2000;
const WORLD = 996;

export async function look(job: Job, session: Session, Window: typeof BrowserWindow, browser: BrowserHost | null = null): Promise<Partial<Result>> {
  const { pages, script, picture } = job.looks!;
  const looked: NonNullable<Result['looked']> = [];
  const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
  const read = async (c: (typeof pages)[number], run: <T>(code: string) => Promise<T>, met: () => string, shot: () => Promise<string>) => {
    let last = '', seen: PageSeen | null = null;
    for (const until = Date.now() + LONGEST; Date.now() < until; await wait(AGAIN)) {
      // (Put in again where the page has gone on to another document.)
      seen = await run<PageSeen | null>(`globalThis.shioriLook ? shioriLook.seen() : (() => { ${script}\n; return shioriLook.seen(); })()`).catch(() => null);
      const now = JSON.stringify(seen);
      if (now === last && (seen?.pages.length || seen?.listed?.length)) break;
      last = now;
    }
    const found = !!(seen?.pages.length || seen?.listed?.length);
    const [title, address] = await run<[string, string]>('[document.title, location.href]');
    looked.push({ name: c.name, title, address, ...(found ? { seen: seen!, html: await run<string>(`shioriLook.cut(${JSON.stringify(c.keep ?? [])})`), ...(picture ? { picture: await shot() } : {}) } : { met: `${met()} ${await run<string>(MET).catch(String)}` }) });
  };
  session.webRequest.onBeforeRequest((details, answer) => answer({ cancel: ['media', 'font'].includes(details.resourceType) }));
  let status = 0;
  for (const [i, c] of pages.entries()) {
    if (spent(job.recordings) >= budget(job.recordings)) return { looked, failed: `the budget of ${budget(job.recordings)} live requests is spent: only the owner raises it` };
    if (i) await wait(BETWEEN);
    if (browser) { await browser.look(c.address, (run, shot) => read(c, run, () => '', shot)); continue; }
    spend(job.recordings);
    const win = new Window({ show: false, width: 1280, height: 1600, webPreferences: { session, sandbox: true, contextIsolation: true, backgroundThrottling: false } });
    win.webContents.setAudioMuted(true);
    win.webContents.on('did-navigate', (_event, _url, code) => { status = code; });
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    const run = <T>(code: string) => win.webContents.executeJavaScriptInIsolatedWorld(WORLD, [{ code }]) as Promise<T>;
    try {
      await Promise.race([win.loadURL(c.address).catch(() => {}), wait(LONGEST)]);
      // (A hidden window's first picture is of its last paint, which may be older than the page is now: it has the page painted
      // again, and the second is of that.)
      const shot = () => win.webContents.capturePage(undefined, { stayHidden: true });
      await read(c, run, () => String(status), async () => { await shot(); await wait(AGAIN); return (await shot()).toPNG().toString('base64'); });
    } finally { win.destroy(); }
  }
  return { looked, live: looked.length };
}

// What a page that showed nothing is, for the author: its first words, and its first pictures as written.
const MET = `JSON.stringify({ words: (document.body?.innerText ?? '').replace(/\\s+/g, ' ').slice(0, 300), pictures: [...document.images].slice(0, 6).map((i) => i.cloneNode().outerHTML.slice(0, 300)) })`;
