// tools/sender.ts — how the tester asks a real site, for now: a plain sender of its own, counted against the
// budget of live requests (tester.md). It fits only a site with no session and no site page. Once a host's
// runner can be started for development the recorder and `live` ask through that, and this file goes.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { declaredHosts, type Manifest, type Outgoing } from './host.ts';
import { nameOf, readRecordings, recordingsDir, standIn, writeRecording } from './store.ts';
import type { Loaded } from './replay/shapes.ts';

/** Live requests for a build of a source. The number is this repository's, and only the owner changes it. */
export const LIVE_REQUESTS = 60;
/** The name a request carries from here. It says what this is, and poses as nothing. */
const NAME = 'sources-tester/1.0';
const KEPT = ['content-type', 'content-length', 'content-range', 'last-modified', 'retry-after', 'location'];

export type Sent = { status: number; url: string; headers: Record<string, string>; bytes: string; recording: string } | { failed: string };

const spentFile = (id: string) => join(recordingsDir(id), 'spent.json');
export const spent = (id: string): number => (existsSync(spentFile(id)) ? (JSON.parse(readFileSync(spentFile(id), 'utf8')) as { spent: number }).spent : 0);

/**
 * A sender for one run. What was already recorded is answered from the store, free, unless `fresh`; anything
 * else is asked of the site once in a run, counted, and recorded unless `keep` is false. It stops when the
 * budget is spent.
 */
export function plainSender(id: string, manifest: Manifest, o: { fresh?: boolean; keep?: boolean } = {}) {
  const have = new Map<string, Loaded>(o.fresh ? [] : readRecordings(recordingsDir(id)).map((r) => [r.name, r]));
  const hosts = declaredHosts(manifest.hosts);
  const always = [...KEPT,
    ...(manifest.signs ?? []).flatMap((s) => [s.header, typeof s.wait === 'object' ? s.wait.header : undefined]).filter((h): h is string => !!h),
    ...(manifest.buckets ?? []).flatMap((b) => (b.hold ? [b.hold.remaining, b.hold.resume] : []))];
  // What's kept of an answer's headers: what the library reads, and what its host's rule lets the source read.
  const keep = (url: string) => [...always, ...(hosts.ruleFor(new URL(url))?.sees ?? [])].map((h) => h.toLowerCase());
  let live = 0;
  const send = async (request: Omit<Outgoing, 'signal'>): Promise<Sent> => {
    if (request.tell) return { failed: 'the tester sends no report' };
    const asked = { method: request.method, url: request.url, ...(request.body !== undefined ? { body: request.body } : {}) };
    const kept = have.get(nameOf(asked));
    if (kept) return { ...kept.answer, bytes: kept.bytes, recording: kept.name };
    const count = spent(id);
    if (count >= LIVE_REQUESTS) return { failed: `the budget of ${LIVE_REQUESTS} live requests is spent` };
    mkdirSync(recordingsDir(id), { recursive: true });
    writeFileSync(spentFile(id), `${JSON.stringify({ spent: count + 1 })}\n`);
    live++;
    const headers = { ...request.headers, ...(request.referer ? { referer: request.referer } : {}), ...(request.origin ? { origin: request.origin } : {}) };
    let response: Response;
    try {
      response = await fetch(request.url, { method: request.method, headers: { ...headers, 'user-agent': NAME }, ...(request.body !== undefined ? { body: request.body } : {}), redirect: 'manual', signal: AbortSignal.timeout(60_000) });
    } catch (thrown) { return { failed: String(thrown) }; }
    const real = new Uint8Array(await response.arrayBuffer());
    const bytes = standIn(real) ?? real;
    // The body is as decoded here, so the length the answer said is the decoded one's.
    const answered: Record<string, string> = { ...Object.fromEntries(response.headers), 'content-length': String(bytes.length) };
    delete answered['content-encoding'];
    const answer = { status: response.status, url: response.url || request.url, headers: answered, bytes };
    const recording: Loaded = o.keep === false
      ? { request: { ...asked, headers }, answer: { ...answer, body: '' }, at: new Date().toISOString(), name: nameOf(asked), bytes: Buffer.from(bytes).toString('base64') }
      : writeRecording(recordingsDir(id), { ...asked, headers }, answer, keep(request.url));
    have.set(recording.name, recording);
    return { ...recording.answer, bytes: recording.bytes, recording: recording.name };
  };
  return { send, live: () => live };
}
