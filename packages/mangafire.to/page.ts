// page.ts — runs in MangaFire's own page, put in before the page's own scripts (`at: 'start'`). The site's API
// answers only requests its own client made: the client signs each one inside an obfuscated machine and decodes
// answers that come encoded. Nothing of that is copied here: the site's own client is borrowed and asked.
//
// How the client is found: axios, the site's HTTP library, gives every client it makes its own `interceptors` by
// plain assignment in its constructor. So, until the page is first asked (by then it has loaded and made its
// clients), a setter for that one name on Object.prototype sees every client the page makes, whatever its bundle
// calls it; it then gives the name back to the page. The API's client is the one with a base address and request
// steps of its own (scored: `/api` in its base first, then its steps). A request made through it is signed, sent
// and decoded exactly as the site's own are.
//
// One route, `get`: `{ path, params }`, a path of the API the source reads and plain values (a list of them, or one
// level of named ones, as `order[score]`). It checks first that the client is held, which may be asked again and
// sends nothing, then sends once. Its answer is `{ status, type, data }`: the decoded body, or what an error answer
// carried; where no client is held it fails, saying what the page holds instead.

type Steps = { use?: unknown; handlers?: unknown[] };
interface Client {
  request(config: { method: string; url: string; params: Record<string, unknown> }): Promise<Answered>;
  defaults?: { baseURL?: unknown };
  interceptors?: { request?: Steps; response?: Steps };
}
interface Answered { status?: unknown; headers?: Record<string, unknown>; data?: unknown }

const KEY = 'interceptors';
const clients: Client[] = [];
let hooked = false;

const isSteps = (v: unknown) => !!v && typeof (v as Steps).use === 'function';
if (!Object.getOwnPropertyDescriptor(Object.prototype, KEY)) {
  try {
    Object.defineProperty(Object.prototype, KEY, {
      configurable: true,
      enumerable: false,
      get() { return undefined; },
      set(this: Client, value: Client['interceptors']) {
        Object.defineProperty(this, KEY, { value, writable: true, enumerable: true, configurable: true });
        if (value && isSteps(value.request) && isSteps(value.response)) clients.push(this);
      },
    });
    hooked = true;
  } catch { /* the page holds the name already: nothing is seen */ }
}

/** Gives the name back to the page: what it assigns from now on is its own, as if nothing had been here. */
function release(): void {
  if (!hooked) return;
  hooked = false;
  const d = Object.getOwnPropertyDescriptor(Object.prototype, KEY);
  if (d && d.configurable && !('value' in d)) delete (Object.prototype as Record<string, unknown>)[KEY];
}

const steps = (s: Steps | undefined) => (Array.isArray(s?.handlers) ? s.handlers.filter(Boolean).length : 0);
/** The site's API client, where the page made one: a base address and request steps of its own. */
function apiClient(): Client | null {
  const usable = clients.filter((c) => typeof c.request === 'function' && c.defaults && c.defaults.baseURL);
  const score = (c: Client) => (/\/api\b/.test(String(c.defaults!.baseURL)) ? 4 : 0) + Math.min(2, steps(c[KEY]?.request)) + Math.min(1, steps(c[KEY]?.response));
  return usable.sort((a, b) => score(b) - score(a))[0] ?? null;
}

// The API's paths the source reads, and nothing else.
const PATH = /^\/(?:titles|titles\/[A-Za-z0-9]+(?:\/(?:chapters|volumes))?|(?:chapters|volumes)\/[A-Za-z0-9]+|tags)$/;
const NAME = /^[a-z][a-z0-9_]{0,31}$/i;
const plain = (v: unknown) => (typeof v === 'string' || (typeof v === 'number' && Number.isFinite(v)) || typeof v === 'boolean') && String(v).length <= 256;

function cleaned(value: unknown): { path: string; params: Record<string, unknown> } {
  const asked = (value ?? {}) as { path?: unknown; params?: unknown };
  const path = String(asked.path ?? '');
  if (!PATH.test(path)) throw new Error(`the page reads no API path "${path.slice(0, 80)}"`);
  const entries = Object.entries(asked.params && typeof asked.params === 'object' ? asked.params : {});
  if (entries.length > 24) throw new Error('too many parameters');
  const params: Record<string, unknown> = {};
  for (const [key, v] of entries) {
    if (!NAME.test(key)) throw new Error('a parameter\'s name isn\'t plain');
    if (plain(v)) params[key] = v;
    else if (Array.isArray(v) && v.length <= 64 && v.every(plain)) params[key] = [...v];
    else if (v && typeof v === 'object' && !Array.isArray(v)) {
      const inner = Object.entries(v);
      if (inner.length > 8 || !inner.every(([k, x]) => NAME.test(k) && plain(x))) throw new Error('a parameter\'s value isn\'t plain');
      params[key] = Object.fromEntries(inner);
    } else throw new Error('a parameter\'s value isn\'t plain');
  }
  return { path, params };
}

const answerOf = (a: Answered | undefined) => ({
  status: Number(a?.status) || 0,
  type: String(a?.headers?.['content-type'] ?? ''),
  data: (a?.data ?? null) as unknown,
});

export async function api(route: string, value: unknown) {
  if (route !== 'get') throw new Error(`the page serves no route "${route}"`);
  const { path, params } = cleaned(value);
  // Asked, the page has loaded: the clients it made are seen.
  release();
  const client = apiClient();
  if (!client) {
    const title = String(document.title || '').slice(0, 80);
    throw Object.assign(new Error(`the site's API client wasn't found in its page (${clients.length} clients seen; the page at ${location.pathname} is titled "${title}")`), { code: 'changed' });
  }
  try {
    return answerOf(await client.request({ method: 'get', url: path, params }));
  } catch (thrown) {
    const failed = thrown as { response?: Answered; message?: unknown };
    if (failed?.response) return answerOf(failed.response);
    throw Object.assign(new Error(`the site's client failed: ${String(failed?.message ?? thrown).slice(0, 200)}`), { code: 'unavailable' });
  }
}
