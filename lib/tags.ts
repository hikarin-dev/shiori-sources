// tags.ts — tags with their kinds (model.md: the app parses nothing out of a name, so a source says each tag's
// kind), and a series' status in any of the words sites use for it.
import type { Status, TagKind } from './host.ts';
import { text } from './absent.ts';

export type Tag = { kind: TagKind; name: string };

// The namespaces archive sites share, in full and in their one-letter search forms.
const NAMESPACES: Record<string, TagKind> = {
  tag: 'tag',
  female: 'tag:female', f: 'tag:female',
  male: 'tag:male', m: 'tag:male',
  mixed: 'tag:mixed', x: 'tag:mixed',
  other: 'other', o: 'other', misc: 'other',
  parody: 'parody', series: 'parody', p: 'parody',
  character: 'character', c: 'character',
  group: 'group', circle: 'group', g: 'group',
  cosplayer: 'cosplayer', cos: 'cosplayer',
  genre: 'genre',
  theme: 'theme',
  demographic: 'demographic',
  format: 'format',
  magazine: 'magazine',
  publisher: 'publisher',
  event: 'event',
  location: 'location',
};
// Namespaces that are fields of the model, not tags: an artist is one of `people`, a language is `language`,
// a kind of work is `category`.
const NOT_TAGS = new Set(['artist', 'a', 'language', 'l', 'category', 'type', 'reclass', 'uploader']);

/** `{ kind, name }` with the name cleaned and in lower case, or `undefined` for no name. */
export function tag(kind: TagKind, name: unknown): Tag | undefined {
  const n = text(name)?.toLowerCase();
  return n ? { kind, name: n } : undefined;
}

/** "female:glasses" as `{ kind: 'tag:female', name: 'glasses' }`, by `namespaces` over the shared ones. A
 *  namespace that names a field of the model (artist, language) is `undefined`; a text with no namespace, or
 *  with a word before its colon that isn't one ("re:zero"), is a plain tag. */
export function namespaced(value: unknown, namespaces?: Record<string, TagKind>): Tag | undefined {
  const s = text(value);
  if (!s) return undefined;
  const colon = s.indexOf(':');
  if (colon > 0) {
    const space = s.slice(0, colon).trim().toLowerCase();
    const kind = namespaces && Object.hasOwn(namespaces, space) ? namespaces[space]
      : Object.hasOwn(NAMESPACES, space) ? NAMESPACES[space] : undefined;
    if (kind) return tag(kind, s.slice(colon + 1));
    if (NOT_TAGS.has(space)) return undefined;
  }
  return tag('tag', s);
}

// A series' status, by the words sites write for it. Compared in lower case, spaces, hyphens and
// underscores as one space.
const STATUS_WORDS: Record<string, Status> = {
  'ongoing': 'ongoing', 'on going': 'ongoing', 'publishing': 'ongoing', 'releasing': 'ongoing',
  'serializing': 'ongoing', 'serialising': 'ongoing', 'updating': 'ongoing', 'in progress': 'ongoing',
  '連載中': 'ongoing', '连载中': 'ongoing', '連載': 'ongoing', '连载': 'ongoing', '연재중': 'ongoing', '연재': 'ongoing',
  'berjalan': 'ongoing', 'en curso': 'ongoing', 'en emisión': 'ongoing', 'publicándose': 'ongoing',
  'em andamento': 'ongoing', 'em lançamento': 'ongoing', 'en cours': 'ongoing', 'выпускается': 'ongoing',
  'продолжается': 'ongoing', 'đang tiến hành': 'ongoing',
  'completed': 'completed', 'complete': 'completed', 'finished': 'completed', 'ended': 'completed',
  '完結': 'completed', '完结': 'completed', '已完结': 'completed', '已完結': 'completed', '완결': 'completed',
  'tamat': 'completed', 'selesai': 'completed', 'finalizado': 'completed', 'completado': 'completed',
  'completo': 'completed', 'concluído': 'completed', 'terminé': 'completed', 'terminado': 'completed',
  'завершён': 'completed', 'завершен': 'completed', 'окончен': 'completed', 'hoàn thành': 'completed',
  'hiatus': 'hiatus', 'on hiatus': 'hiatus', 'on hold': 'hiatus', 'paused': 'hiatus', '休載': 'hiatus', '休载': 'hiatus', '휴재': 'hiatus',
  'en pausa': 'hiatus', 'hiato': 'hiatus', 'en pause': 'hiatus', 'заморожен': 'hiatus',
  'cancelled': 'cancelled', 'canceled': 'cancelled', 'discontinued': 'cancelled', 'dropped': 'cancelled',
  'abandoned': 'cancelled', '打ち切り': 'cancelled', '중단': 'cancelled', 'cancelado': 'cancelled',
  'abandonado': 'cancelled', 'annulé': 'cancelled', 'abandonné': 'cancelled',
};

/** A site's word for a series' status as the model's, in any letter case. `undefined` for a word it doesn't know. */
export function status(word: unknown): Status | undefined {
  const s = text(word)?.normalize('NFKC').toLowerCase().replace(/[\s_-]+/g, ' ');
  return s && Object.hasOwn(STATUS_WORDS, s) ? STATUS_WORDS[s] : undefined;
}
