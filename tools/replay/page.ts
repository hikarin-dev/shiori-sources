// tools/replay/page.ts — the tester's page. It runs where sources run: each case's call goes to the source in
// a walled frame of its own, through the library's host half itself (the same gate, budget and checks a host
// runs). In replay the sender and the site pages answer from recordings and the clock is the page's own, so pace
// and back-off are checked without waiting. In live the sender is the one the tester was started with.
import {
  Budgets, PictureCap, Source, SourceError, VirtualClock, asSourceError, initFor, isCode, openFrame, paceOf, realClock,
  type Card, type Clock, type Finding, type How, type Incoming, type Item, type Json, type Outgoing, type PictureAnswer, type Sender,
  type SourceHost, type TrafficEntry,
} from '../host.ts';
import { exchangeKey, type Asked, type Exchanged, type Input, type Loaded, type LoadedExchange, type Outcome, type Output, type PictureSeen, type Ran, type RefSeen } from './shapes.ts';

type Port = Parameters<typeof Source.open>[1];
/** What the tester's own process sends for the page, in live: the request as handed, the answer with its body in base64. */
type Send = (request: Omit<Outgoing, 'signal'>) => Promise<{ status: number; url: string; headers: Record<string, string>; bytes: string; recording: string } | { failed: string }>;
const REFS = 12;   // refs of one answer the plain calls are tried on

const fromBase64 = (text: string) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
const hex = (bytes: ArrayBuffer) => [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');
const keyOf = (r: { method: string; url: string; body?: string }) => `${r.method} ${r.url}\n${r.body ?? ''}`;

async function seen(value: unknown): Promise<Json> {
  const picture = value as Partial<PictureAnswer> | null;
  if (picture && picture.bytes instanceof ArrayBuffer) {
    const out: PictureSeen = { picture: true, type: picture.type!, width: picture.width!, height: picture.height!, size: picture.bytes.byteLength, sha256: hex(await crypto.subtle.digest('SHA-256', picture.bytes)) };
    return out as unknown as Json;
  }
  return (value === undefined ? null : value) as Json;
}

function invoke(source: Source, call: string, args: Json[], fresh: boolean): Promise<unknown> {
  const ask = { fresh };
  const [a, b, c] = args;
  switch (call) {
    case 'list': return source.list(a as string, b ?? null, c as How | undefined, ask);
    case 'search': return source.search(a as string, b ?? null, c as How | undefined, ask);
    case 'detailsOf': return source.detailsOf(a as unknown as Card[]);
    case 'item': return source.item(a as string, b, ask);
    case 'chapters': return source.chapters(a as string, b ?? null, c);
    case 'pages': return source.pages(a as string, b, ask);
    case 'page': return source.pagePicture({ picture: a! });
    case 'cover': return source.coverPicture(a!);
    case 'thumbs': return source.thumbs(a as string, b ?? null, c);
    case 'archive': return source.archive(a as string, b);
    case 'account': return source.account();
    case 'derive': return source.derive(a!);
    case 'link': return source.link(a as string, b);
    case 'reads': return source.reads(a as string);
    case 'shortId': return source.shortId(a as string);
    case 'moved': return source.moved(a as string, b ?? null);
    default: return Promise.reject(new Error(`there is no call "${call}"`));
  }
}

async function run(input: Input, send: Send | undefined): Promise<Output> {
  const { manifest } = input;
  const byKey = new Map<string, Loaded>(input.recordings.map((r) => [keyOf(r.request), r]));
  const byExchange = new Map<string, LoadedExchange>(input.exchanges.map((e) => [exchangeKey(e.exchange), e]));
  const ran: Ran[] = [];
  let calls: string[] = [];

  for (const c of input.cases) {
    const named = c.asks.map((name) => input.recordings.find((r) => r.name === name)).find((r) => r);
    const virtual = input.mode === 'replay' ? new VirtualClock(Date.parse(named?.at ?? '') || Date.UTC(2026, 0, 1)) : null;
    const clock: Clock = virtual ?? realClock;
    let asked: Asked[] = [];
    let exchanged: Exchanged[] = [];
    let told: Outcome['told'] = [];
    // Where the next request or exchange stands among what the call asked.
    const turn = () => asked.length + exchanged.length;
    const findings: Ran['findings'] = [];
    const traffic: TrafficEntry[] = [];

    const sender: Sender = {
      async send(request: Outgoing): Promise<Incoming> {
        const { signal: _signal, ...plain } = request;
        // A report is never sent from here, in any mode: what it says would be of a stand-in, not of a transfer.
        if (request.tell) {
          told.push({ url: request.url, ...(request.body !== undefined ? { body: request.body } : {}) });
          return { status: 204, url: request.url, headers: {}, read: async () => new ArrayBuffer(0) };
        }
        const entry: Asked = { ...plain, picture: request.cache, at: clock.now(), recording: null, seq: turn() };
        asked.push(entry);
        let answer: { status: number; url: string; headers: Record<string, string>; bytes: Uint8Array };
        if (send) {
          const got = await send(plain);
          if ('failed' in got) throw new TypeError(got.failed);
          entry.recording = got.recording;
          answer = { ...got, bytes: fromBase64(got.bytes) };
        } else {
          const recording = byKey.get(keyOf(request));
          if (!recording) throw new TypeError('never recorded');
          entry.recording = recording.name;
          answer = { ...recording.answer, bytes: fromBase64(recording.bytes) };
        }
        entry.status = answer.status;
        return {
          status: answer.status, url: answer.url, headers: answer.headers,
          async read(most) { if (answer.bytes.length > most) throw new RangeError('too long'); return answer.bytes.slice().buffer as ArrayBuffer; },
        };
      },
    };
    const host: SourceHost = {
      sender, clock,
      secret: async () => undefined,
      arrange: async () => { throw new Error('this tester doesn\'t arrange pictures yet'); },
      // A site page's exchange is answered from its recording: in replay no page exists (requests.md, Site pages).
      async page(_id, name, route, value) {
        const entry: Exchanged = { page: name, route, ...(value !== undefined ? { value } : {}), at: clock.now(), recording: null, seq: turn() };
        exchanged.push(entry);
        const recorded = byExchange.get(exchangeKey(entry));
        if (!recorded) throw new SourceError('unavailable', 'an exchange with a site page that was never recorded');
        entry.recording = recorded.name;
        const { answer } = recorded;
        if (answer.ok) return answer.value;
        throw new SourceError(isCode(answer.code) ? answer.code : 'changed', answer.message, answer.status !== undefined ? { status: answer.status } : {});
      },
      setting: async (_source, id) => c.settings?.[id],
      ...(virtual ? { hold: () => virtual.hold() } : {}),
      finding: (_id, call, finding: Finding) => { findings.push({ ...finding, call }); },
    };
    const budget = new Budgets({ clock, cap: new PictureCap(6), log: (entry) => traffic.push(entry) }).for(manifest, paceOf(manifest.pace), manifest.buckets ?? []);
    const frame = await openFrame(document, input.boot, input.source, initFor(manifest, host));
    const outcome = async (work: () => Promise<unknown>): Promise<Outcome> => {
      asked = [];
      exchanged = [];
      told = [];
      const mine = asked, pages = exchanged, said = told;
      try { return { value: await seen(await work()), asked: mine, exchanged: pages, told: said }; } catch (thrown) {
        const error = asSourceError(thrown);
        return { error: { code: error.code, message: error.message }, asked: mine, exchanged: pages, told: said };
      }
    };
    try {
      const source = await Source.open(manifest, frame.port as unknown as Port, budget, host);
      calls = [...source.has];
      const first = await outcome(() => invoke(source, c.call, c.args, false));
      const again = await outcome(() => invoke(source, c.call, c.args, true));

      // What an answer's refs say with no request: each one's link, what that link reads back as, and its short id.
      const refs: RefSeen[] = [];
      const value = first.value as { ref?: unknown; items?: unknown; chapters?: unknown; extra?: Json } | null;
      const items = (Array.isArray(value?.items) ? value.items : c.call === 'item' && value ? [value] : []) as Partial<Item>[];
      const noted = await outcome(async () => {
        const one = async (ref: string, of: 'item' | 'chapter', kept: Json | undefined) => {
          try {
            const link = await source.link(ref, kept, of);
            refs.push({ ref, of, link, reads: link ? (await source.reads(link)) as unknown as Json : null, short: await source.shortId(ref, of) });
          } catch (thrown) { refs.push({ ref, of, error: asSourceError(thrown).message }); }
        };
        for (const item of items.slice(0, REFS)) {
          if (typeof item.ref !== 'string') continue;
          if (c.call !== 'chapters') await one(item.ref, 'item', item.extra);
          else await one(item.ref, 'chapter', item.extra);
          for (const chapter of (item.chapters ?? []).slice(0, REFS)) await one(chapter.ref, 'chapter', chapter.extra);
        }
      });
      const derived = c.call === 'item' && value && 'extra' in value ? await outcome(() => source.derive(value.extra!)) : undefined;
      if (derived) derived.asked = [...derived.asked];
      ran.push({ name: c.name, ...first, again, findings, refs, ...(derived ? { derived } : {}), traffic });
      if (noted.asked.length) refs.push({ ref: '', of: 'item', error: `a call that makes no request asked for ${noted.asked.length}` });
      source.close();
    } catch (thrown) {
      return { calls, ran, failed: `the source didn't open: ${asSourceError(thrown).message}` };
    } finally { frame.close(); }
  }
  return { calls, ran };
}

(globalThis as unknown as { shioriTester: unknown }).shioriTester = {
  run: (input: Input) => run(input, (globalThis as unknown as { shioriSend?: Send }).shioriSend),
};
