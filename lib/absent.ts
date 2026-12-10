// absent.ts — "absence is absence" (model.md S2.2). A field the site doesn't give is left out: never empty
// text, an empty list, or a site's placeholder for nothing. `text` and `lines` clean a value or answer
// `undefined`; `compact` drops what came out as nothing, so a source builds an answer with no `if`.

// What sites print where they have nothing to say. Compared in lower case, the whole text only.
const PLACEHOLDERS = new Set([
  'unknown',
  'n/a',
  '-',
  '--',
  '–',
  '—',
  '?',
  '??',
  '...',
  '…',
  'none',
  'null',
  'undefined',
  'nil',
  '不明',
]);

// Characters that take no room and only get in the way of comparing names.
const INVISIBLE = /[​-‍⁠﻿]/g;

const nothing = (s: string) => s === '' || PLACEHOLDERS.has(s.toLowerCase());

/** One line of plain text: whitespace collapsed, trimmed. `undefined` for nothing or a placeholder. */
export function text(value: unknown): string | undefined {
  if (typeof value === 'number') return Number.isFinite(value) ? String(value) : undefined;
  if (typeof value !== 'string') return undefined;
  const s = value.replace(INVISIBLE, '').replace(/\s+/g, ' ').trim();
  return nothing(s) ? undefined : s;
}

/** Plain text that keeps its lines: spaces collapsed within each line, lines trimmed, runs of blank lines
 *  folded to one blank line (the model splits paragraphs by a blank line). `undefined` for nothing. */
export function lines(value: unknown): string | undefined {
  if (typeof value !== 'string') return text(value);
  const s = value.replace(INVISIBLE, '').replace(/\r\n?/g, '\n')
    .split('\n').map((line) => line.replace(/[^\S\n]+/g, ' ').trim()).join('\n')
    .replace(/\n{3,}/g, '\n\n').trim();
  return nothing(s) ? undefined : s;
}

const empty = (v: unknown) =>
  v === undefined || v === null || (typeof v === 'number' && Number.isNaN(v))
  || (typeof v === 'string' && v.trim() === '')
  || (Array.isArray(v) && v.length === 0)
  || (typeof v === 'object' && v !== null && !Array.isArray(v) && Object.getPrototypeOf(v) === Object.prototype
    && Object.keys(v).length === 0);

/** The object without its fields that are nothing: `undefined`, `null`, empty text, an empty list or an
 *  empty object. Lists are first filtered of their `undefined` entries. One level deep. */
export function compact<T extends object>(value: T): T {
  const out: Record<string, unknown> = {};
  for (const [key, v] of Object.entries(value)) {
    const kept = Array.isArray(v) ? v.filter((entry) => entry !== undefined) : v;
    if (!empty(kept)) out[key] = kept;
  }
  return out as T;
}
