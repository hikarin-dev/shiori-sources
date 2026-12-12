// tools/record.ts — the recorder (tester.md, Recordings and Cases): a package's cases run in the host's runner
// (runner/start.ts), where what is recorded already is free and the rest is asked of the site once, recorded and
// counted. Each case's `asks` and the answer it gave are written for its author to read and accept.
//
// A recording never makes the source's own fault the answer a case expects. A call that failed as `changed` with
// no site's answer behind it (its code threw, or what it answered didn't fit the model) isn't written: the case is
// left as it was, and the run says so. Where a site's answer truly is what the source can't read, its author
// writes `throws` by hand.
//
// A case that runs signed in (`signedIn`) is recorded only once the owner has signed in, and its recordings say so.
// Where it asks whose account it is, the name the site gave is written as "<account>" in its recordings and its answer,
// as a token is: no one's name stays here.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { manifestFaults } from './host.ts';
import { develop, type Start } from './runner/start.ts';
import type { Ran, Result } from './runner/shapes.ts';
import { writeAnswer, writeCase, type Package } from './store.ts';

/** Whether a failure is the source's own: `changed`, with no status of a site's answer behind it. */
export const ownFault = (error: NonNullable<Ran['error']>): boolean => error.code === 'changed' && error.status === undefined;

/** Records the cases named (none: every case). `unwritten` names the cases left as they were, each with why. */
export async function record(pkg: Package, names: string[], o: Start = {}): Promise<Result & { unwritten: { name: string; why: string }[] }> {
  const cases = pkg.cases.filter((c) => !names.length || names.includes(c.name));
  if (!cases.length) throw new Error(names.length ? `no case named ${names.join(', ')}` : 'the package has no case yet');
  const faults = manifestFaults(pkg.manifest);
  if (faults.length) throw new Error(`the manifest doesn't fit:\n${faults.map((f) => `  ${f.point} ${f.at} ${f.says}`).join('\n')}`);
  const result = await develop(pkg, 'record', cases, o);
  const dir = join(pkg.dir, 'cases');
  const unwritten: { name: string; why: string }[] = [];
  for (const ran of result.ran) {
    const c = cases.find((one) => one.name === ran.name)!;
    const { gives: _gives, throws: _throws, ...kept } = c;
    if (c.signedIn && c.call === 'account') anonymous(pkg.recordings, ran);
    if (ran.error && ownFault(ran.error)) unwritten.push({ name: ran.name, why: `the source failed in its own code, not on a site's answer: ${ran.error.message}` });
    else if (ran.error) writeCase(dir, { ...kept, asks: ran.asks, throws: ran.error.code });
    else {
      writeAnswer(dir, `${ran.name}.answer.json`, ran.value ?? null);
      writeCase(dir, { ...kept, asks: ran.asks, gives: `${ran.name}.answer.json` });
    }
  }
  return { ...result, unwritten };
}

/** The account name a signed-in `account` case answered, written as "<account>" in the bodies of the recordings it asked, and in its answer. */
export function anonymous(dir: string, ran: Ran): void {
  const name = (ran.value as { name?: unknown } | null | undefined)?.name;
  if (typeof name !== 'string' || !name || name === ACCOUNT) return;
  // A body is read as single bytes, so what isn't the name stays byte for byte; the name is looked for as its UTF-8,
  // as written and as JSON writes it.
  const forms = [...new Set([name, JSON.stringify(name).slice(1, -1)])].map((form) => Buffer.from(form, 'utf8').toString('latin1'));
  const scrub = (text: string) => forms.reduce((out, form) => out.split(form).join(ACCOUNT), text);
  for (const asked of ran.asks) {
    const file = join(dir, `${asked}.recording.json`);
    let recording: { answer: { body?: string; headers: Record<string, string> } };
    try { recording = JSON.parse(readFileSync(file, 'utf8')) as typeof recording; } catch { continue; }
    // (A picture holds no text.)
    if (!recording.answer.body) continue;
    const body = join(dir, recording.answer.body);
    const bytes = Buffer.from(scrub(readFileSync(body).toString('latin1')), 'latin1');
    if (recording.answer.headers['content-length'] !== undefined) recording.answer.headers['content-length'] = String(bytes.length);
    writeFileSync(body, bytes);
    writeFileSync(file, `${JSON.stringify(recording, null, 2)}\n`);
  }
  ran.value = { ...(ran.value as object), name: ACCOUNT };
}
/** What stands for an account's name in a recording. */
export const ACCOUNT = '<account>';
