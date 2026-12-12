// tools/replay/calls.ts — a case's call, made on the library's own Source, and its answer as a case compares it. The
// tester's page (replay) and the development start's runner page (record and live) both run a case through these.
import type { Card, How, Json, PictureAnswer, Source } from '../host.ts';
import type { PictureSeen } from './shapes.ts';

const hex = (bytes: ArrayBuffer) => [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');

/** An answer as a case holds it: a picture by its type, its size and the hash of its bytes, anything else as it is. */
export async function seen(value: unknown): Promise<Json> {
  const picture = value as Partial<PictureAnswer> | null;
  if (picture && picture.bytes instanceof ArrayBuffer) {
    const out: PictureSeen = { picture: true, type: picture.type!, width: picture.width!, height: picture.height!, size: picture.bytes.byteLength, sha256: hex(await crypto.subtle.digest('SHA-256', picture.bytes)) };
    return out as unknown as Json;
  }
  return (value === undefined ? null : value) as Json;
}

/** Which rule of `refs` a ref a case names is read by: a chapter's where the case says `"chapter"`, else an item's. */
const ofRef = (said: Json | undefined): 'item' | 'chapter' => (said === 'chapter' ? 'chapter' : 'item');

/**
 * A case's call on `source`, with its arguments; `fresh` asks past what the source kept. `link` and `shortId` are the
 * library's, which read a ref by its rule in `refs`: a case names a chapter's ref by `"chapter"` after the ref and what
 * it kept (`link`: `[ref, kept, "chapter"]`, `kept` null for none; `shortId`: `[ref, "chapter"]`).
 */
export function invoke(source: Source, call: string, args: Json[], fresh: boolean): Promise<unknown> {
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
    case 'link': return source.link(a as string, b ?? undefined, ofRef(c));
    case 'reads': return source.reads(a as string);
    case 'shortId': return source.shortId(a as string, ofRef(b));
    case 'moved': return source.moved(a as string, b ?? null);
    default: return Promise.reject(new Error(`there is no call "${call}"`));
  }
}
