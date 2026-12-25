// tools/runner/recorder.ts — what the host's runner sent and got back, recorded (tester.md, Recordings). It stands
// between the runner page and the main process's handlers of the installed sources (desktop/source-library/surface.ts)
// for the calls that reach a site: a request ('sources:send', then 'sources:read' for its body) and an exchange with a
// site page ('sources:page'). So what is recorded is what the host's own sender and site pages sent and were answered.
//
// - In `record`, what is recorded already is answered from the recordings, and never reaches the site; the rest is
//   asked through the host and written. In `live`, everything is asked, and nothing is written. A recording whose
//   picture isn't on this computer counts as not recorded: it's asked again, and its picture written to the store.
// - A report (`h.tell`) is never sent: it would be of a stand-in picture. It is answered at once, and noted.
// - An answer's body is read whole here before its head is handed on, so a picture is handed on as its stand-in, of
//   the length it says: what the case answers is what replay will.
// - Of an answer's headers, a recording keeps those the library or the source reads. A token a site page earns is
//   recorded as a stand-in ("token-1"), and put in its place wherever a request carried it, so no token is kept and
//   replay sends what was recorded. A route that earns a token is always asked of the page: a stand-in earns nothing.
// - A request's headers are kept as it went out: what the source set, the referer and origin its host's rule declares,
//   and what the host attached by itself, as placeholders: the app's name as "<client>", the session's cookies as
//   "<session>", and the person's key as "<key>", wherever the request carried it (a header, or a parameter). Where an
//   answer's text holds the key or a token, it is written, and handed on, with the placeholder in its place.
// - A request asked for a case that runs signed in is recorded as such (`signedIn`). One that went signed in by the
//   session (a sign-in in a window, or by pasting cookies) is another request than the same one signed out, as one with
//   the key is: each is recorded apart, and a signed-in case is never answered from a signed-out recording.
// - In `record`, what is the owner's stands in too (personal.ts): whose account it is, learnt by the signed-in `account`
//   case (asked afresh, never answered from the recordings, and run first: record.ts), wherever the run meets it; and
//   the credentials in the addresses a signed-in request was answered with, and the passes in the path it was redirected
//   to. The stand-ins are handed on, and put back in what goes out to the site.
// - The site's check, answered where a page of the source's earns its pass (`earns: 'session'`), is handed on and kept
//   nowhere: the gate has the page pass it and asks again, and the answer to that is what is recorded. (Kept, it would
//   answer the retry, and such a page may hold the address of whoever asked.)
// - In every mode, the values of the cookies the source's sign-in kept (`session`, read from the runner's session by
//   main.ts) stand in the same way, from the first: in what is recorded and handed on, and in what a case answered, the
//   words it failed with and the reports it made, so none reaches a recording, an answer or a report.
import type { IpcMainInvokeEvent } from 'electron';
import type { Asked } from '../../../desktop/source-library/sender.ts';
import type { PageAnswer } from '../../../desktop/source-library/site-pages.ts';
import { meaning, type Manifest } from '../host.ts';
import { exchangeName, isMarkup, keptHeaders, nameOf, readExchanges, readRecordings, rescrub, standIn, writeExchange, writeRecording } from '../store.ts';
import { KEY, exchangeKey, signedInBySession, type Exchange, type Loaded, type LoadedExchange } from '../replay/shapes.ts';
import type { Json } from '../host.ts';
import { personal } from './personal.ts';
import type { Ran } from './shapes.ts';

export type Handler = (event: IpcMainInvokeEvent, ...args: any[]) => unknown;
type Head = { status: number; url: string; headers: Record<string, string> };
type Read = { bytes: ArrayBuffer } | { over: true } | { failed: string };

/** The longest body read here: a picture's cap (L1.7). The gate holds each answer to its own. */
const WHOLE = 64 * 1024 * 1024;
const buffer = (bytes: Uint8Array) => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;

export interface Recorder {
  /** The handlers that stand in front of the main process's own, by channel. */
  handlers: Record<string, Handler>;
  /**
   * A case begins: what it asks is noted from here. `signedIn`: the case runs signed in. `learns`: it says whose account
   * it is, and is asked afresh.
   */
  begin(signedIn?: boolean, learns?: boolean): void;
  /**
   * The case has ended with `value`, or failed with `error`: the recordings it asked for in order, how many of them were
   * exchanges, the reports it made, and its value or its failure, with what is the owner's standing in.
   */
  end(value?: Json, error?: Ran['error']): { asks: string[]; pages: number; told: { url: string; body?: string }[]; value?: Json; error?: Ran['error'] };
  /** `text` (what the runner page said) with what is the owner's standing in. */
  scrubbed(text: string): string;
}

export function recorder(o: { mode: 'record' | 'live'; dir: string; pictures: string; manifest: Manifest; real(channel: string): Handler; session?: string[] }): Recorder {
  const record = o.mode === 'record';
  const have = new Map<string, Loaded>(record ? readRecordings(o.dir, o.pictures).filter((r) => !r.missing).map((r) => [r.name, r]) : []);
  const exchanged = new Map<string, LoadedExchange>(record ? readExchanges(o.dir).map((e) => [e.name, e]) : []);
  const earning = new Set((o.manifest.pages ?? []).flatMap((p) => (typeof p.earns === 'object' ? [`${p.name}\n${p.earns.from}`] : [])));
  const passes = (o.manifest.pages ?? []).some((p) => p.earns === 'session');
  // Whether an answer is of the moment, not of what was asked: the site's check, for a page of the source's to pass (one
  // whose sign names a page is a person's), or its word to slow down. Kept, it would answer the case from then on.
  const passing = (address: string, head: Head, body: string) => {
    const url = URL.parse(address);
    const says = url && meaning(o.manifest.signs, { url, status: head.status, headers: head.headers, text: body, length: body.length }, { home: o.manifest.home, now: Date.now() });
    return says?.is === 'throttled' || says?.is === 'banned' || (passes && says?.is === 'check' && !says.page);
  };
  // Each token a page earned in this run, and its stand-in.
  const tokens = new Map<string, string>();
  // What is the owner's: in `record`, and in any run that meets the values of the session's own cookies.
  const mine = record || o.session?.length ? personal(o.session) : null;
  const scrub = (text: string, bytes = false, html = false, met = false) => {
    const out = [...tokens].reduce((acc, [token, stand]) => acc.split(token).join(stand), text);
    return mine ? mine.scrub(out, signedIn, bytes, html, met) : out;
  };
  const unscrub = (text: string) => (mine ? mine.unscrub(text) : text);
  const json = (value: Json, how: (text: string) => string): Json => JSON.parse(how(JSON.stringify(value))) as Json;
  // The key the gate attached to a request, taken out of the header or the parameter it went in, to be scrubbed as "<key>".
  const key = o.manifest.auth?.key;
  const [before = '', after = ''] = (key?.format ?? '{key}').split('{key}');
  const keyOf = (asked: Asked): string | undefined => {
    if (!key) return undefined;
    if (key.param) return URL.parse(asked.url)?.searchParams.get(key.param) ?? undefined;
    const value = asked.headers[key.header!];
    return value?.startsWith(before) && value.endsWith(after) ? value.slice(before.length, value.length - after.length) : undefined;
  };
  // The body of each answer this side has read, by the runner page's number for its request, until the page reads it.
  const held = new Map<number, Read>();
  // A request still out, by the same number: how its place among what the case asked is emptied.
  const out = new Map<number, () => void>();
  let asks: (string | null)[] = [];
  let pages = 0;
  let told: { url: string; body?: string }[] = [];
  let signedIn = false, learns = false;
  // How often the case has asked each exchange.
  let times = new Map<string, number>();
  // A request or an exchange takes its place among what the case asked as it's asked, so `asks` is in the order
  // the source asked, whatever order the answers come in. Where the site gave nothing to keep (the request
  // failed, or its body couldn't be read), its place is emptied.
  const place = (name: string) => { const list = asks, at = list.push(name) - 1; return () => { list[at] = null; }; };

  const send: Handler = async (event, id, asked: Asked, ask: number): Promise<Head> => {
    if (asked.tell) {
      told.push({ url: asked.url, ...(asked.body !== undefined ? { body: asked.body } : {}) });
      held.set(ask, { bytes: new ArrayBuffer(0) });
      return { status: 204, url: asked.url, headers: {} };
    }
    const secret = keyOf(asked);
    if (secret) tokens.set(secret, KEY);
    const headers = {
      ...asked.headers, ...(asked.referer ? { referer: asked.referer } : {}), ...(asked.origin ? { origin: asked.origin } : {}),
      ...(asked.as === 'client' ? { 'user-agent': '<client>' } : {}), ...(asked.session ? { cookie: '<session>' } : {}),
    };
    const request = {
      method: asked.method, url: scrub(asked.url), ...(asked.body !== undefined ? { body: scrub(asked.body) } : {}),
      headers: Object.fromEntries(Object.entries(headers).map(([name, value]) => [name, scrub(value)])),
    };
    // Signed in by the session, it's another request than the same one signed out, recorded apart.
    const bySession = signedInBySession(o.manifest, signedIn, asked.session);
    const name = nameOf(request, bySession);
    mine?.opened(`${URL.parse(asked.url)?.pathname ?? ''} ${asked.body ?? ''}`);
    const unplace = place(name);
    const kept = learns ? undefined : have.get(name);
    if (kept) {
      held.set(ask, { bytes: buffer(Buffer.from(kept.bytes, 'base64')) });
      return { status: kept.answer.status, url: kept.answer.url, headers: kept.answer.headers };
    }
    let head: Head, read: Read;
    out.set(ask, unplace);
    try {
      const sent = mine ? { ...asked, url: unscrub(asked.url), ...(asked.body !== undefined ? { body: unscrub(asked.body) } : {}), headers: Object.fromEntries(Object.entries(asked.headers).map(([n, v]) => [n, unscrub(v)])) } : asked;
      head = await o.real('sources:send')(event, id, sent, ask) as Head;
      read = await o.real('sources:read')(event, ask, WHOLE) as Read;
    } catch (thrown) { unplace(); throw thrown; } finally { out.delete(ask); }
    // A pass in the path a signed-in request is redirected to stands in from here, in the request that follows it too.
    if (mine && signedIn && head.status >= 300 && head.status < 400 && head.headers.location) mine.redirected(head.headers.location);
    if (!('bytes' in read)) { unplace(); held.set(ask, read); return head; }
    const real = new Uint8Array(read.bytes);
    const picture = standIn(real);
    if (!picture && passing(asked.url, head, Buffer.from(real).toString('utf8'))) { unplace(); held.set(ask, read); return head; }
    if (learns && !picture) mine?.learn(Buffer.from(real).toString('utf8'));
    // (Read as single bytes, so whatever isn't the key, a token or the owner's comes back byte for byte.)
    const bytes = picture ?? (tokens.size || mine ? new Uint8Array(Buffer.from(scrub(Buffer.from(real).toString('latin1'), true, isMarkup(head.headers['content-type'])), 'latin1')) : real);
    // The body is as the sender decoded it, so the length an answer says is the decoded one's.
    const answered: Record<string, string> = { ...Object.fromEntries(Object.entries(head.headers).map(([n, v]) => [n, scrub(v)])), 'content-length': String(bytes.length) };
    delete answered['content-encoding'];
    held.set(ask, { bytes: buffer(bytes) });
    if (!record) return { ...head, headers: answered };
    const written = writeRecording(o.dir, o.pictures, request, { status: head.status, url: scrub(head.url), headers: answered, bytes }, keptHeaders(o.manifest, asked.url), signedIn, bySession);
    have.set(name, written);
    return { status: head.status, url: head.url, headers: written.answer.headers };
  };

  const read: Handler = async (event, ask: number, most: number) => {
    const body = held.get(ask);
    if (!body) return o.real('sources:read')(event, ask, most);
    held.delete(ask);
    return 'bytes' in body && body.bytes.byteLength > most ? { over: true } : body;
  };
  // (One the gate gave up on, slow to come, was no part of the answer: the try after it is.)
  const stop: Handler = async (event, ask: number) => { out.get(ask)?.(); return held.delete(ask) ? undefined : o.real('sources:stop')(event, ask); };

  const page: Handler = async (event, id, name: string, route: string, value: unknown): Promise<PageAnswer> => {
    const sent: Exchange['exchange'] = { page: String(name), route: String(route), ...(value !== undefined ? { value: value as Exchange['exchange']['value'] } : {}) };
    // The same asked again in this case (a page asked until it's ready) is another exchange: the nth ask, the nth answer.
    const nth = (times.get(exchangeKey(sent)) ?? 0) + 1;
    times.set(exchangeKey(sent), nth);
    const named = exchangeName(sent, nth);
    const earns = earning.has(`${sent.page}\n${sent.route}`);
    const kept = exchanged.get(named);
    pages++;
    const unplace = place(named);
    if (kept && !earns && !learns) return kept.answer as PageAnswer;
    let answer: PageAnswer;
    try { answer = await o.real('sources:page')(event, id, name, route, value === undefined ? value : json(value as Json, unscrub)) as PageAnswer; } catch (thrown) { unplace(); throw thrown; }
    if (mine && answer.ok && !earns) {
      if (learns) mine.learn(answer.value);
      answer = { ok: true, value: json(answer.value, scrub) };
    }
    let recorded: Exchange['answer'] = answer;
    if (earns && answer.ok && typeof answer.value === 'string' && answer.value) {
      if (!tokens.has(answer.value)) tokens.set(answer.value, `token-${tokens.size + 1}`);
      recorded = { ok: true, value: tokens.get(answer.value)! };
    }
    if (record) exchanged.set(named, writeExchange(o.dir, sent, recorded, nth));
    return answer;
  };

  return {
    handlers: { 'sources:send': send, 'sources:read': read, 'sources:stop': stop, 'sources:page': page },
    begin(signed = false, learning = false) { asks = []; pages = 0; told = []; signedIn = signed; learns = learning; times = new Map(); },
    end(value, error) {
      const asked = asks.filter((name): name is string => name !== null);
      // What the source said is the account's name, where the site's answers didn't: it stands in from now on, and in
      // the bodies this case recorded.
      if (learns && mine && value !== undefined) {
        mine.learn(value);
        if (record) for (const name of asked) rescrub(o.dir, name, scrub);
      }
      return {
        asks: asked, pages, told: told.map((t) => ({ url: scrub(t.url), ...(t.body !== undefined ? { body: scrub(t.body) } : {}) })),
        ...(value !== undefined ? { value: json(value, (text) => scrub(text, false, false, true)) } : {}), ...(error ? { error: { ...error, message: scrub(error.message) } } : {}),
      };
    },
    scrubbed: (text) => scrub(text),
  };
}
