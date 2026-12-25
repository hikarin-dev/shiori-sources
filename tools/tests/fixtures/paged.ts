// fixtures/paged.ts — the made-up package with site pages (fixtures/paged/): its manifest, as its author would write
// it, and the stand-in site it asks, over https on loopback (the desktop tests' own stand-in, desktop/tests/fixtures/
// mock-site.ts). Every name in them is one set aside for examples.
import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import { mockSite } from '../../../../desktop/tests/fixtures/mock-site.ts';
import type { Manifest } from '../../host.ts';

export const PAGED_DIR = join(import.meta.dirname, 'paged');
/** The module the tools' tests hand the development start, to reach the stand-in site (runner/shapes.ts Prepare). */
export const STAND_IN = join(import.meta.dirname, 'stand-in.ts');

export const pagedManifest = (more: Partial<Manifest> = {}): Manifest => ({
  spec: '1.0', id: 'paged', name: 'Paged', home: 'https://www.example.org', kind: 'series', adult: false, languages: ['en'],
  hosts: [
    { host: 'www.example.org', session: true, referer: 'https://www.example.org/' },
    { host: 'api.example.org', as: 'client' },
    'img.example.org',
  ],
  pace: { interval: 200, images: 2, basis: { from: 'published', url: 'https://www.example.org/limits' } },
  pages: [
    { name: 'reader', url: 'https://www.example.org/reader', run: 'read', routes: ['list'] },
    { name: 'gate', url: 'https://www.example.org/reader', run: 'gate', routes: ['token'], earns: { from: 'token', header: 'x-token', on: ['api.example.org'], refused: [403] } },
  ],
  lists: ['popular', 'latest'], refs: { item: { link: '{home}/title/{ref}', reads: ['{home}/title/{ref}'] } }, gives: ['cover', 'description'],
  ...more,
});

/** The made-up key the tests' owner enters (key-hidden.ts). */
export const MADE_UP_KEY = 'made-up-key-0123456789';
/** The made-up cookies the tests' owner pastes (paste-hidden.ts), by name. */
export const MADE_UP_COOKIES = { member: '73519', pass: 'made-up-pass-0123abcd' };

/** A whole picture, as the site serves one. */
export const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');

/** One request as the stand-in site saw it. */
export interface Seen { host: string; path: string; cookie: string | null; token: string | null; key: string | null }

/**
 * The stand-in site. Its page holds the site's own client: a list read by the page itself (its latest not ready on
 * the first ask), and a token it asks the site for. Its API answers only a token it gave, and its profile (`/me`) and its signed links to a work (`/users/<id>/archive/`) only a key; its page lists set a cookie on a
 * first visit; its page at `/check` passes a check by itself (its own request there must come as the page sent it), without which (`checked`) no page list is given; its pictures are whole; the pages of `never` are never answered. Changed (`changed`), its items lose their summary. `seen` is the
 * truth of what reached it.
 */
export async function standInSite() {
  const seen: Seen[] = [];
  const tokens = new Set<string>();
  // (`helper`: the site leaves a service worker in the browser of who opens its page, as a site may, and lets no page frame
  // that page once the check is passed. `asksPerson`: the check doesn't pass by itself.)
  const state = { changed: false, member: '', checked: false, helper: false, asksPerson: false };
  const page = `<!doctype html><meta charset="utf-8"><title>Reader</title><script>
    window.siteClient = {
      asked: {},
      async list(kind) { if (kind === 'latest' && (this.asked[kind] = (this.asked[kind] || 0) + 1) === 1) return { items: [] }; return { items: [{ ref: 'a1', title: 'Listed ' + kind }] }; },
      async token() { return (await fetch('/token')).text(); },
    };</script>`;
  const site = await mockSite((req, res) => {
    const host = String(req.headers.host).replace(/:\d+$/, ''), path = req.url ?? '/';
    seen.push({ host, path, cookie: req.headers.cookie ?? null, token: (req.headers['x-token'] as string | undefined) ?? null, key: req.headers.authorization ?? null });
    const json = (value: unknown) => res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(value));
    if (host === 'www.example.org' && state.checked && (path === '/check' || path.startsWith('/pages/')) && !/(?:^|; )passed=1/.test(req.headers.cookie ?? '')) {
      res.writeHead(403, { 'content-type': 'text/html', 'x-frame-options': 'DENY' }).end(`<!doctype html><title>Just checking</title><script>setTimeout(async () => { if (!(await fetch('/check/verify', { method: 'POST' })).ok) return; document.cookie = 'passed=1; Path=/; Secure; SameSite=None; Partitioned; Max-Age=3600'; location.reload(); }, 300)</script>`);
    } else if (path === '/check/verify') res.writeHead(!state.asksPerson && req.headers.origin === 'https://www.example.org' && req.headers.referer === 'https://www.example.org/check' ? 200 : 403).end();
    else if (host === 'www.example.org' && path === '/helper.js') res.writeHead(200, { 'content-type': 'text/javascript' }).end(`addEventListener('fetch', (e) => { if (e.request.mode === 'navigate') e.respondWith(fetch(e.request)); });`);
    else if (host === 'www.example.org' && path === '/check' && state.helper) res.writeHead(200, { 'content-type': 'text/html', 'content-security-policy': "frame-ancestors 'none'" }).end('<!doctype html><title>Passed</title><script>navigator.serviceWorker.register("/helper.js")</script>');
    else if (host === 'www.example.org' && path === '/check') res.writeHead(200, { 'content-type': 'text/html' }).end('<!doctype html><title>Passed</title><img src="/check/never">');
    // (A picture of the page's that never comes, so the page never ends loading.)
    else if (path === '/check/never') return;
    else if (host === 'www.example.org' && path === '/reader') res.writeHead(200, { 'content-type': 'text/html' }).end(page);
    else if (host === 'www.example.org' && (path === '/sign-in' || path === '/sign-in?visit')) {
      // Signing in sets a member's cookie for 30 days, or, asked with ?visit, gives the visitor's own a member's value (kept
      // as `state.member`), as a site that gives every visitor its session cookie does; and an advert's counter for ten
      // minutes.
      const member = path.endsWith('?visit') ? `visit=${state.member = randomUUID()}` : `signed=${randomUUID()}`;
      res.writeHead(200, { 'content-type': 'text/html', 'set-cookie': [`${member}; Path=/; Secure; Max-Age=2592000`, `counter=${randomUUID()}; Path=/; Secure; Max-Age=600`] }).end('<!doctype html><title>Sign in</title><p>Signed in.');
    }
    else if (host === 'www.example.org' && path === '/whoami') {
      // Who is signed in, by the member's cookies, as a site that says its member's number and more on its pages.
      const cookie = (name: string) => new RegExp(`(?:^|; )${name}=([^;]*)`).exec(req.headers.cookie ?? '')?.[1];
      json(cookie('member') && cookie('pass') ? { name: 'Made Up Member', member: cookie('member'), said: `member ${cookie('member')}, pass ${cookie('pass')}` } : {});
    }
    else if (host === 'www.example.org' && path === '/token') { const token = `tok-${randomUUID()}`; tokens.add(token); res.writeHead(200, { 'content-type': 'text/plain' }).end(token); }
    else if (host === 'www.example.org' && path === '/pages/never') { /* never answered */ }
    else if (host === 'www.example.org' && path.startsWith('/pages/')) {
      if (!req.headers.cookie?.includes('visit=')) res.setHeader('set-cookie', `visit=${randomUUID()}; Path=/; Secure; Max-Age=86400`);
      json([`https://img.example.org/${path.slice(7)}/1.png`]);
    } else if (host === 'api.example.org' && path.startsWith('/item/')) {
      if (!tokens.has(String(req.headers['x-token']))) { res.writeHead(403).end(); return; }
      json({ title: `Item ${path.slice(6)}`, ...(state.changed ? {} : { summary: 'About it.' }) });
    } else if (host === 'api.example.org' && path === '/me') {
      if (!req.headers.authorization?.startsWith('Key ')) { res.writeHead(401, { 'content-type': 'application/json' }).end('{"detail":"no key"}'); return; }
      json({ username: 'Made Up Person', about: 'Made Up Person reads here.', id: 48213, slug: 'made-up-person' });
    } else if (host === 'api.example.org' && path.startsWith('/users/48213/archive/')) {
      // A signed link to the whole work: whose it is, and a signature.
      if (!req.headers.authorization?.startsWith('Key ')) { res.writeHead(401).end(); return; }
      json({ url: `https://img.example.org/archive/${path.slice(21)}.zip?u=48213&sig=5f3a9c1e7b2d0a4c&expires=1893456000`, by: 'made-up-person' });
    } else if (host === 'img.example.org' && path.endsWith('.png')) res.writeHead(200, { 'content-type': 'image/png', 'content-length': String(PNG.length) }).end(PNG);
    else res.writeHead(404).end();
  });
  return { ...site, seen, tokens, state, close: () => { site.server.closeAllConnections(); site.server.close(); } };
}
