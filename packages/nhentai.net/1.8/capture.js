var __capture = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key2 of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key2) && key2 !== except)
          __defProp(to, key2, { get: () => from[key2], enumerable: !(desc = __getOwnPropDesc(from, key2)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // packages/nhentai.net/entry.ts
  var entry_exports = {};
  __export(entry_exports, {
    capture: () => capture_default,
    source: () => source_default
  });

  // ../src/sources/types.ts
  var CATEGORIES = [
    "manga",
    "doujinshi",
    "manhwa",
    "manhua",
    "novel",
    "artist cg",
    "game cg",
    "image set",
    "cosplay",
    "western",
    "anime",
    "misc"
  ];

  // lib/define.ts
  var defineSource = (open) => open;
  var defineCapture = (open) => open;
  function fail(code2, message) {
    throw Object.assign(new Error(message ?? code2), { code: code2 });
  }

  // lib/absent.ts
  var PLACEHOLDERS = /* @__PURE__ */ new Set([
    "unknown",
    "n/a",
    "-",
    "--",
    "\u2013",
    "\u2014",
    "?",
    "??",
    "...",
    "\u2026",
    "none",
    "null",
    "undefined",
    "nil",
    "\u4E0D\u660E"
  ]);
  var INVISIBLE = /[​-‍⁠﻿]/g;
  var nothing = (s) => s === "" || PLACEHOLDERS.has(s.toLowerCase());
  function text(value) {
    if (typeof value === "number") return Number.isFinite(value) ? String(value) : void 0;
    if (typeof value !== "string") return void 0;
    const s = value.replace(INVISIBLE, "").replace(/\s+/g, " ").trim();
    return nothing(s) ? void 0 : s;
  }
  var empty = (v) => v === void 0 || v === null || typeof v === "number" && Number.isNaN(v) || typeof v === "string" && v.trim() === "" || Array.isArray(v) && v.length === 0 || typeof v === "object" && v !== null && !Array.isArray(v) && Object.getPrototypeOf(v) === Object.prototype && Object.keys(v).length === 0;
  function compact(value) {
    const out = {};
    for (const [key2, v] of Object.entries(value)) {
      const kept = Array.isArray(v) ? v.filter((entry) => entry !== void 0) : v;
      if (!empty(kept)) out[key2] = kept;
    }
    return out;
  }

  // lib/dates.ts
  var MINUTE = 60;
  var HOUR = 3600;
  var DAY = 86400;
  var WEEK = 7 * DAY;
  var MONTH = 30 * DAY;
  var YEAR = 365 * DAY;
  var MONTHS = {
    jan: 1,
    january: 1,
    feb: 2,
    february: 2,
    mar: 3,
    march: 3,
    apr: 4,
    april: 4,
    may: 5,
    jun: 6,
    june: 6,
    jul: 7,
    july: 7,
    aug: 8,
    august: 8,
    sep: 9,
    sept: 9,
    september: 9,
    oct: 10,
    october: 10,
    nov: 11,
    november: 11,
    dec: 12,
    december: 12
  };
  var UNITS = {
    // English
    s: 1,
    sec: 1,
    secs: 1,
    second: 1,
    seconds: 1,
    m: MINUTE,
    min: MINUTE,
    mins: MINUTE,
    minute: MINUTE,
    minutes: MINUTE,
    h: HOUR,
    hr: HOUR,
    hrs: HOUR,
    hour: HOUR,
    hours: HOUR,
    d: DAY,
    day: DAY,
    days: DAY,
    w: WEEK,
    wk: WEEK,
    wks: WEEK,
    week: WEEK,
    weeks: WEEK,
    mo: MONTH,
    mos: MONTH,
    month: MONTH,
    months: MONTH,
    y: YEAR,
    yr: YEAR,
    yrs: YEAR,
    year: YEAR,
    years: YEAR,
    // Japanese and Chinese
    "\u79D2": 1,
    "\u79D2\u949F": 1,
    "\u79D2\u9418": 1,
    "\u5206": MINUTE,
    "\u5206\u949F": MINUTE,
    "\u5206\u9418": MINUTE,
    "\u6642\u9593": HOUR,
    "\u5C0F\u65F6": HOUR,
    "\u5C0F\u6642": HOUR,
    "\u4E2A\u5C0F\u65F6": HOUR,
    "\u500B\u5C0F\u6642": HOUR,
    "\u65E5": DAY,
    "\u5929": DAY,
    "\u9031\u9593": WEEK,
    "\u9031": WEEK,
    "\u5468": WEEK,
    "\u661F\u671F": WEEK,
    "\u4E2A\u661F\u671F": WEEK,
    "\u500B\u661F\u671F": WEEK,
    "\u30F6\u6708": MONTH,
    "\u30B1\u6708": MONTH,
    "\u304B\u6708": MONTH,
    "\u30AB\u6708": MONTH,
    "\u30F5\u6708": MONTH,
    "\u4E2A\u6708": MONTH,
    "\u500B\u6708": MONTH,
    "\u5E74": YEAR,
    // Korean
    "\uCD08": 1,
    "\uBD84": MINUTE,
    "\uC2DC\uAC04": HOUR,
    "\uC77C": DAY,
    "\uC8FC": WEEK,
    "\uC8FC\uC77C": WEEK,
    "\uAC1C\uC6D4": MONTH,
    "\uB2EC": MONTH,
    "\uB144": YEAR,
    // Indonesian
    detik: 1,
    menit: MINUTE,
    jam: HOUR,
    hari: DAY,
    minggu: WEEK,
    bulan: MONTH,
    tahun: YEAR,
    // Spanish and Portuguese
    segundo: 1,
    segundos: 1,
    minuto: MINUTE,
    minutos: MINUTE,
    hora: HOUR,
    horas: HOUR,
    "d\xEDa": DAY,
    "d\xEDas": DAY,
    dia: DAY,
    dias: DAY,
    semana: WEEK,
    semanas: WEEK,
    mes: MONTH,
    meses: MONTH,
    "m\xEAs": MONTH,
    "a\xF1o": YEAR,
    "a\xF1os": YEAR,
    ano: YEAR,
    anos: YEAR,
    // French
    seconde: 1,
    secondes: 1,
    heure: HOUR,
    heures: HOUR,
    jour: DAY,
    jours: DAY,
    semaine: WEEK,
    semaines: WEEK,
    mois: MONTH,
    an: YEAR,
    ans: YEAR,
    "ann\xE9e": YEAR,
    "ann\xE9es": YEAR,
    // Russian
    "\u0441\u0435\u043A\u0443\u043D\u0434\u0430": 1,
    "\u0441\u0435\u043A\u0443\u043D\u0434\u0443": 1,
    "\u0441\u0435\u043A\u0443\u043D\u0434\u044B": 1,
    "\u0441\u0435\u043A\u0443\u043D\u0434": 1,
    "\u043C\u0438\u043D\u0443\u0442\u0430": MINUTE,
    "\u043C\u0438\u043D\u0443\u0442\u0443": MINUTE,
    "\u043C\u0438\u043D\u0443\u0442\u044B": MINUTE,
    "\u043C\u0438\u043D\u0443\u0442": MINUTE,
    "\u0447\u0430\u0441": HOUR,
    "\u0447\u0430\u0441\u0430": HOUR,
    "\u0447\u0430\u0441\u043E\u0432": HOUR,
    "\u0434\u0435\u043D\u044C": DAY,
    "\u0434\u043D\u044F": DAY,
    "\u0434\u043D\u0435\u0439": DAY,
    "\u043D\u0435\u0434\u0435\u043B\u044F": WEEK,
    "\u043D\u0435\u0434\u0435\u043B\u044E": WEEK,
    "\u043D\u0435\u0434\u0435\u043B\u0438": WEEK,
    "\u043D\u0435\u0434\u0435\u043B\u044C": WEEK,
    "\u043C\u0435\u0441\u044F\u0446": MONTH,
    "\u043C\u0435\u0441\u044F\u0446\u0430": MONTH,
    "\u043C\u0435\u0441\u044F\u0446\u0435\u0432": MONTH,
    "\u0433\u043E\u0434": YEAR,
    "\u0433\u043E\u0434\u0430": YEAR,
    "\u043B\u0435\u0442": YEAR
  };
  var AGO = [
    /^(?<n>\d+|an?|one)\s*(?<u>[a-z]+)\.?\s+ago$/,
    // 3 hours ago, an hour ago, 5m ago
    /^(?<n>\d+)\s*(?<u>[^\d\s]+?)\s*前$/u,
    // 3時間前, 3天前
    /^(?<n>\d+)\s*(?<u>[^\d\s]+?)\s*전$/u,
    // 3시간 전
    /^(?<n>\d+)\s*(?<u>[a-z]+)\s+(?:yang\s+)?lalu$/,
    // 3 jam lalu, 3 jam yang lalu
    /^hace\s+(?<n>\d+|una?)\s+(?<u>\S+)$/u,
    // hace 3 horas
    /^há\s+(?<n>\d+|uma?)\s+(?<u>\S+)(?:\s+atrás)?$/u,
    // há 3 horas
    /^(?<n>\d+|uma?)\s+(?<u>\S+)\s+atrás$/u,
    // 3 horas atrás
    /^il y a\s+(?<n>\d+|une?)\s+(?<u>\S+)$/u,
    // il y a 3 heures
    /^(?:(?<n>\d+)\s+)?(?<u>\S+)\s+назад$/u
    // 3 часа назад, час назад
  ];
  var SAID = {
    "just now": 0,
    "a few seconds ago": 0,
    "few seconds ago": 0,
    "a moment ago": 0,
    "moments ago": 0,
    "today": 0,
    "yesterday": DAY,
    "last week": WEEK,
    "last month": MONTH,
    "last year": YEAR,
    "\u305F\u3063\u305F\u4ECA": 0,
    "\u4ECA\u65E5": 0,
    "\u6628\u65E5": DAY,
    "\u521A\u521A": 0,
    "\u525B\u525B": 0,
    "\u4ECA\u5929": 0,
    "\u6628\u5929": DAY,
    "\uBC29\uAE08": 0,
    "\uBC29\uAE08 \uC804": 0,
    "\uC624\uB298": 0,
    "\uC5B4\uC81C": DAY,
    "baru saja": 0,
    "hari ini": 0,
    "kemarin": DAY,
    "hoy": 0,
    "ayer": DAY,
    "agora": 0,
    "hoje": 0,
    "ontem": DAY,
    "\xE0 l'instant": 0,
    "aujourd'hui": 0,
    "hier": DAY,
    "\u0442\u043E\u043B\u044C\u043A\u043E \u0447\u0442\u043E": 0,
    "\u0441\u0435\u0433\u043E\u0434\u043D\u044F": 0,
    "\u0432\u0447\u0435\u0440\u0430": DAY
  };
  var WEEKDAY_BEFORE = /^(?:mon|tue|wed|thu|fri|sat|sun)[a-z]*\.?,?\s+/;
  var WEEKDAY_AFTER = /\s*\((?:[月火水木金土日]|[월화수목금토일]|(?:mon|tue|wed|thu|fri|sat|sun)[a-z]*\.?)\)/gu;
  var TIME = /^(?:(?:\s*t|,?\s+(?:at\s+)?|,\s*)(?<h>\d{1,2}):(?<mi>\d{2})(?::(?<s>\d{2})(?:\.\d+)?)?\s*(?<ap>am|pm|a\.m\.|p\.m\.)?)?\s*(?<z>z|utc|gmt)?\s*(?<off>[+-]\d{2}(?::?\d{2})?)?$/;
  var YMD = /^(?<y>\d{4})\s*(?<sep>[-/.])\s*(?<mo>\d{1,2})\s*\k<sep>\s*(?<d>\d{1,2})\.?/;
  var NUMERIC_YEAR_LAST = /^(?<a>\d{1,2})\s*(?<sep>[-/.])\s*(?<b>\d{1,2})\s*\k<sep>\s*(?<y>\d{4})/;
  var EAST_ASIAN = /^(?<y>\d{4})\s*[年년]\s*(?<mo>\d{1,2})\s*[月월]\s*(?<d>\d{1,2})\s*[日일号]?/u;
  var MONTH_FIRST = /^(?<m>[a-z]+)\.?\s+(?<d>\d{1,2})(?:st|nd|rd|th)?,?\s+(?<y>\d{4})/;
  var DAY_FIRST = /^(?<d>\d{1,2})(?:st|nd|rd|th)?[\s-]+(?:of\s+)?(?<m>[a-z]+)\.?,?[\s-]+(?<y>\d{4})/;
  function seconds(value, o = {}) {
    if (typeof value === "number") return stamp(value);
    if (typeof value !== "string") return void 0;
    const s = value.normalize("NFKC").toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, " ").trim();
    if (/^\d{9,13}(?:\.\d+)?$/.test(s)) return stamp(Number(s));
    const ago = before(s);
    if (ago !== void 0) return o.now === void 0 ? void 0 : Math.floor(o.now - ago);
    return calendar(s.replace(WEEKDAY_BEFORE, "").replace(WEEKDAY_AFTER, ""), o);
  }
  function stamp(n) {
    if (!Number.isFinite(n) || n < 1e8) return void 0;
    return Math.floor(n >= 1e11 ? n / 1e3 : n);
  }
  function before(s) {
    if (Object.hasOwn(SAID, s)) return SAID[s];
    for (const re of AGO) {
      const g = re.exec(s)?.groups;
      if (!g) continue;
      if (!Object.hasOwn(UNITS, g.u)) return void 0;
      const unit = UNITS[g.u];
      const n = g.n === void 0 || !/^\d+$/.test(g.n) ? 1 : Number(g.n);
      return n * unit;
    }
    return void 0;
  }
  function calendar(s, o) {
    let m;
    let date;
    if (m = YMD.exec(s) ?? EAST_ASIAN.exec(s)) {
      const g = m.groups;
      date = [Number(g.y), Number(g.mo), Number(g.d)];
    } else if (m = NUMERIC_YEAR_LAST.exec(s)) {
      const g = m.groups;
      const [a, b] = [Number(g.a), Number(g.b)];
      const dmy = o.order === "dmy" || o.order !== "mdy" && a > 12 && b <= 12;
      const mdy = o.order === "mdy" || o.order !== "dmy" && b > 12 && a <= 12;
      if (dmy) date = [Number(g.y), b, a];
      else if (mdy) date = [Number(g.y), a, b];
    } else if (m = MONTH_FIRST.exec(s) ?? DAY_FIRST.exec(s)) {
      const g = m.groups;
      if (Object.hasOwn(MONTHS, g.m)) date = [Number(g.y), MONTHS[g.m], Number(g.d)];
    }
    if (!m || !date) return void 0;
    return at(...date, s.slice(m[0].length), o.zone ?? 0);
  }
  function at(y, mo, d, rest, zone) {
    const t = TIME.exec(rest)?.groups;
    if (!t) return void 0;
    let h = t.h === void 0 ? 0 : Number(t.h);
    const mi = t.mi === void 0 ? 0 : Number(t.mi);
    const sec = t.s === void 0 ? 0 : Number(t.s);
    if (t.ap) {
      if (h < 1 || h > 12) return void 0;
      h = h % 12 + (t.ap.startsWith("p") ? 12 : 0);
    }
    if (mo < 1 || mo > 12 || d < 1 || h > 23 || mi > 59 || sec > 59) return void 0;
    const ms = Date.UTC(y, mo - 1, d, h, mi, sec);
    if (new Date(ms).getUTCDate() !== d) return void 0;
    let offset = zone;
    if (t.off) {
      const [, sign, hh, mm] = /^([+-])(\d{2}):?(\d{2})?$/.exec(t.off);
      offset = (sign === "-" ? -1 : 1) * (Number(hh) * 60 + Number(mm ?? 0));
    } else if (t.z) {
      offset = 0;
    }
    return Math.floor(ms / 1e3) - offset * 60;
  }

  // lib/filters.ts
  var valueOf = (how, id) => how?.filters?.[id];
  function leftOut(how) {
    return listIn(how, "exclude").flatMap((one) => {
      const [, space, name] = /^\s*-*(?:([a-z]+):)?\s*(.*?)\s*$/i.exec(one.replace(/"/g, ""));
      return name ? [{ ...space ? { space: space.toLowerCase() } : {}, name }] : [];
    });
  }
  function listIn(how, id) {
    const value = valueOf(how, id);
    return Array.isArray(value) ? value.map(String) : [];
  }
  var rangeIn = (how, id) => endsOf(how, id, (end) => typeof end === "number");
  var daysIn = (how, id) => endsOf(how, id, (end) => typeof end === "string");
  function endsOf(how, id, fits) {
    const { from, to } = valueOf(how, id) ?? {};
    return { ...fits(from) ? { from } : {}, ...fits(to) ? { to } : {} };
  }

  // lib/languages.ts
  var NAMES = {
    "english": "en",
    "javanese": "jv",
    "cebuano": "ceb",
    "icelandic": "is",
    "japanese": "ja",
    "\u65E5\u672C\u8A9E": "ja",
    "\u306B\u307B\u3093\u3054": "ja",
    "japanese romaji": "ja-Latn",
    "japanese romanized": "ja-Latn",
    "romaji": "ja-Latn",
    "korean": "ko",
    "\uD55C\uAD6D\uC5B4": "ko",
    "\uC870\uC120\uB9D0": "ko",
    "korean romanized": "ko-Latn",
    "chinese": "zh",
    "\u4E2D\u6587": "zh",
    "\u6C49\u8BED": "zh",
    "\u6F22\u8A9E": "zh",
    "chinese romanized": "zh-Latn",
    "chinese simplified": "zh-Hans",
    "simplified chinese": "zh-Hans",
    "\u7B80\u4F53\u4E2D\u6587": "zh-Hans",
    "\u7C21\u9AD4\u4E2D\u6587": "zh-Hans",
    "\u4E2D\u6587\u7B80\u4F53": "zh-Hans",
    "\u7B80\u4F53": "zh-Hans",
    "\u7C21\u9AD4": "zh-Hans",
    "chinese traditional": "zh-Hant",
    "traditional chinese": "zh-Hant",
    "\u7E41\u9AD4\u4E2D\u6587": "zh-Hant",
    "\u7E41\u4F53\u4E2D\u6587": "zh-Hant",
    "\u4E2D\u6587\u7E41\u9AD4": "zh-Hant",
    "\u7E41\u9AD4": "zh-Hant",
    "\u7E41\u4F53": "zh-Hant",
    "cantonese": "yue",
    "\u7CB5\u8A9E": "yue",
    "\u7CA4\u8BED": "yue",
    "spanish": "es",
    "espa\xF1ol": "es",
    "castellano": "es",
    "spanish spain": "es-ES",
    "espa\xF1ol espa\xF1a": "es-ES",
    "spanish latam": "es-419",
    "spanish latin america": "es-419",
    "latin american spanish": "es-419",
    "espa\xF1ol latam": "es-419",
    "espa\xF1ol latino": "es-419",
    "espa\xF1ol latinoam\xE9rica": "es-419",
    "portuguese": "pt",
    "portugu\xEAs": "pt",
    "portuguese br": "pt-BR",
    "portuguese brazil": "pt-BR",
    "brazilian portuguese": "pt-BR",
    "portugu\xEAs br": "pt-BR",
    "portugu\xEAs brasil": "pt-BR",
    "portugu\xEAs brasileiro": "pt-BR",
    "portuguese portugal": "pt-PT",
    "european portuguese": "pt-PT",
    "portugu\xEAs portugal": "pt-PT",
    "french": "fr",
    "fran\xE7ais": "fr",
    "german": "de",
    "deutsch": "de",
    "italian": "it",
    "italiano": "it",
    "russian": "ru",
    "\u0440\u0443\u0441\u0441\u043A\u0438\u0439": "ru",
    "ukrainian": "uk",
    "\u0443\u043A\u0440\u0430\u0457\u043D\u0441\u044C\u043A\u0430": "uk",
    "belarusian": "be",
    "\u0431\u0435\u043B\u0430\u0440\u0443\u0441\u043A\u0430\u044F": "be",
    "polish": "pl",
    "polski": "pl",
    "czech": "cs",
    "\u010De\u0161tina": "cs",
    "slovak": "sk",
    "sloven\u010Dina": "sk",
    "slovenian": "sl",
    "sloven\u0161\u010Dina": "sl",
    "hungarian": "hu",
    "magyar": "hu",
    "romanian": "ro",
    "rom\xE2n\u0103": "ro",
    "bulgarian": "bg",
    "\u0431\u044A\u043B\u0433\u0430\u0440\u0441\u043A\u0438": "bg",
    "serbian": "sr",
    "\u0441\u0440\u043F\u0441\u043A\u0438": "sr",
    "srpski": "sr",
    "croatian": "hr",
    "hrvatski": "hr",
    "greek": "el",
    "\u03B5\u03BB\u03BB\u03B7\u03BD\u03B9\u03BA\u03AC": "el",
    "turkish": "tr",
    "t\xFCrk\xE7e": "tr",
    "arabic": "ar",
    "\u0627\u0644\u0639\u0631\u0628\u064A\u0629": "ar",
    "\u0639\u0631\u0628\u064A": "ar",
    "persian": "fa",
    "farsi": "fa",
    "\u0641\u0627\u0631\u0633\u06CC": "fa",
    "hebrew": "he",
    "\u05E2\u05D1\u05E8\u05D9\u05EA": "he",
    "hindi": "hi",
    "\u0939\u093F\u0928\u094D\u0926\u0940": "hi",
    "\u0939\u093F\u0902\u0926\u0940": "hi",
    "bengali": "bn",
    "\u09AC\u09BE\u0982\u09B2\u09BE": "bn",
    "tamil": "ta",
    "\u0BA4\u0BAE\u0BBF\u0BB4\u0BCD": "ta",
    "urdu": "ur",
    "\u0627\u0631\u062F\u0648": "ur",
    "nepali": "ne",
    "\u0928\u0947\u092A\u093E\u0932\u0940": "ne",
    "thai": "th",
    "\u0E44\u0E17\u0E22": "th",
    "\u0E20\u0E32\u0E29\u0E32\u0E44\u0E17\u0E22": "th",
    "vietnamese": "vi",
    "ti\u1EBFng vi\u1EC7t": "vi",
    "indonesian": "id",
    "bahasa indonesia": "id",
    "indonesia": "id",
    "malay": "ms",
    "bahasa melayu": "ms",
    "melayu": "ms",
    "filipino": "fil",
    "tagalog": "fil",
    "burmese": "my",
    "\u1019\u103C\u1014\u103A\u1019\u102C": "my",
    "khmer": "km",
    "\u1781\u17D2\u1798\u17C2\u179A": "km",
    "lao": "lo",
    "\u0EA5\u0EB2\u0EA7": "lo",
    "mongolian": "mn",
    "\u043C\u043E\u043D\u0433\u043E\u043B": "mn",
    "kazakh": "kk",
    "\u049B\u0430\u0437\u0430\u049B": "kk",
    "georgian": "ka",
    "\u10E5\u10D0\u10E0\u10D7\u10E3\u10DA\u10D8": "ka",
    "azerbaijani": "az",
    "az\u0259rbaycan": "az",
    "dutch": "nl",
    "nederlands": "nl",
    "swedish": "sv",
    "svenska": "sv",
    "norwegian": "no",
    "norsk": "no",
    "danish": "da",
    "dansk": "da",
    "finnish": "fi",
    "suomi": "fi",
    "lithuanian": "lt",
    "lietuvi\u0173": "lt",
    "latvian": "lv",
    "latvie\u0161u": "lv",
    "estonian": "et",
    "eesti": "et",
    "albanian": "sq",
    "shqip": "sq",
    "catalan": "ca",
    "catal\xE0": "ca",
    "basque": "eu",
    "euskara": "eu",
    "galician": "gl",
    "galego": "gl",
    "latin": "la",
    "latina": "la",
    "esperanto": "eo",
    "afrikaans": "af",
    "aramaic": "arc",
    "armenian": "hy",
    "bosnian": "bs",
    "cree": "cr",
    "gujarati": "gu",
    "hmong": "hmn",
    "irish": "ga",
    "kannada": "kn",
    "kurdish": "ku",
    "ladino": "lad",
    "marathi": "mr",
    "oromo": "om",
    "papiamento": "pap",
    "pashto": "ps",
    "punjabi": "pa",
    "sango": "sg",
    "sanskrit": "sa",
    "shona": "sn",
    "somali": "so",
    "swahili": "sw",
    "telugu": "te",
    "tibetan": "bo",
    "tigrinya": "ti",
    "welsh": "cy",
    "yiddish": "yi",
    "zulu": "zu"
  };
  var CODES2 = {
    jp: "ja",
    kr: "ko",
    cn: "zh",
    vn: "vi",
    cz: "cs",
    gr: "el",
    ua: "uk"
  };
  var SUBTAGS = {
    ro: "Latn",
    la: "419"
  };
  var key = (s) => s.normalize("NFKD").replace(/[̀-ͯ]/g, "").normalize("NFC").toLowerCase().replace(/[()[\]_,.:/-]+/g, " ").replace(/\s+/g, " ").trim();
  var BY_NAME = new Map(Object.entries(NAMES).map(([name, code2]) => [key(name), code2]));
  var named = new Intl.DisplayNames(["en"], { type: "language", fallback: "none" });
  function languageCode(name) {
    if (typeof name !== "string") return void 0;
    const s = name.trim();
    return BY_NAME.get(key(s)) ?? code(s);
  }
  var LONG_CODES = /* @__PURE__ */ new Set(["ceb", "fil", "yue"]);
  function code(s) {
    const m = /^([a-z]{2,3})(?:[-_]([a-z]{2,4}|\d{3}))?$/i.exec(s);
    if (!m) return void 0;
    const first = m[1].toLowerCase();
    if (first.length === 3 && !LONG_CODES.has(first)) return void 0;
    const base = Object.hasOwn(CODES2, first) ? CODES2[first] : first;
    const sub = m[2] && (Object.hasOwn(SUBTAGS, m[2].toLowerCase()) ? SUBTAGS[m[2].toLowerCase()] : m[2]);
    if (named.of(base) === void 0) return void 0;
    try {
      return Intl.getCanonicalLocales(sub ? `${base}-${sub}` : base)[0];
    } catch {
      return void 0;
    }
  }

  // lib/numbers.ts
  var CHAPTER_WORDS = [
    "chapter",
    "chapitre",
    "cap\xEDtulo",
    "capitulo",
    "ch\u01B0\u01A1ng",
    "chuong",
    "episode",
    "chap",
    "cap",
    "ch",
    "ep",
    "bab",
    "\u0433\u043B\u0430\u0432\u0430"
  ];
  var VOLUME_WORDS = ["volume", "volumen", "vol", "tome", "tomo", "\u0442\u043E\u043C"];
  var NUMBER = String.raw`(\d+(?:\.\d+)?)`;
  var words = (list) => list.map((w) => w.normalize("NFC")).join("|");
  var CHAPTER = [
    new RegExp(String.raw`(?<!\p{L})(?:${words(CHAPTER_WORDS)})\.?\s*[:#]?\s*${NUMBER}`, "u"),
    new RegExp(String.raw`第\s*${NUMBER}\s*[話话章回]`, "u"),
    new RegExp(String.raw`(?:제\s*)?${NUMBER}\s*화`, "u"),
    new RegExp(String.raw`(?:^|\s)#\s*${NUMBER}`, "u")
  ];
  var VOLUME = [
    new RegExp(String.raw`(?<!\p{L})(?:${words(VOLUME_WORDS)})\.?\s*[:#]?\s*(\d+)`, "u"),
    new RegExp(String.raw`第?\s*(\d+)\s*[巻卷권]`, "u")
  ];
  var BARE = new RegExp(String.raw`^${NUMBER}(?:$|\s*:|\s+[-–—]\s)`, "u");

  // lib/parts.ts
  async function fromEnd(next, read) {
    let page = typeof next === "number" && next >= 1 ? next : 0;
    let got = await read(page || 1);
    if (!page) {
      page = Math.max(1, got.pages ?? 1);
      if (page > 1) got = await read(page);
    }
    return { items: got.items.toReversed(), next: page > 1 ? page - 1 : null };
  }

  // lib/people.ts
  var BETWEEN = /\s*(?:[,，、;；&＆/／×]|\sand\s)\s*/iu;
  function people(value, roles) {
    const names = Array.isArray(value) ? value : typeof value === "string" ? text(value)?.split(BETWEEN) ?? [] : [];
    return mergePeople(names.flatMap((n) => {
      const name = text(n);
      return name ? [roles?.length ? { name, roles: [...roles] } : { name }] : [];
    }));
  }
  function mergePeople(...lists) {
    const byName = /* @__PURE__ */ new Map();
    for (const person of lists.flat()) {
      if (!person) continue;
      const key2 = person.name.toLowerCase();
      const met = byName.get(key2);
      if (!met) {
        byName.set(key2, person.roles?.length ? { name: person.name, roles: [...person.roles] } : { name: person.name });
        continue;
      }
      const roles = [.../* @__PURE__ */ new Set([...met.roles ?? [], ...person.roles ?? []])];
      if (roles.length) met.roles = roles;
    }
    return byName.size ? [...byName.values()] : void 0;
  }

  // lib/tags.ts
  function tag(kind, name) {
    const n = text(name)?.toLowerCase();
    return n ? { kind, name: n } : void 0;
  }

  // lib/words.ts
  var letters = (s) => s.normalize("NFKD").replace(/\P{L}/gu, "").toLowerCase();
  function category(word, known) {
    if (typeof word !== "string") return void 0;
    const w = letters(word);
    return w ? known.find((k) => letters(k) === w) : void 0;
  }

  // packages/nhentai.net/capture.ts
  var PAGE = /^https:\/\/i\d*\.nhentai\.net\/galleries\/\d+\/(\d+)\.[a-z]+(?:[?#]|$)/i;
  var capture_default = defineCapture((at2) => ({
    pictures: 'img[src*="nhentai.net/galleries/"]',
    page: (img) => {
      const n = PAGE.exec(img.src)?.[1];
      return n ? { n: Number(n), file: img.src } : null;
    },
    listed: () => {
      if (at2.reads(location.href)) return null;
      const cards = [...document.querySelectorAll(".gallery")];
      if (!cards.length) return null;
      return cards.flatMap((card) => {
        const link = card.querySelector('a[href*="/g/"]');
        const read = link && at2.reads(link.href);
        const cover = card.querySelector("img");
        return read ? [{ ref: read.ref, title: card.querySelector('[class*="caption"]')?.textContent ?? link.title, cover: URL.parse(cover?.dataset.src ?? cover?.src ?? "", location.href)?.href ?? "" }] : [];
      });
    }
  }));

  // packages/nhentai.net/source.ts
  var API = "https://nhentai.net/api/v2";
  var CONFIG_SECONDS = 3600;
  var MOST_KEPT = 12e4;
  var KINDS = [...CATEGORIES, "asian porn"];
  var NON_H = "non-h";
  var LANGUAGES = ["english", "japanese", "chinese", "ukrainian", "arabic"];
  var LANGUAGE_WORDS = { en: "english", ja: "japanese", zh: "chinese", uk: "ukrainian", ar: "arabic" };
  var PEOPLE = { art: "artist" };
  var CATEGORY_WORDS = ["doujinshi", "manga", "misc"];
  var MOST = 5e3;
  var HOUR2 = 36e5;
  var DAY2 = 24 * HOUR2;
  var IDS_A_LOOKUP = 100;
  var LOOKUPS_A_PART = 3;
  var NAMES_KEPT = 1e3;
  var SORTS = {
    latest: "date",
    oldest: "date",
    popular: "popular-today",
    "popular-week": "popular-week",
    "popular-month": "popular-month",
    "popular-all": "popular"
  };
  var TRANSLATED = 17249;
  var LANGUAGE_TAGS = { 12227: "en", 6346: "ja", 29963: "zh", 145695: "uk", 141693: "ar" };
  var NAMESPACES = { tag: "tag", parody: "parody", character: "character", group: "group" };
  var PATH = /^galleries\/\d+\/[A-Za-z0-9._-]+$/;
  var isObj = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
  var objects = (v) => Array.isArray(v) ? v.filter(isObj) : [];
  var num = (v) => typeof v === "number" && Number.isFinite(v) ? v : void 0;
  var spoken = (codes, translated) => (translated ? codes.find((l) => l !== void 0 && l !== "ja") : void 0) ?? codes.find((l) => l !== void 0);
  var positive = (v) => {
    const n = num(v);
    return n && n > 0 ? n : void 0;
  };
  var idOf = (v) => typeof v === "number" || typeof v === "string" && /^\d+$/.test(v) ? String(v) : void 0;
  var pathOf = (v) => typeof v === "string" && PATH.test(v.replace(/^\/+/, "")) ? v.replace(/^\/+/, "") : void 0;
  function keptOf(g) {
    const kept = compact({
      id: g.id,
      media_id: g.media_id,
      title: g.title,
      cover: g.cover,
      thumbnail: g.thumbnail,
      scanlator: g.scanlator,
      upload_date: g.upload_date,
      tags: g.tags,
      num_pages: g.num_pages,
      num_favorites: g.num_favorites,
      pages: g.pages,
      related: objects(g.related).map((r) => compact({ id: r.id, english_title: r.english_title, japanese_title: r.japanese_title }))
    });
    if (JSON.stringify(kept).length <= MOST_KEPT) return kept;
    kept.tags = objects(g.tags).map((t) => compact({ id: t.id, type: t.type, name: t.name, url: t.url }));
    if (JSON.stringify(kept).length <= MOST_KEPT) return kept;
    kept.pages = objects(g.pages).map((p) => compact({ number: p.number, path: p.path, width: p.width, height: p.height }));
    if (JSON.stringify(kept).length <= MOST_KEPT) return kept;
    delete kept.related;
    return kept;
  }
  function describe(tags, scanlator) {
    const named2 = (type) => tags.filter((t) => t.type === type).map((t) => t.name);
    const kinds = named2("category").map((n) => text(n)?.toLowerCase());
    const languages = named2("language");
    return {
      people: mergePeople(people(named2("artist"), ["art"]), people(text(scanlator) ? [scanlator] : [], ["translator"])),
      tags: [
        ...named2("tag").map((n) => tag("tag", n)),
        ...named2("parody").map((n) => tag("parody", n)),
        ...named2("character").map((n) => tag("character", n)),
        ...named2("group").map((n) => tag("group", n)),
        ...languages.filter((n) => languageCode(n) === void 0).map((n) => tag("other", n))
      ].filter((t) => t !== void 0),
      category: kinds.map((n) => n === NON_H ? "misc" : category(n, KINDS)).find((c) => c !== void 0),
      rating: kinds.includes(NON_H) ? "suggestive" : "pornographic",
      language: spoken(languages.map((n) => languageCode(n)), languages.includes("translated"))
    };
  }
  function derivedOf(k) {
    const ref = idOf(k.id);
    const titles = isObj(k.title) ? k.title : {};
    const title = text(titles.english) ?? text(titles.japanese) ?? text(titles.pretty);
    const said = describe(objects(k.tags), k.scanlator);
    const ja = text(titles.japanese);
    const pages = objects(k.pages);
    const cover = pathOf(isObj(k.cover) ? k.cover.path : void 0) ?? pathOf(isObj(k.thumbnail) ? k.thumbnail.path : void 0);
    const favourites = positive(k.num_favorites);
    const count = positive(k.num_pages) ?? (pages.length || void 0);
    return compact({
      ref,
      title,
      altTitles: ja && ja !== title ? [{ lang: "ja", text: ja }] : void 0,
      cover: cover ? { path: cover } : void 0,
      ...said,
      rating: Array.isArray(k.tags) ? said.rating : void 0,
      posted: seconds(k.upload_date),
      counts: count ? { pages: count } : void 0,
      related: objects(k.related).flatMap((r) => {
        const other = idOf(r.id);
        const name = text(r.english_title) ?? text(r.japanese_title);
        return other && other !== ref ? [compact({ ref: other, relation: "similar", title: name })] : [];
      }),
      pageHints: pages.length && pages.every((p) => positive(p.width) && positive(p.height)) ? pages.map((p) => ({ width: p.width, height: p.height })) : void 0,
      thumbs: pages.length && pages.every((p) => pathOf(p.thumbnail)) ? true : void 0,
      stats: favourites ? { favourites } : void 0
    });
  }
  function itemOf(k) {
    const item = derivedOf(k);
    if (!item.ref) return fail("changed", "a gallery has no number");
    return item.title ? item : fail("changed", "a gallery has no title");
  }
  var tagIds = (v) => Array.isArray(v) ? v.filter((id) => Number.isInteger(id)) : [];
  function cardOf(g) {
    const ref = idOf(g.id);
    const title = text(g.english_title) ?? text(g.japanese_title);
    if (!ref || !title || g.blacklisted === true) return void 0;
    const ja = text(g.japanese_title);
    const cover = pathOf(g.thumbnail);
    const pages = positive(g.num_pages);
    const favourites = positive(g.num_favorites);
    const ids = tagIds(g.tag_ids);
    return compact({
      ref,
      title,
      altTitles: ja && ja !== title ? [{ lang: "ja", text: ja }] : void 0,
      cover: cover ? { path: cover } : void 0,
      language: spoken(ids.map((id) => LANGUAGE_TAGS[id]), ids.includes(TRANSLATED)),
      counts: pages ? { pages } : void 0,
      stats: favourites ? { favourites } : void 0,
      extra: ids.length ? { tag_ids: ids } : void 0
    });
  }
  function keptPages(ref, had) {
    if (!isObj(had) || idOf(had.id) !== ref) return [];
    const pages = objects(had.pages);
    return pages.length && pages.every((p) => pathOf(p.path)) ? pages : [];
  }
  var serverFor = (servers, path) => servers[[...path].reduce((a, c) => a + c.charCodeAt(0), 0) % servers.length];
  var source_default = defineSource((h) => {
    const servers = async (fresh) => {
      const had = fresh ? void 0 : await h.cache.get("servers");
      if (isObj(had)) return had;
      const got = (await h.fetch(`${API}/config`, { as: "json" })).json;
      const list = (v) => (Array.isArray(v) ? v : []).filter((s) => typeof s === "string" && /^https:\/\/[it]\d*\.nhentai\.net\/?$/.test(s)).map((s) => s.replace(/\/$/, ""));
      const value = { images: list(isObj(got) ? got.image_servers : void 0), thumbs: list(isObj(got) ? got.thumb_servers : void 0) };
      if (!value.images.length || !value.thumbs.length) return fail("changed", "the site names no picture servers");
      await h.cache.set("servers", value, CONFIG_SECONDS);
      return value;
    };
    const picture = async (p, kind) => {
      const path = pathOf(isObj(p) ? p.path : void 0);
      if (!path) return fail("changed", "a picture is { path }");
      try {
        return await h.picture(`${serverFor((await servers(false))[kind], path)}/${path}`, { see: [403, 404] });
      } catch (thrown) {
        const status = thrown.status;
        if (status !== 403 && status !== 404) throw thrown;
        await h.cache.drop("servers");
        return h.picture(`${serverFor((await servers(true))[kind], path)}/${path}`);
      }
    };
    const gallery = async (ref, related = false) => {
      if (!/^\d+$/.test(ref)) return fail("not-found", "a gallery's ref is its number");
      const got = (await h.fetch(`${API}/galleries/${ref}${related ? "?include=related" : ""}`, { as: "json" })).json;
      return isObj(got) && idOf(got.id) === ref ? got : fail("changed", "the gallery answered isn't the one asked for");
    };
    const part = (got, page) => {
      if (!isObj(got) || !Array.isArray(got.result)) return fail("changed", "a list isn't as expected");
      const items = objects(got.result).map(cardOf).filter((c) => c !== void 0);
      const pages = num(got.num_pages);
      return { items, next: pages !== void 0 ? page < pages ? page + 1 : null : items.length ? page + 1 : null };
    };
    const pageOf = (next) => typeof next === "number" && Number.isInteger(next) && next > 1 ? next : 1;
    const aged = (sign, ms) => ms / HOUR2 <= MOST ? `uploaded:${sign}${Math.ceil(ms / HOUR2)}h` : `uploaded:${sign}${Math.ceil(ms / DAY2)}d`;
    const termsOf = (how) => {
      const terms = [];
      for (const t of how?.tags ?? []) {
        const ns = NAMESPACES[t.kind];
        const name = text(t.name)?.replace(/"/g, "");
        if (ns && name) terms.push(`${ns}:"${name}"`);
      }
      for (const p of how?.people ?? []) {
        const ns = PEOPLE[p.role];
        const name = text(p.name)?.replace(/"/g, "");
        if (ns && name) terms.push(`${ns}:"${name}"`);
      }
      const word = how?.language ? LANGUAGE_WORDS[how.language] : void 0;
      if (word) terms.push(`language:${word}`);
      const { language, category: kind } = how?.filters ?? {}, pages = rangeIn(how, "pages"), liked = rangeIn(how, "favourites"), posted = daysIn(how, "posted");
      if (typeof language === "string" && LANGUAGES.includes(language)) terms.push(`language:${language}`);
      if (typeof kind === "string" && CATEGORY_WORDS.includes(kind)) terms.push(`category:${kind}`);
      if (pages.from) terms.push(`pages:>=${pages.from}`);
      if (pages.to) terms.push(`pages:<=${pages.to}`);
      if (liked.from) terms.push(`favorites:>=${liked.from}`);
      if (liked.to) terms.push(`favorites:<=${liked.to}`);
      const now = Math.floor(Date.now() / HOUR2) * HOUR2, from = now - Date.parse(posted.from ?? ""), until = now - Date.parse(posted.to ?? "") - DAY2;
      if (from > 0) terms.push(aged("<=", from));
      if (until > 0) terms.push(aged(">=", until));
      for (const { space, name } of leftOut(how)) for (const ns of space ? [space] : Object.values(NAMESPACES)) terms.push(`-${ns}:"${name}"`);
      return terms;
    };
    const search = async (words2, next, how, sort) => {
      const query = [text(words2), ...termsOf(how)].filter(Boolean).join(" ") || "pages:>0";
      const read = async (page2) => (await h.fetch(`${API}/search?${new URLSearchParams({ query, sort, page: String(page2) })}`, { as: "json" })).json;
      if (how?.sort === "oldest") return fromEnd(next, async (page2) => {
        const got = await read(page2);
        return { items: part(got, page2).items, pages: isObj(got) ? num(got.num_pages) : void 0 };
      });
      const page = pageOf(next);
      return part(await read(page), page);
    };
    const tagNames = async (ids) => {
      const had = await h.cache.get("tag-names");
      const known = /* @__PURE__ */ new Map();
      for (const t of Array.isArray(had) ? had : []) if (Array.isArray(t) && typeof t[0] === "number") known.set(t[0], { type: t[1], name: t[2] });
      const unmet = [...new Set(ids)].filter((id) => !known.has(id)).slice(0, IDS_A_LOOKUP * LOOKUPS_A_PART);
      if (!unmet.length) return known;
      for (let i = 0; i < unmet.length; i += IDS_A_LOOKUP) {
        const got = (await h.fetch(`${API}/tags/ids?ids=${unmet.slice(i, i + IDS_A_LOOKUP).join(",")}`, { as: "json" })).json;
        if (!Array.isArray(got)) return fail("changed", "the tags' names aren't a list");
        for (const t of objects(got)) {
          const id = num(t.id), type = text(t.type), name = text(t.name);
          if (id !== void 0 && type && name) known.set(id, { type, name });
        }
      }
      let keep = [...known].slice(-NAMES_KEPT).map(([id, t]) => [id, t.type, t.name]);
      while (JSON.stringify(keep).length > 6e4) keep = keep.slice(keep.length >> 3);
      await h.cache.set("tag-names", keep, CONFIG_SECONDS);
      return known;
    };
    return {
      list: async (kind, next, how) => {
        if (kind === "popular-now") {
          const got = (await h.fetch(`${API}/galleries/popular`, { as: "json" })).json;
          return part({ result: got, num_pages: 1 }, 1);
        }
        const sort = SORTS[kind];
        if (!sort) return fail("changed", `there is no list "${kind}"`);
        if (kind !== "latest" || termsOf(how).length) return search("", next, how, sort);
        const page = pageOf(next);
        return part((await h.fetch(`${API}/galleries?page=${page}`, { as: "json" })).json, page);
      },
      search: async (query, next, how) => search(query, next, how, SORTS[how?.sort ?? ""] ?? SORTS.latest),
      // A part's cards with what their tags say: the tags' names asked for the whole part at once (a list names its
      // galleries' tags by id alone).
      detailsOf: async (cards) => {
        const ids = cards.map((card) => tagIds(isObj(card.extra) ? card.extra.tag_ids : void 0));
        const names = await tagNames(ids.flat());
        return cards.map((card, i) => {
          const tags = ids[i].flatMap((id) => {
            const t = names.get(id);
            return t ? [t] : [];
          });
          if (!tags.length) return card;
          const said = describe(tags);
          return compact({ ...card, ...said, language: said.language ?? card.language });
        });
      },
      item: async (ref) => {
        const kept = keptOf(await gallery(ref, true));
        return { ...itemOf(kept), extra: kept };
      },
      // What today's galleries keep names every page already; else the gallery is asked.
      pages: async (ref, had) => {
        const kept = keptPages(ref, had);
        const pages = kept.length ? kept : objects((await gallery(ref)).pages);
        if (!pages.length) return fail("not-found", "the gallery has no pages");
        return pages.map((p) => {
          const path = pathOf(p.path);
          if (!path) return fail("changed", "a page has no path");
          return compact({ picture: { path }, width: positive(p.width), height: positive(p.height) });
        });
      },
      page: async (p) => picture(p, "images"),
      // A cover, a card's thumbnail or a page's thumbnail: all on the thumbnail servers.
      cover: async (p) => picture(p, "thumbs"),
      thumbs: async (ref, _next, had) => {
        const kept = keptPages(ref, had);
        const pages = kept.length && kept.every((p) => pathOf(p.thumbnail)) ? kept : objects((await gallery(ref)).pages);
        return {
          items: pages.flatMap((p, i) => {
            const path = pathOf(p.thumbnail);
            return path ? [{ page: i + 1, picture: { path } }] : [];
          }),
          next: null
        };
      },
      // The gallery as one file: the site signs a short-lived address for a person's API key (a `zip` of its pages,
      // named by number). With no key the site refuses it (401), which the library reads as `sign-in`.
      archive: async (ref) => {
        if (!/^\d+$/.test(ref)) return fail("not-found", "a gallery's ref is its number");
        const got = (await h.fetch(`${API}/galleries/${ref}/download?format=zip`, { method: "POST", as: "json" })).json;
        const url = isObj(got) && typeof got.url === "string" ? URL.parse(got.url) : null;
        if (!url || url.protocol !== "https:" || !/^i\d*\.nhentai\.net$/.test(url.hostname)) return fail("changed", "the site gave no address for the file");
        return { url: url.href };
      },
      // Whose key it is: the site's own profile for the key (`/user`, `UserMeResponse`). With no key the site
      // answers 401, which is no one.
      account: async () => {
        const got = await h.fetch(`${API}/user`, { as: "json", see: [401] });
        if (got.status === 401) return null;
        const name = isObj(got.json) ? text(got.json.username) : void 0;
        return name ? { name } : fail("changed", "the site's profile names no one");
      },
      // What a kept gallery holds; nothing, where it keeps nothing this source can read.
      derive: (had) => {
        if (!isObj(had)) return null;
        const kept = keptOf(had);
        const derived = derivedOf(kept);
        return Object.keys(derived).length ? { ...derived, extra: kept } : null;
      },
      reads: (address) => {
        const url = URL.parse(address);
        if (!url || !/^(?:www\.)?nhentai\.net$/i.test(url.hostname)) return null;
        const m = /^\/g\/(\d+)(?:\/|$)/.exec(url.pathname);
        return m ? { ref: m[1] } : null;
      }
    };
  });
  return __toCommonJS(entry_exports);
})();
