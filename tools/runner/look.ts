// tools/runner/look.ts — pages of the site opened for `look` (sources.ts), on the runner's own session: each in a hidden
// window, as a visit to it is, but for its sounds and fonts. (Its pictures are loaded: a reader whose pictures fail shows
// something else in their place.) The script that reads it runs in a world of its own, as a host puts it there, once the page has loaded, and is
// asked until it says the same twice, or LONGEST has passed. What a case presses first (`press`) is pressed as a person
// would, and what the site then keeps of it in the page's storage and its cookies is put back after, so the next page opens as before. Each page counts as one request of the build's budget, whatever it
// loads. It is opened signed out, but for a case that says `signedIn` and a site that shows nothing without a sign-in. (Where the browser host asks the site, `browser`, it opens the page and counts it.)
import type { BrowserWindow, Session } from 'electron';
import { budget, spend, spent } from '../store.ts';
import type { BrowserHost } from './browser.ts';
import type { PageCase, PageSeen } from '../replay/shapes.ts';
import type { Job, Result } from './shapes.ts';

const LONGEST = 25_000, AGAIN = 700, BETWEEN = 2000, FETCHES = 3000;   // (FETCHES: what the page is given to fetch what the last press asked for)
const WORLD = 996;

/** The site's cookies as a page has them, and what puts them back so: a reader may keep the way it was last read in one. */
async function cookiesOf(session: Session, url: string): Promise<() => Promise<void>> {
  const had = await session.cookies.get({ url });
  const same = (a: Electron.Cookie, b: Electron.Cookie) => a.name === b.name && a.domain === b.domain && a.path === b.path;
  const at = (one: Electron.Cookie) => `https://${one.domain!.replace(/^\./, '')}${one.path ?? '/'}`;
  return async () => {
    const now = await session.cookies.get({ url });
    for (const one of now) if (!had.some((old) => same(one, old))) await session.cookies.remove(at(one), one.name);
    for (const old of had) if (now.find((one) => same(one, old))?.value !== old.value) await session.cookies.set({ ...old, url: at(old), ...(old.hostOnly ? { domain: undefined } : {}) });
  };
}

export async function look(job: Job, session: Session, Window: typeof BrowserWindow, browser: BrowserHost | null = null, sign: (c: PageCase) => Promise<void> = async () => {}): Promise<Partial<Result>> {
  const { pages, script, picture } = job.looks!;
  const looked: NonNullable<Result['looked']> = [];
  const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
  const read = async (c: (typeof pages)[number], run: <T>(code: string) => Promise<T>, met: () => string, shot: () => Promise<string>) => {
    let last = '', seen: PageSeen | null = null, missing: string | undefined;
    const kept = c.press?.length ? await until(() => run<string | null>(KEPT)) : null;
    if (kept) await wait(BETWEEN);   // (Its scripts may listen to a control a moment after they draw it: a press before that does nothing, and nothing says so.)
    if (c.within) {
      // (A part further down may fetch what it holds only once it's scrolled to.)
      if (!await until(() => run<boolean>(brought(c.within!)))) missing = c.within;
      for (const by = Date.now() + FETCHES * 2; !missing && Date.now() < by && !await run<boolean>(`!!document.querySelector(${JSON.stringify(c.within)})?.querySelector('img')`).catch(() => false); await wait(AGAIN)) await run(brought(c.within)).catch(() => false);
      if (!missing) await run(alone(c.within)).catch(() => false);
    }
    for (const words of missing ? [] : c.press ?? []) {
      if (!await until(() => run<boolean>(pressed(words)))) { missing = words; break; }
      await wait(AGAIN);
    }
    if (c.press?.length && !missing) await wait(FETCHES);
    for (const until = Date.now() + LONGEST; !missing && Date.now() < until; await wait(AGAIN)) {
      // (A page drawn again by its own scripts has the rest of itself back: it's taken away again.)
      if (c.within) await run(alone(c.within)).catch(() => false);
      // (Put in again where the page has gone on to another document.)
      seen = await run<PageSeen | null>(`globalThis.shioriLook ? shioriLook.seen() : (() => { ${script}\n; return shioriLook.seen(); })()`).catch(() => null);
      const now = JSON.stringify(seen);
      if (now === last && (seen?.pages.length || seen?.listed?.length || (c.nothing && seen))) break;
      last = now;
    }
    if (kept) await run(`localStorage.clear(); Object.assign(localStorage, ${kept});`).catch(() => {});
    const [title, address] = await run<[string, string]>('[document.title, location.href]');
    const found = !!(seen?.pages.length || seen?.listed?.length || (c.nothing && seen && !address.startsWith('chrome-error:')));
    looked.push({ name: c.name, title, address, ...(found ? { seen: seen!, html: await run<string>(`shioriLook.cut(${JSON.stringify(c.keep ?? [])})`), ...(picture ? { picture: await shot().catch(() => '') } : {}) } : { met: `${missing ? `with no control in sight that says "${missing}": ` : ''}${met()} ${await run<string>(MET).catch(String)}` }) });
  };
  session.webRequest.onBeforeRequest((details, answer) => answer({ cancel: ['media', 'font'].includes(details.resourceType) }));
  let status = 0;
  for (const [i, c] of pages.entries()) {
    if (spent(job.recordings) >= budget(job.recordings)) return { looked, failed: `the budget of ${budget(job.recordings)} live requests is spent: only the owner raises it` };
    if (i) await wait(BETWEEN);
    await sign(c);
    if (browser) { await browser.look(c.address, (run, shot) => read(c, run, () => '', shot)); continue; }
    spend(job.recordings);
    const win = new Window({ show: false, width: 1280, height: 1600, webPreferences: { session, sandbox: true, contextIsolation: true, backgroundThrottling: false } });
    win.webContents.setAudioMuted(true);
    win.webContents.on('did-navigate', (_event, _url, code) => { status = code; });
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    const back = c.press?.length ? await cookiesOf(session, c.address) : null;
    const run = <T>(code: string) => win.webContents.executeJavaScriptInIsolatedWorld(WORLD, [{ code }]) as Promise<T>;
    // (A service worker a visit before this one left may answer in the site's place, with an "offline" page.)
    await session.clearStorageData({ origin: new URL(c.address).origin, storages: ['serviceworkers'] });
    try {
      await Promise.race([win.loadURL(c.address).catch(() => {}), wait(LONGEST)]);
      // (A hidden window's first picture is of its last paint, which may be older than the page is now: it has the page painted
      // again, and the second is of that.)
      const shot = () => win.webContents.capturePage(undefined, { stayHidden: true });
      await read(c, run, () => String(status), async () => { await shot(); await wait(AGAIN); return (await shot()).toPNG().toString('base64'); });
    } finally { win.destroy(); await back?.(); }
  }
  return { looked, live: looked.length };
}

// Asks until something is answered, or LONGEST has passed (null then).
async function until<T>(ask: () => Promise<T>): Promise<T | null> {
  for (const end = Date.now() + LONGEST; Date.now() < end; await new Promise((resolve) => setTimeout(resolve, AGAIN))) {
    const got = await ask().catch(() => null);
    if (got) return got;
  }
  return null;
}
// What the site keeps in the page's storage, once the page has loaded.
const KEPT = `document.readyState === 'complete' ? JSON.stringify({ ...localStorage }) : null`;
/** Presses the first control in sight with those words on it, by its text, its label or its title (or, where no control has them, the innermost element that does), or by its id (`#menu`) where it has none: whether there was one. */
export const pressed = (words: string) => `(() => {
  const says = (one) => one.checkVisibility() && [one.innerText, one.getAttribute('aria-label'), one.title].some((said) => said?.trim() === ${JSON.stringify(words)});
  const on = ${words.startsWith('#') ? `[document.getElementById(${JSON.stringify(words.slice(1))})].find((one) => one?.checkVisibility())` : `[...document.querySelectorAll('button, [role=button], [role=combobox], [role=tab], [role=radio], [role=menuitemradio], [role=option], summary, a, label')].find(says)
    ?? [...document.querySelectorAll('body *')].findLast(says)`};
  // (A menu may choose as the button goes down, and hear no click.)
  for (const [Kind, type] of [[PointerEvent, 'pointerdown'], [MouseEvent, 'mousedown'], [PointerEvent, 'pointerup'], [MouseEvent, 'mouseup']]) on?.dispatchEvent(new Kind(type, { bubbles: true, cancelable: true, composed: true, button: 0 }));
  on?.click();
  return !!on;
})()`;

/** Scrolls the first element the selector fits into sight: whether there was one. */
const brought = (part: string) => `(() => { const on = document.querySelector(${JSON.stringify(part)}); on?.scrollIntoView(); return !!on; })()`;

/** Takes away all of the page but the first element the selector fits, and what it stands in: whether there was one. */
export const alone = (part: string) => `(() => {
  const on = document.querySelector(${JSON.stringify(part)});
  for (let one = on; one && one !== document.body; one = one.parentElement) for (const other of [...one.parentElement.children]) if (other !== one) other.remove();
  return !!on;
})()`;

// What a page that showed nothing is, for the author: its first words, and its first pictures as written.
const MET = `JSON.stringify({ words: (document.body?.innerText ?? '').replace(/\\s+/g, ' ').slice(0, 300), pictures: [...document.images].slice(0, 6).map((i) => i.cloneNode().outerHTML.slice(0, 300)) })`;
