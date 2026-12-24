// tools/cases.ts — a case against what its run gave: the answer whole, the code it failed with, and exactly
// the recordings it lists, in order, its exchanges with site pages among them (tester.md, Cases).
import type { Json } from './host.ts';
import type { Case, Outcome, Ran } from './replay/shapes.ts';

/** JSON with its keys in order, so two values that are the same read the same. */
export const stable = (value: unknown): string => JSON.stringify(value, (_key, v: unknown) =>
  (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) : v));

/** The recordings a call asked for, requests and exchanges with site pages together, in the order it asked. */
export const recordingsOf = (o: Outcome): (string | null)[] => [...o.asked, ...o.exchanged].sort((a, b) => a.seq - b.seq).map((x) => x.recording);

/** Where two values first differ, and what each says there, in plain words. */
export function differs(now: Json, accepted: Json, at = ''): string {
  const inner = (v: Json) => typeof v === 'object' && v !== null;
  if (inner(now) && inner(accepted) && Array.isArray(now) === Array.isArray(accepted)) {
    const a = now as Record<string, Json>, b = accepted as Record<string, Json>;
    for (const key of new Set([...Object.keys(b), ...Object.keys(a)])) {
      if (stable(a[key]) !== stable(b[key])) return a[key] === undefined || b[key] === undefined ? `${at}${key} ${b[key] === undefined ? 'is new' : 'is gone'}` : differs(a[key], b[key], `${at}${key}.`);
    }
  }
  const short = (v: Json) => { const text = JSON.stringify(v); return text.length > 80 ? `${text.slice(0, 80)}…` : text; };
  return `${at.replace(/\.$/, '') || 'it'} is ${short(now)}, and was ${short(accepted)}`;
}

/** What is wrong between a case and its run, in plain words. Empty where it passes. */
export function caseFaults(c: Case, ran: Ran, answer: Json | undefined): string[] {
  const faults: string[] = [];
  if (c.throws) {
    if (!ran.error) faults.push(`it must fail as "${c.throws}", and it answered`);
    else if (ran.error.code !== c.throws) faults.push(`it must fail as "${c.throws}", and it failed as "${ran.error.code}": ${ran.error.message}`);
  } else if (ran.error) faults.push(`it failed as "${ran.error.code}": ${ran.error.message}`);
  else if (answer === undefined) faults.push('it has no accepted answer yet (`gives`)');
  else if (stable(ran.value) !== stable(answer)) faults.push(`its answer isn't the one accepted: ${differs(ran.value ?? null, answer)}`);

  for (const ask of ran.asked) if (ask.recording === null) faults.push(`it asked for a request that was never recorded: ${ask.method} ${ask.url}`);
  for (const e of ran.exchanged) if (e.recording === null) faults.push(`it asked the site page "${e.page}" for an exchange that was never recorded: ${e.route} ${JSON.stringify(e.value ?? null)}`);
  const asked = recordingsOf(ran).filter((name): name is string => name !== null);
  if (stable(asked) !== stable(c.asks)) faults.push(`it must ask for exactly ${c.asks.length} recording(s) in order, and asked for ${asked.length}: ${asked.join(', ') || 'none'}`);

  if (stable(ran.again.value) !== stable(ran.value) || ran.again.error?.code !== ran.error?.code) faults.push('asked again in the frame it had used, it answered otherwise (S1.4)');
  return faults;
}
