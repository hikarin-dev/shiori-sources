// dates.ts — a site's way of writing a time, as the model's seconds since 1970 UTC (S2.4). Reads timestamps,
// ISO 8601, English month names, numeric and East Asian dates, and "3 hours ago" in the languages manga sites
// are written in. Anything else is `undefined`: never a guess. It never reads the clock: a relative wording
// needs the caller's `now`.

const MINUTE = 60;
const HOUR = 3600;
const DAY = 86400;
const WEEK = 7 * DAY;
const MONTH = 30 * DAY;
const YEAR = 365 * DAY;

const MONTHS: Record<string, number> = {
  jan: 1, january: 1,
  feb: 2, february: 2,
  mar: 3, march: 3,
  apr: 4, april: 4,
  may: 5,
  jun: 6, june: 6,
  jul: 7, july: 7,
  aug: 8, august: 8,
  sep: 9, sept: 9, september: 9,
  oct: 10, october: 10,
  nov: 11, november: 11,
  dec: 12, december: 12,
};

// A unit of a relative wording, by its word in each language, in seconds.
const UNITS: Record<string, number> = {
  // English
  s: 1, sec: 1, secs: 1, second: 1, seconds: 1,
  m: MINUTE, min: MINUTE, mins: MINUTE, minute: MINUTE, minutes: MINUTE,
  h: HOUR, hr: HOUR, hrs: HOUR, hour: HOUR, hours: HOUR,
  d: DAY, day: DAY, days: DAY,
  w: WEEK, wk: WEEK, wks: WEEK, week: WEEK, weeks: WEEK,
  mo: MONTH, mos: MONTH, month: MONTH, months: MONTH,
  y: YEAR, yr: YEAR, yrs: YEAR, year: YEAR, years: YEAR,
  // Japanese and Chinese
  '秒': 1, '秒钟': 1, '秒鐘': 1,
  '分': MINUTE, '分钟': MINUTE, '分鐘': MINUTE,
  '時間': HOUR, '小时': HOUR, '小時': HOUR, '个小时': HOUR, '個小時': HOUR,
  '日': DAY, '天': DAY,
  '週間': WEEK, '週': WEEK, '周': WEEK, '星期': WEEK, '个星期': WEEK, '個星期': WEEK,
  'ヶ月': MONTH, 'ケ月': MONTH, 'か月': MONTH, 'カ月': MONTH, 'ヵ月': MONTH, '个月': MONTH, '個月': MONTH,
  '年': YEAR,
  // Korean
  '초': 1, '분': MINUTE, '시간': HOUR, '일': DAY, '주': WEEK, '주일': WEEK, '개월': MONTH, '달': MONTH, '년': YEAR,
  // Indonesian
  detik: 1, menit: MINUTE, jam: HOUR, hari: DAY, minggu: WEEK, bulan: MONTH, tahun: YEAR,
  // Spanish and Portuguese
  segundo: 1, segundos: 1, minuto: MINUTE, minutos: MINUTE, hora: HOUR, horas: HOUR,
  'día': DAY, 'días': DAY, dia: DAY, dias: DAY, semana: WEEK, semanas: WEEK,
  mes: MONTH, meses: MONTH, 'mês': MONTH, 'año': YEAR, 'años': YEAR, ano: YEAR, anos: YEAR,
  // French
  seconde: 1, secondes: 1, heure: HOUR, heures: HOUR, jour: DAY, jours: DAY,
  semaine: WEEK, semaines: WEEK, mois: MONTH, an: YEAR, ans: YEAR, 'année': YEAR, 'années': YEAR,
  // Russian
  'секунда': 1, 'секунду': 1, 'секунды': 1, 'секунд': 1,
  'минута': MINUTE, 'минуту': MINUTE, 'минуты': MINUTE, 'минут': MINUTE,
  'час': HOUR, 'часа': HOUR, 'часов': HOUR,
  'день': DAY, 'дня': DAY, 'дней': DAY,
  'неделя': WEEK, 'неделю': WEEK, 'недели': WEEK, 'недель': WEEK,
  'месяц': MONTH, 'месяца': MONTH, 'месяцев': MONTH,
  'год': YEAR, 'года': YEAR, 'лет': YEAR,
};

// "<n> <unit> ago" in each language. `n` left out, or a word for one, is one.
const AGO: RegExp[] = [
  /^(?<n>\d+|an?|one)\s*(?<u>[a-z]+)\.?\s+ago$/,          // 3 hours ago, an hour ago, 5m ago
  /^(?<n>\d+)\s*(?<u>[^\d\s]+?)\s*前$/u,                   // 3時間前, 3天前
  /^(?<n>\d+)\s*(?<u>[^\d\s]+?)\s*전$/u,                   // 3시간 전
  /^(?<n>\d+)\s*(?<u>[a-z]+)\s+(?:yang\s+)?lalu$/,         // 3 jam lalu, 3 jam yang lalu
  /^hace\s+(?<n>\d+|una?)\s+(?<u>\S+)$/u,                  // hace 3 horas
  /^há\s+(?<n>\d+|uma?)\s+(?<u>\S+)(?:\s+atrás)?$/u,       // há 3 horas
  /^(?<n>\d+|uma?)\s+(?<u>\S+)\s+atrás$/u,                 // 3 horas atrás
  /^il y a\s+(?<n>\d+|une?)\s+(?<u>\S+)$/u,                // il y a 3 heures
  /^(?:(?<n>\d+)\s+)?(?<u>\S+)\s+назад$/u,                 // 3 часа назад, час назад
];

// Whole wordings, as seconds before now.
const SAID: Record<string, number> = {
  'just now': 0, 'a few seconds ago': 0, 'few seconds ago': 0, 'a moment ago': 0, 'moments ago': 0,
  'today': 0, 'yesterday': DAY, 'last week': WEEK, 'last month': MONTH, 'last year': YEAR,
  'たった今': 0, '今日': 0, '昨日': DAY,
  '刚刚': 0, '剛剛': 0, '今天': 0, '昨天': DAY,
  '방금': 0, '방금 전': 0, '오늘': 0, '어제': DAY,
  'baru saja': 0, 'hari ini': 0, 'kemarin': DAY,
  'hoy': 0, 'ayer': DAY,
  'agora': 0, 'hoje': 0, 'ontem': DAY,
  "à l'instant": 0, "aujourd'hui": 0, 'hier': DAY,
  'только что': 0, 'сегодня': 0, 'вчера': DAY,
};

// A weekday the date carries beside it, which says nothing more: "Wed, " before, "(水)" after.
const WEEKDAY_BEFORE = /^(?:mon|tue|wed|thu|fri|sat|sun)[a-z]*\.?,?\s+/;
const WEEKDAY_AFTER = /\s*\((?:[月火水木金土日]|[월화수목금토일]|(?:mon|tue|wed|thu|fri|sat|sun)[a-z]*\.?)\)/gu;

// What may follow a date: a time of day, and a zone.
const TIME = /^(?:(?:\s*t|,?\s+(?:at\s+)?|,\s*)(?<h>\d{1,2}):(?<mi>\d{2})(?::(?<s>\d{2})(?:\.\d+)?)?\s*(?<ap>am|pm|a\.m\.|p\.m\.)?)?\s*(?<z>z|utc|gmt)?\s*(?<off>[+-]\d{2}(?::?\d{2})?)?$/;

const YMD = /^(?<y>\d{4})\s*(?<sep>[-/.])\s*(?<mo>\d{1,2})\s*\k<sep>\s*(?<d>\d{1,2})\.?/;
const NUMERIC_YEAR_LAST = /^(?<a>\d{1,2})\s*(?<sep>[-/.])\s*(?<b>\d{1,2})\s*\k<sep>\s*(?<y>\d{4})/;
const EAST_ASIAN = /^(?<y>\d{4})\s*[年년]\s*(?<mo>\d{1,2})\s*[月월]\s*(?<d>\d{1,2})\s*[日일号]?/u;
const MONTH_FIRST = /^(?<m>[a-z]+)\.?\s+(?<d>\d{1,2})(?:st|nd|rd|th)?,?\s+(?<y>\d{4})/;
const DAY_FIRST = /^(?<d>\d{1,2})(?:st|nd|rd|th)?[\s-]+(?:of\s+)?(?<m>[a-z]+)\.?,?[\s-]+(?<y>\d{4})/;

type Options = { now?: number; order?: 'dmy' | 'mdy' | 'ymd'; zone?: number };

/** Whole seconds since 1970 UTC, from a site's way of writing a time. `now` is seconds, and a relative
 *  wording without it is `undefined`: the clock brought down to the hour, so a page read twice answers the same (S1.4). `order` reads an ambiguous all-numeric date ("10/12/2026"). `zone` is
 *  the site's offset from UTC in minutes, for a wording that names no zone. */
export function seconds(value: unknown, o: Options = {}): number | undefined {
  if (typeof value === 'number') return stamp(value);
  if (typeof value !== 'string') return undefined;
  const s = value.normalize('NFKC').toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim();
  if (/^\d{9,13}(?:\.\d+)?$/.test(s)) return stamp(Number(s));
  const ago = before(s);
  if (ago !== undefined) return o.now === undefined ? undefined : Math.floor(o.now - ago);
  return calendar(s.replace(WEEKDAY_BEFORE, '').replace(WEEKDAY_AFTER, ''), o);
}

// A timestamp in seconds or milliseconds, told apart by size. Below 1e8 (1973) it's no timestamp: a year
// or a count read by mistake.
function stamp(n: number): number | undefined {
  if (!Number.isFinite(n) || n < 1e8) return undefined;
  return Math.floor(n >= 1e11 ? n / 1000 : n);
}

// How long before now a relative wording says, in seconds.
function before(s: string): number | undefined {
  if (Object.hasOwn(SAID, s)) return SAID[s];
  for (const re of AGO) {
    const g = re.exec(s)?.groups;
    if (!g) continue;
    if (!Object.hasOwn(UNITS, g.u!)) return undefined;
    const unit = UNITS[g.u!]!;
    const n = g.n === undefined || !/^\d+$/.test(g.n) ? 1 : Number(g.n);
    return n * unit;
  }
  return undefined;
}

// A date in one of the calendar forms, with what follows it read by `at`.
function calendar(s: string, o: Options): number | undefined {
  let m: RegExpExecArray | null;
  let date: [y: number, mo: number, d: number] | undefined;
  if ((m = YMD.exec(s) ?? EAST_ASIAN.exec(s))) {
    const g = m.groups!;
    date = [Number(g.y), Number(g.mo), Number(g.d)];
  } else if ((m = NUMERIC_YEAR_LAST.exec(s))) {
    const g = m.groups!;
    const [a, b] = [Number(g.a), Number(g.b)];
    // By `order` where it's given; else only where one of the two can't be a month.
    const dmy = o.order === 'dmy' || (o.order !== 'mdy' && a > 12 && b <= 12);
    const mdy = o.order === 'mdy' || (o.order !== 'dmy' && b > 12 && a <= 12);
    if (dmy) date = [Number(g.y), b, a];
    else if (mdy) date = [Number(g.y), a, b];
  } else if ((m = MONTH_FIRST.exec(s) ?? DAY_FIRST.exec(s))) {
    const g = m.groups!;
    if (Object.hasOwn(MONTHS, g.m!)) date = [Number(g.y), MONTHS[g.m!]!, Number(g.d)];
  }
  if (!m || !date) return undefined;
  return at(...date, s.slice(m[0].length), o.zone ?? 0);
}

// The seconds of a date, with the time of day and the zone that may follow it.
function at(y: number, mo: number, d: number, rest: string, zone: number): number | undefined {
  const t = TIME.exec(rest)?.groups;
  if (!t) return undefined;
  let h = t.h === undefined ? 0 : Number(t.h);
  const mi = t.mi === undefined ? 0 : Number(t.mi);
  const sec = t.s === undefined ? 0 : Number(t.s);
  if (t.ap) {
    if (h < 1 || h > 12) return undefined;
    h = (h % 12) + (t.ap.startsWith('p') ? 12 : 0);
  }
  if (mo < 1 || mo > 12 || d < 1 || h > 23 || mi > 59 || sec > 59) return undefined;
  const ms = Date.UTC(y, mo - 1, d, h, mi, sec);
  if (new Date(ms).getUTCDate() !== d) return undefined;   // the 31st of a 30-day month
  let offset = zone;
  if (t.off) {
    const [, sign, hh, mm] = /^([+-])(\d{2}):?(\d{2})?$/.exec(t.off)!;
    offset = (sign === '-' ? -1 : 1) * (Number(hh) * 60 + Number(mm ?? 0));
  } else if (t.z) {
    offset = 0;
  }
  return Math.floor(ms / 1000) - offset * 60;
}
