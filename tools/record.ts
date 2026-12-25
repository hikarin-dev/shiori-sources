// tools/record.ts — the recorder (tester.md, Recordings and Cases): a package's cases run in the host's runner
// (runner/start.ts), where what is recorded already is free and the rest is asked of the site once, recorded and
// counted. Each case's `asks` and the answer it gave are written for its author to read and accept.
//
// A recording never makes the source's own fault the answer a case expects. A call that failed as `changed` with
// no site's answer behind it (its code threw, or what it answered didn't fit the model) isn't written: the case is
// left as it was, and the run says so. Where a site's answer truly is what the source can't read, its author
// writes `throws` by hand.
//
// Nor does it make the site turning the source away the answer: a check, a throttle, a ban, a used-up quota or no answer
// leaves the case as it was, and so does a sign-in asked of a case that runs signed in. That answer isn't kept, so the
// next record asks the site and not it.
//
// A case that runs signed in (`signedIn`) is recorded only once the owner has signed in, and its recordings say so.
// A run that has one first asks the package's signed-in `account` case afresh, so the recorder learns whose account it
// is and writes what is the owner's as its stand-ins, as a token is, wherever the run meets it (runner/personal.ts): no
// one's name, id or credentials stay here.
import { join } from 'node:path';
import { manifestFaults } from './host.ts';
import { develop, type Start } from './runner/start.ts';
import type { Ran, Result } from './runner/shapes.ts';
import { REFUSED } from './checks.ts';
import { forget, writeAnswer, writeCase, type Package } from './store.ts';

/** Whether a failure is the source's own: `changed`, with no status of a site's answer behind it. */
export const ownFault = (error: NonNullable<Ran['error']>): boolean => error.code === 'changed' && error.status === undefined;

/** Records the cases named (none: every case). `unwritten` names the cases left as they were, each with why. */
export async function record(pkg: Package, names: string[], o: Start = {}): Promise<Result & { unwritten: { name: string; why: string }[] }> {
  const named = pkg.cases.filter((c) => !names.length || names.includes(c.name));
  const account = pkg.cases.find((c) => c.signedIn && c.call === 'account');
  const cases = account && named.some((c) => c.signedIn) ? [account, ...named.filter((c) => c !== account)] : named;
  if (!named.length) throw new Error(names.length ? `no case named ${names.join(', ')}` : 'the package has no case yet');
  const faults = manifestFaults(pkg.manifest);
  if (faults.length) throw new Error(`the manifest doesn't fit:\n${faults.map((f) => `  ${f.point} ${f.at} ${f.says}`).join('\n')}`);
  const result = await develop(pkg, 'record', cases, o);
  const dir = join(pkg.dir, 'cases');
  const unwritten: { name: string; why: string }[] = [];
  for (const ran of result.ran) {
    const c = cases.find((one) => one.name === ran.name)!;
    const { gives: _gives, throws: _throws, ...kept } = c;
    if (ran.error && ownFault(ran.error)) unwritten.push({ name: ran.name, why: `the source failed in its own code, not on a site's answer: ${ran.error.message}` });
    else if (ran.error && (REFUSED.includes(ran.error.code) || (ran.error.code === 'sign-in' && c.signedIn))) {
      unwritten.push({ name: ran.name, why: `the site turned the source away ("${ran.error.code}"), which no case expects: ${ran.error.message}` });
      if (ran.asks.length) forget(pkg, ran.asks.at(-1)!);
    } else if (ran.error) writeCase(dir, { ...kept, asks: ran.asks, throws: ran.error.code });
    else {
      writeAnswer(dir, `${ran.name}.answer.json`, ran.value ?? null);
      writeCase(dir, { ...kept, asks: ran.asks, gives: `${ran.name}.answer.json` });
    }
  }
  return { ...result, unwritten };
}
