// numbers.ts — numbers in a site's wording: a chapter's number and volume read from its name (S2.6: only where
// the name plainly holds one, never a year or a date), and a count ("1.2k", "12 pages") as a whole number.

// Words that name the number after them as a chapter's (or an episode's), and as a volume's.
const CHAPTER_WORDS = ['chapter', 'chapitre', 'capítulo', 'capitulo', 'chương', 'chuong', 'episode', 'chap', 'cap',
  'ch', 'ep', 'bab', 'глава'];
const VOLUME_WORDS = ['volume', 'volumen', 'vol', 'tome', 'tomo', 'том'];

const NUMBER = String.raw`(\d+(?:\.\d+)?)`;
const words = (list: string[]) => list.map((w) => w.normalize('NFC')).join('|');
// A word counts only where it starts a word: "ch" in "march" names nothing.
const CHAPTER: RegExp[] = [
  new RegExp(String.raw`(?<!\p{L})(?:${words(CHAPTER_WORDS)})\.?\s*[:#]?\s*${NUMBER}`, 'u'),
  new RegExp(String.raw`第\s*${NUMBER}\s*[話话章回]`, 'u'),
  new RegExp(String.raw`(?:제\s*)?${NUMBER}\s*화`, 'u'),
  new RegExp(String.raw`(?:^|\s)#\s*${NUMBER}`, 'u'),
];
const VOLUME: RegExp[] = [
  new RegExp(String.raw`(?<!\p{L})(?:${words(VOLUME_WORDS)})\.?\s*[:#]?\s*(\d+)`, 'u'),
  new RegExp(String.raw`第?\s*(\d+)\s*[巻卷권]`, 'u'),
];
// A name that's a number alone, or a number before its title ("12", "12: The End", "12 - The End").
const BARE = new RegExp(String.raw`^${NUMBER}(?:$|\s*:|\s+[-–—]\s)`, 'u');
// A date among a name's figures: then no figure alone is a chapter's number.
const DATE_LIKE = /\d{4}\s*[-/.年년]\s*\d{1,2}\s*[-/.月월]\s*\d{1,2}|\d{1,2}\s*[-/.]\s*\d{1,2}\s*[-/.]\s*\d{2,4}/u;
// A bare number in these is as likely a year ("2026", "2026.12") as a chapter's.
const YEAR_FROM = 1900;
const YEAR_TO = 2099;

/** The chapter number and the volume a chapter's name plainly holds ("Vol.3 Ch.20" → `{ volume: 3, number: 20 }`).
 *  `{}` where it holds no plain number. */
export function chapterNumber(name: unknown): { number?: number; volume?: number } {
  if (typeof name !== 'string' && typeof name !== 'number') return {};
  const s = String(name).normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim();
  const out: { number?: number; volume?: number } = {};
  const volume = pick(VOLUME, s);
  if (volume !== undefined) out.volume = volume;
  let number = pick(CHAPTER, s);
  if (number === undefined && volume === undefined && !DATE_LIKE.test(s)) {
    const bare = BARE.exec(s);
    const n = bare ? Number(bare[1]) : undefined;
    if (n !== undefined && !(Math.trunc(n) >= YEAR_FROM && Math.trunc(n) <= YEAR_TO)) number = n;
  }
  if (number !== undefined) out.number = number;
  return out;
}

function pick(patterns: RegExp[], s: string): number | undefined {
  for (const re of patterns) {
    const m = re.exec(s);
    if (m) return Number(m[1]);
  }
  return undefined;
}

// What a count's last letter multiplies it by.
const SCALES: Record<string, number> = {
  k: 1e3,
  m: 1e6,
  b: 1e9,
  '千': 1e3,
  '万': 1e4,
  '萬': 1e4,
  '億': 1e8,
  '亿': 1e8,
};

// Digits in groups of three ("1,234", "1.234", "1 234"), a fraction, then a scale that ends a word.
const COUNT = /^(\d+(?:[ ,.'](?:\d{3}))*)(?:[.,](\d+))?(?:\s*([kmb千万萬億亿])(?!\p{L}))?/u;

/** A whole count from a site's wording ("1,234", "1.2k", "3.4M", "12 pages"). `undefined` for nothing or
 *  zero: a count the site doesn't give is left out (S2.2). */
export function count(value: unknown): number | undefined {
  let n: number | undefined;
  if (typeof value === 'number') n = value;
  else if (typeof value === 'string') {
    const m = COUNT.exec(value.normalize('NFKC').trim().toLowerCase());
    if (m) {
      const whole = m[1]!.replace(/[ ,.']/g, '');
      n = Number(m[2] ? `${whole}.${m[2]}` : whole) * (m[3] ? SCALES[m[3]]! : 1);
    }
  }
  if (n === undefined || !Number.isFinite(n) || n < 0) return undefined;
  return Math.round(n) || undefined;
}
