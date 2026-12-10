// tools/record.ts — the recorder (tester.md, Recordings and Cases): a package's cases run in the host's runner
// (runner/start.ts), where what is recorded already is free and the rest is asked of the site once, recorded and
// counted. Each case's `asks` and the answer it gave are written for its author to read and accept.
import { join } from 'node:path';
import { manifestFaults } from './host.ts';
import { develop, type Start } from './runner/start.ts';
import type { Result } from './runner/shapes.ts';
import { writeAnswer, writeCase, type Package } from './store.ts';

/** Records the cases named (none: every case). */
export async function record(pkg: Package, names: string[], o: Start = {}): Promise<Result> {
  const cases = pkg.cases.filter((c) => !names.length || names.includes(c.name));
  if (!cases.length) throw new Error(names.length ? `no case named ${names.join(', ')}` : 'the package has no case yet');
  const faults = manifestFaults(pkg.manifest);
  if (faults.length) throw new Error(`the manifest doesn't fit:\n${faults.map((f) => `  ${f.point} ${f.at} ${f.says}`).join('\n')}`);
  const result = await develop(pkg, 'record', cases, o);
  const dir = join(pkg.dir, 'cases');
  for (const ran of result.ran) {
    const { gives: _gives, throws: _throws, ...kept } = cases.find((c) => c.name === ran.name)!;
    if (ran.error) writeCase(dir, { ...kept, asks: ran.asks, throws: ran.error.code });
    else {
      writeAnswer(dir, `${ran.name}.answer.json`, ran.value ?? null);
      writeCase(dir, { ...kept, asks: ran.asks, gives: `${ran.name}.answer.json` });
    }
  }
  return result;
}
