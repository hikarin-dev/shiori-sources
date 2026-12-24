// tools/runner/personal.ts — what of the owner a run that records signed in meets, and what stands in for it in what is
// recorded (tester.md, Recordings). As a token is (recorder.ts), it is written and handed on as its stand-in, and put
// back in what goes out, so the site is asked what it would be and replay asks what was recorded.
//
// - Whose account it is: the values an account answer names (its name, login, slug, email; its id), learnt from the
//   site's JSON answers to a signed-in `account` case and from what the source answered, at the answer's top or in the
//   one object it wraps them in, never in a list. A text of 3 characters or more stands in as "<account>" (the first, its
//   name where it gives one), then "<account-2>", …; a number of 3 digits or more as 100000001, 100000002, …. Each is
//   found wherever it stands on its own (not inside a longer word or number), as written, as JSON writes it and as an
//   address carries it.
// - The session's own values: the value of each cookie the source's sign-in kept (pasted, or set in its window), handed
//   in by the development start, which reads them from the runner's session and nowhere else. A number of 3 digits or
//   more stands in as an account's id does; any other value of 3 characters or more as "<session>", then "<session-2>",
//   …. They are found as the account's values are, and stand in before anything is learnt.
// - Credentials in addresses: the value of a parameter that signs a link or carries a token (SECRET), in what a
//   signed-in request was answered, stands in as the parameter's name and a few characters of its hash ("sig-1a2b3c4d").
// - Credentials in a page's script: the value a signed-in page's script gives a name that carries a key or a token
//   (SCRIPTED: `var apikey = "…"`, `"csrf_token": "…"`, `token: '…'`), 8 characters or more, stands in the same way
//   ("apikey-1a2b3c4d").
// - Credentials in a redirect's path: a long opaque segment (PASS: 24 characters or more of letters, digits and
//   `-_.~=%+`, with a letter and a digit) of the address a signed-in request was redirected to (a download's signed pass),
//   learnt from the redirect's `location` (`redirected`), stands in as "pass-1a2b3c4d" wherever it's met from then on:
//   in that header, in the request that follows it, and in what that request was answered with.
import { createHash } from 'node:crypto';

/** What stands for the account's name in a recording. */
export const ACCOUNT = '<account>';
/** What stands for a value of the session's own (a cookie its sign-in kept). */
export const SESSION = '<session>';
/** The parameters whose values are credentials. */
export const SECRET = ['sig', 'signature', 'token', 'access_token', 'auth', 'hmac', 'session', 'sid'];
// The keys whose values are the owner's, names first; and those an account answer wraps them in.
const NAMES = ['name', 'username', 'user_name', 'display_name', 'displayName', 'login', 'handle', 'slug', 'email'];
const IDS = ['id', 'user_id', 'userId', 'uid', 'member_id', 'memberId'];
const WRAPS = ['user', 'account', 'me', 'profile', 'member', 'data', 'result', 'attributes'];
const FIRST_NUMBER = 100000001;
/** The names a page's script keeps a credential under. */
export const SCRIPTED = ['api_key', 'apikey', 'api-key', 'access_token', 'auth_token', 'authtoken', 'csrf', 'csrf_token', 'csrftoken',
  'xsrf', 'xsrf_token', 'secret', 'session_id', 'sessionid', 'sid', 'token'];
/** A path segment that is a pass, in the address a signed-in request was redirected to. */
export const PASS = /^(?=[\w.~=%+-]*[A-Za-z])(?=[\w.~=%+-]*\d)[\w.~=%+-]{24,}$/;

export interface Personal {
  /** Learns whose account it is from an account answer: JSON as text, or the value itself. */
  learn(answer: unknown): void;
  /** Learns the passes in the path of `location`, where a signed-in request was redirected to. */
  redirected(location: string): void;
  /** What a request the source makes carries in its path or its body: an item's own token (hexadecimal digits) there is in the recording's
   *  own name, and in what the case is asked with, so it stands as it is in every answer too. One hidden before stays hidden. */
  opened(sent: string): void;
  /**
   * The owner's values and, where `signed`, the credentials in addresses, as their stand-ins. `bytes`: the text is a
   * body read as single bytes, so a value is looked for as its UTF-8. `html`: the text is a page's markup, so a value is
   * looked for as markup escapes it too, and a stand-in is written as markup escapes it (`&lt;account&gt;`), to be read
   * from the page as the text it is. `met`: only a credential met before stands in, as for what the source answered: one no
   * recording hid is in a recording as it is (an item's own token in its page's address), and replay answers that.
   */
  scrub(text: string, signed: boolean, bytes?: boolean, html?: boolean, met?: boolean): string;
  /** The stand-ins in what goes out, as what they stand for. */
  unscrub(text: string): string;
}

const escaped = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const alone = (form: string) => new RegExp(`(?<![\\p{L}\\p{N}_])${escaped(form)}(?![\\p{L}\\p{N}_])`, 'gu');
const asBytes = (text: string) => Buffer.from(text, 'utf8').toString('latin1');
const MARKUP: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' };
const markup = (text: string) => text.replace(/[&<>"']/g, (c) => MARKUP[c]!);
const PARAM = new RegExp(`((?:[?&;]|\\\\u0026|&amp;)(?:${SECRET.join('|')})=)([^&#"'\\s<>\\\\]+)`, 'gi');
// A script's `var name = "value"` (let, const), or `name: "value"` with the name quoted or not; group 1 is the name, 3 the value.
const NAMED = `(?<![\\w$-])(?:var|let|const)\\s+(${SCRIPTED.join('|')})\\s*=\\s*|(?<![\\w$-])["']?(${SCRIPTED.join('|')})["']?\\s*:\\s*`;
const SCRIPT = new RegExp(`((?:${NAMED})(["']))([A-Za-z0-9+/=_.~-]{8,})(?=\\4)`, 'gi');
// A form's own proof of the session it was made for (CSRF): "name" first, then its value, as pages write it.
const FORM = /(\bname="[^"]*(?:csrf|xsrf|authenticity)[^"]*"[^<>]*?\b(?:content|value)=")([^"]{8,})(?=")/gi;

export function personal(session: string[] = []): Personal {
  // What is the owner's, and what stands in for it.
  const pairs: { real: string; stand: string }[] = [];
  const add = (real: string, stand: () => string) => { if (!pairs.some((p) => p.real === real || p.stand === real)) pairs.push({ real, stand: stand() }); };
  // How many stand in already: as numbers, or as texts starting `<name`.
  const count = (kind: 'number' | string) => pairs.filter((p) => (kind === 'number' ? /^\d+$/.test(p.stand) : p.stand.startsWith(`<${kind}`))).length;
  const nth = (name: string) => (count(name) ? `<${name}-${count(name) + 1}>` : `<${name}>`);
  const one = (value: unknown, name = 'account') => {
    if ((typeof value === 'number' && Number.isInteger(value) && value >= 100) || (typeof value === 'string' && /^\d{3,}$/.test(value))) {
      add(String(value), () => String(FIRST_NUMBER + count('number')));
    } else if (typeof value === 'string' && value.trim().length >= 3) add(value, () => nth(name));
  };
  for (const value of session) one(value, 'session');
  const walk = (value: unknown, wrapped: boolean) => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return;
    const of = value as Record<string, unknown>;
    for (const key of [...NAMES, ...IDS]) one(of[key]);
    if (!wrapped) for (const key of WRAPS) walk(of[key], true);
  };
  // Each value's forms, with its stand-in's: as written, as JSON writes it, as an address carries it (and in a page's
  // markup, as markup escapes it, every stand-in escaped); the longest first, so a value within another (a login within
  // an email) leaves the other whole.
  const forms = (bytes: boolean, html: boolean) => pairs.flatMap(({ real, stand: plain }) => {
    const stand = html ? markup(plain) : plain;
    const all: [string, string][] = [[real, stand], [JSON.stringify(real).slice(1, -1), stand], [encodeURIComponent(real), encodeURIComponent(plain)], ...(html ? [[markup(real), stand] as [string, string]] : [])];
    const once = new Map<string, string>();
    for (const [form, standing] of all) if (!once.has(bytes ? asBytes(form) : form)) once.set(bytes ? asBytes(form) : form, standing);
    return [...once];
  }).sort(([a], [b]) => b.length - a.length);
  // The credentials met, by their stand-ins.
  const secrets = new Map<string, string>();
  const hashOf = (value: string) => createHash('sha256').update(value).digest('hex');
  const hashed = (name: string, value: string) => `${name.toLowerCase()}-${hashOf(value).slice(0, 8)}`;
  // A `token` a script or a JSON answer names may be an item's own, which a source reads and checks the form of: one of
  // hexadecimal digits alone stands in as as many of its hash's.
  const named = (name: string, value: string) => (/^token$/i.test(name) && /^[0-9a-f]{8,64}$/.test(value) ? hashOf(value).slice(0, value.length) : hashed(name, value));
  // The passes learnt from redirects, and their stand-ins: found wherever they're met.
  const passes = new Map<string, string>();
  // The items' tokens requests carry in the open.
  const open = new Set<string>();

  return {
    learn(answer) {
      let value = answer;
      if (typeof value === 'string') { try { value = JSON.parse(value) as unknown; } catch { return; } }
      walk(value, false);
    },
    redirected(location) {
      const path = URL.parse(location, 'https://example.invalid/')?.pathname ?? '';
      for (const segment of path.split('/')) {
        if (!PASS.test(segment) || passes.has(segment) || secrets.has(segment)) continue;
        const stand = hashed('pass', segment);
        passes.set(segment, stand);
        secrets.set(stand, segment);
      }
    },
    opened(sent) {
      for (const [value] of sent.matchAll(/(?<!\w)[0-9a-f]{8,64}(?!\w)/g)) if (![...secrets].flat().includes(value)) open.add(value);
    },
    scrub(text, signed, bytes = false, html = false, met = false) {
      let out = [...passes].reduce((acc, [real, stand]) => acc.split(real).join(stand), text);
      out = forms(bytes, html).reduce((acc, [real, stand]) => acc.replace(alone(real), () => stand), out);
      const standIn = (name: string, value: string, of = hashed) => {
        if (open.has(value) || secrets.has(value) || (met && ![...secrets.values()].includes(value))) return value;
        const stand = of(name, value);
        secrets.set(stand, value);
        return stand;
      };
      if (html) out = out.replace(FORM, (_all, at: string, value: string) => at + standIn('csrf', value));
      if (signed) {
        out = out.replace(PARAM, (_all, at: string, value: string) => at + standIn(at.replace(/^.*?([a-z_]+)=$/i, '$1'), value));
        out = out.replace(SCRIPT, (_all, at: string, declared: string | undefined, keyed: string | undefined, _quote: string, value: string) => at + standIn(declared ?? keyed!, value, named));
      }
      return out;
    },
    unscrub(text) {
      let out = [...secrets].reduce((acc, [stand, real]) => acc.split(stand).join(real), text);
      for (const { real, stand } of pairs) {
        out = out.replace(alone(stand), () => real);
        if (encodeURIComponent(stand) !== stand) out = out.split(encodeURIComponent(stand)).join(encodeURIComponent(real));
      }
      return out;
    },
  };
}
