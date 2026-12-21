// tools/replay/page.ts — the tester's page. It runs where sources run: each case's call goes to the source in
// a walled frame of its own, through the library's host half itself (the same gate, budget and checks a host
// runs). The sender and the site pages answer from recordings and the clock is the page's own, so pace and
// back-off are checked without waiting. Nothing here reaches a site: record and live run in a host's runner.
import {
  Budgets, PictureCap, Source, SourceError, VirtualClock, asSourceError, initFor, isCode, openFrame, paceOf,
  type Finding, type Incoming, type Item, type Json, type Outgoing, type Sender, type SourceHost, type TrafficEntry,
} from '../host.ts';
import { invoke, seen } from './calls.ts';
import { KEY, exchangeKey, exchangeTurn, recordingKey, requestKey, signedInBySession, type Asked, type Exchanged, type Input, type Loaded, type LoadedExchange, type Outcome, type Output, type Ran, type RefSeen } from './shapes.ts';

type Port = Parameters<typeof Source.open>[1];
const REFS = 12;   // refs of one answer the plain calls are tried on

const fromBase64 = (text: string) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));

async function run(input: Input): Promise<Output> {
  const { manifest } = input;
  const byKey = new Map<string, Loaded>(input.recordings.map((r) => [recordingKey(r, manifest), r]));
  const byExchange = new Map<string, LoadedExchange>(input.exchanges.map((e) => [exchangeTurn(e.exchange, e.nth), e]));
  const ran: Ran[] = [];
  let calls: string[] = [];

  for (const c of input.cases) {
    const named = c.asks.map((name) => input.recordings.find((r) => r.name === name)).find((r) => r);
    const clock = new VirtualClock(Date.parse(named?.at ?? '') || Date.UTC(2026, 0, 1));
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
        // A report is never sent from here: what it says would be of a stand-in, not of a transfer.
        if (request.tell) {
          told.push({ url: request.url, ...(request.body !== undefined ? { body: request.body } : {}) });
          return { status: 204, url: request.url, headers: {}, read: async () => new ArrayBuffer(0) };
        }
        const entry: Asked = { ...plain, picture: request.cache, at: clock.now(), recording: null, seq: turn() };
        asked.push(entry);
        // A signed-in case finds what was recorded signed in, and a signed-out one what wasn't.
        const recording = byKey.get(requestKey(request, signedInBySession(manifest, c.signedIn, request.session)));
        if (!recording) throw new TypeError('never recorded');
        entry.recording = recording.name;
        const answer = { ...recording.answer, bytes: fromBase64(recording.bytes) };
        entry.status = answer.status;
        return {
          status: answer.status, url: answer.url, headers: answer.headers,
          async read(most) { if (answer.bytes.length > most) throw new RangeError('too long'); return answer.bytes.slice().buffer as ArrayBuffer; },
        };
      },
    };
    const host: SourceHost = {
      sender, clock,
      // A case that runs signed in is handed the key as its recordings have it, "<key>", so a key sent as a parameter
      // finds its recording; any other, none.
      secret: async () => (c.signedIn ? KEY : undefined),
      arrange: async () => { throw new Error('this tester doesn\'t arrange pictures yet'); },
      // A site page's exchange is answered from its recording: no page exists here (requests.md, Site pages).
      async page(_id, name, route, value) {
        const entry: Exchanged = { page: name, route, ...(value !== undefined ? { value } : {}), at: clock.now(), recording: null, seq: turn() };
        // The nth ask of the same in this call is answered by the nth answer recorded.
        const nth = exchanged.filter((e) => exchangeKey(e) === exchangeKey(entry)).length + 1;
        exchanged.push(entry);
        const recorded = byExchange.get(exchangeTurn(entry, nth));
        if (!recorded) throw new SourceError('unavailable', 'an exchange with a site page that was never recorded');
        entry.recording = recorded.name;
        const { answer } = recorded;
        if (answer.ok) return answer.value;
        throw new SourceError(isCode(answer.code) ? answer.code : 'changed', answer.message, { ...(answer.status !== undefined ? { status: answer.status } : {}), ...(answer.page !== undefined ? { page: answer.page } : {}) });
      },
      // No recording holds a site's check, where a page earns its pass (the recorder keeps none), so none is asked here.
      async pass(_id, name) { throw new SourceError('check', `the page "${name}" earns no pass in replay`); },
      setting: async (_source, id) => c.settings?.[id],
      hold: () => clock.hold(),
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
  run: (input: Input) => run(input),
};
