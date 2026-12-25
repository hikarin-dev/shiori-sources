// languages.ts — a site's word for a language as a BCP 47 code (S2.4: languages are codes). A site may write a
// code already (in any case, or a country's code for its language), the language's English name, or its own
// name for itself. A word that names no language ("Raw", "Translated") is `undefined`.

// The language's names, English and its own, with the spellings sites use. Compared without letter case,
// accents or punctuation, so "Chinese (Simplified)" and "chinese simplified" are one key.
const NAMES: Record<string, string> = {
  'english': 'en',
  'javanese': 'jv',
  'cebuano': 'ceb',
  'icelandic': 'is',
  'japanese': 'ja', '日本語': 'ja', 'にほんご': 'ja',
  'japanese romaji': 'ja-Latn', 'japanese romanized': 'ja-Latn', 'romaji': 'ja-Latn',
  'korean': 'ko', '한국어': 'ko', '조선말': 'ko',
  'korean romanized': 'ko-Latn',
  'chinese': 'zh', '中文': 'zh', '汉语': 'zh', '漢語': 'zh',
  'chinese romanized': 'zh-Latn',
  'chinese simplified': 'zh-Hans', 'simplified chinese': 'zh-Hans', '简体中文': 'zh-Hans', '簡體中文': 'zh-Hans',
  '中文简体': 'zh-Hans', '简体': 'zh-Hans', '簡體': 'zh-Hans',
  'chinese traditional': 'zh-Hant', 'traditional chinese': 'zh-Hant', '繁體中文': 'zh-Hant', '繁体中文': 'zh-Hant',
  '中文繁體': 'zh-Hant', '繁體': 'zh-Hant', '繁体': 'zh-Hant',
  'cantonese': 'yue', '粵語': 'yue', '粤语': 'yue',
  'spanish': 'es', 'español': 'es', 'castellano': 'es',
  'spanish spain': 'es-ES', 'español españa': 'es-ES',
  'spanish latam': 'es-419', 'spanish latin america': 'es-419', 'latin american spanish': 'es-419',
  'español latam': 'es-419', 'español latino': 'es-419', 'español latinoamérica': 'es-419',
  'portuguese': 'pt', 'português': 'pt',
  'portuguese br': 'pt-BR', 'portuguese brazil': 'pt-BR', 'brazilian portuguese': 'pt-BR',
  'português br': 'pt-BR', 'português brasil': 'pt-BR', 'português brasileiro': 'pt-BR',
  'portuguese portugal': 'pt-PT', 'european portuguese': 'pt-PT', 'português portugal': 'pt-PT',
  'french': 'fr', 'français': 'fr',
  'german': 'de', 'deutsch': 'de',
  'italian': 'it', 'italiano': 'it',
  'russian': 'ru', 'русский': 'ru',
  'ukrainian': 'uk', 'українська': 'uk',
  'belarusian': 'be', 'беларуская': 'be',
  'polish': 'pl', 'polski': 'pl',
  'czech': 'cs', 'čeština': 'cs',
  'slovak': 'sk', 'slovenčina': 'sk',
  'slovenian': 'sl', 'slovenščina': 'sl',
  'hungarian': 'hu', 'magyar': 'hu',
  'romanian': 'ro', 'română': 'ro',
  'bulgarian': 'bg', 'български': 'bg',
  'serbian': 'sr', 'српски': 'sr', 'srpski': 'sr',
  'croatian': 'hr', 'hrvatski': 'hr',
  'greek': 'el', 'ελληνικά': 'el',
  'turkish': 'tr', 'türkçe': 'tr',
  'arabic': 'ar', 'العربية': 'ar', 'عربي': 'ar',
  'persian': 'fa', 'farsi': 'fa', 'فارسی': 'fa',
  'hebrew': 'he', 'עברית': 'he',
  'hindi': 'hi', 'हिन्दी': 'hi', 'हिंदी': 'hi',
  'bengali': 'bn', 'বাংলা': 'bn',
  'tamil': 'ta', 'தமிழ்': 'ta',
  'urdu': 'ur', 'اردو': 'ur',
  'nepali': 'ne', 'नेपाली': 'ne',
  'thai': 'th', 'ไทย': 'th', 'ภาษาไทย': 'th',
  'vietnamese': 'vi', 'tiếng việt': 'vi',
  'indonesian': 'id', 'bahasa indonesia': 'id', 'indonesia': 'id',
  'malay': 'ms', 'bahasa melayu': 'ms', 'melayu': 'ms',
  'filipino': 'fil', 'tagalog': 'fil',
  'burmese': 'my', 'မြန်မာ': 'my',
  'khmer': 'km', 'ខ្មែរ': 'km',
  'lao': 'lo', 'ລາວ': 'lo',
  'mongolian': 'mn', 'монгол': 'mn',
  'kazakh': 'kk', 'қазақ': 'kk',
  'georgian': 'ka', 'ქართული': 'ka',
  'azerbaijani': 'az', 'azərbaycan': 'az',
  'dutch': 'nl', 'nederlands': 'nl',
  'swedish': 'sv', 'svenska': 'sv',
  'norwegian': 'no', 'norsk': 'no',
  'danish': 'da', 'dansk': 'da',
  'finnish': 'fi', 'suomi': 'fi',
  'lithuanian': 'lt', 'lietuvių': 'lt',
  'latvian': 'lv', 'latviešu': 'lv',
  'estonian': 'et', 'eesti': 'et',
  'albanian': 'sq', 'shqip': 'sq',
  'catalan': 'ca', 'català': 'ca',
  'basque': 'eu', 'euskara': 'eu',
  'galician': 'gl', 'galego': 'gl',
  'latin': 'la', 'latina': 'la',
  'esperanto': 'eo',
  'afrikaans': 'af',
  'aramaic': 'arc',
  'armenian': 'hy',
  'bosnian': 'bs',
  'cree': 'cr',
  'gujarati': 'gu',
  'hmong': 'hmn',
  'irish': 'ga',
  'kannada': 'kn',
  'kurdish': 'ku',
  'ladino': 'lad',
  'marathi': 'mr',
  'oromo': 'om',
  'papiamento': 'pap',
  'pashto': 'ps',
  'punjabi': 'pa',
  'sango': 'sg',
  'sanskrit': 'sa',
  'shona': 'sn',
  'somali': 'so',
  'swahili': 'sw',
  'telugu': 'te',
  'tibetan': 'bo',
  'tigrinya': 'ti',
  'welsh': 'cy',
  'yiddish': 'yi',
  'zulu': 'zu',
};

// Codes sites write that aren't a language's code: a country's, standing for its language.
const CODES: Record<string, string> = {
  jp: 'ja',
  kr: 'ko',
  cn: 'zh',
  vn: 'vi',
  cz: 'cs',
  gr: 'el',
  ua: 'uk',
};

// Subtags sites write after a code, as BCP 47 has them: "-ro" (romanized) and "-la" (Latin America).
const SUBTAGS: Record<string, string> = {
  ro: 'Latn',
  la: '419',
};

const key = (s: string) => s.normalize('NFKD').replace(/[̀-ͯ]/g, '').normalize('NFC')
  .toLowerCase().replace(/[()[\]_,.:/-]+/g, ' ').replace(/\s+/g, ' ').trim();
const BY_NAME = new Map(Object.entries(NAMES).map(([name, code]) => [key(name), code]));

const named = new Intl.DisplayNames(['en'], { type: 'language', fallback: 'none' });

/** A BCP 47 code from a site's word for a language, or `undefined` where the word names none. */
export function languageCode(name: unknown): string | undefined {
  if (typeof name !== 'string') return undefined;
  const s = name.trim();
  return BY_NAME.get(key(s)) ?? code(s);
}

// The three-letter codes taken as written. Any other three letters are more often a word than a code ("raw", "lad").
const LONG_CODES = new Set(['ceb', 'fil', 'yue']);

// A code as written: two letters (or a country's), then a script or a region. Its first part must be a
// language the frame's Intl knows, so a two-letter word that isn't one stays `undefined`.
function code(s: string): string | undefined {
  const m = /^([a-z]{2,3})(?:[-_]([a-z]{2,4}|\d{3}))?$/i.exec(s);
  if (!m) return undefined;
  const first = m[1]!.toLowerCase();
  if (first.length === 3 && !LONG_CODES.has(first)) return undefined;
  const base = Object.hasOwn(CODES, first) ? CODES[first]! : first;
  const sub = m[2] && (Object.hasOwn(SUBTAGS, m[2].toLowerCase()) ? SUBTAGS[m[2].toLowerCase()]! : m[2]);
  if (named.of(base) === undefined) return undefined;
  try {
    return Intl.getCanonicalLocales(sub ? `${base}-${sub}` : base)[0];
  } catch {
    return undefined;
  }
}
