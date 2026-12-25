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

  // packages/hitomi.la/entry.ts
  var entry_exports = {};
  __export(entry_exports, {
    capture: () => capture_default,
    source: () => source_default
  });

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
  function listIn(how, id) {
    const value = valueOf(how, id);
    return Array.isArray(value) ? value.map(String) : [];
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

  // packages/hitomi.la/capture.ts
  var FILE = /\/([0-9a-f]{64})\.[a-z]+(?:[?#]|$)/i;
  var capture_default = defineCapture((at2) => ({
    pictures: "img.lillie",
    page: (img) => {
      const hash = FILE.exec(img.src)?.[1];
      return hash ? { holds: hash } : null;
    },
    listed: () => {
      const list = document.querySelector(".gallery-content");
      if (!list) return null;
      return [...list.children].flatMap((card) => {
        const link = card.querySelector("h1 a[href]") ?? card.querySelector("a.lillie[href]");
        const read = link && at2.reads(link.href);
        const cover = card.querySelector("img");
        return read ? [{ ref: read.ref, title: link.textContent ?? "", cover: URL.parse(cover?.dataset.src ?? cover?.src ?? "", location.href)?.href ?? "" }] : [];
      });
    }
  }));

  // packages/hitomi.la/source.ts
  var LTN = "https://ltn.gold-usergeneratedcontent.net";
  var CDN = "gold-usergeneratedcontent.net";
  var PART = 25;
  var RULES_SECONDS = 60;
  var KEPT_SECONDS = 300;
  var MOST_SEARCH_KEPT = 8e3;
  var CARRIED = 600;
  var MOST_GALLERY_KEPT = 6e4;
  var NODE_BYTES = 464;
  var MOST_KEPT = 12e4;
  var KINDS = ["doujinshi", "manga", "artist cg", "game cg", "image set", "anime"];
  var TYPES = ["doujinshi", "manga", "artistcg", "gamecg", "imageset"];
  var HASH = /^[0-9a-f]{64}$/;
  var AREAS = {
    "tag": ["tag", ""],
    "tag:female": ["tag", "female:"],
    "tag:male": ["tag", "male:"],
    "parody": ["series", ""],
    "character": ["character", ""],
    "group": ["group", ""]
  };
  var LANGUAGES = [
    "indonesian",
    "javanese",
    "catalan",
    "cebuano",
    "czech",
    "danish",
    "german",
    "estonian",
    "english",
    "spanish",
    "esperanto",
    "french",
    "hindi",
    "icelandic",
    "italian",
    "khmer",
    "latin",
    "hungarian",
    "dutch",
    "norwegian",
    "polish",
    "portuguese",
    "romanian",
    "albanian",
    "slovak",
    "serbian",
    "finnish",
    "swedish",
    "tagalog",
    "vietnamese",
    "turkish",
    "greek",
    "bulgarian",
    "mongolian",
    "russian",
    "ukrainian",
    "hebrew",
    "arabic",
    "persian",
    "thai",
    "burmese",
    "korean",
    "chinese",
    "japanese",
    "sanskrit"
  ];
  var TEXTLESS = "textless narrative";
  var ADDED = ["date", "added"];
  var ORDERS = {
    latest: ADDED,
    published: ["date", "published"],
    oldest: ADDED,
    // the same list, from its end
    popular: ["popular", "today"],
    "popular-week": ["popular", "week"],
    "popular-month": ["popular", "month"],
    "popular-year": ["popular", "year"]
  };
  var isObj = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
  var asList = (v) => Array.isArray(v) ? v : [];
  var objects = (v) => asList(v).filter(isObj);
  function galleryOf(js) {
    const from = js?.indexOf("{") ?? -1, to = js?.lastIndexOf("}") ?? -1;
    if (!js || from < 0 || to < from) return fail("changed", "a gallery's file holds no gallery");
    let value;
    try {
      value = JSON.parse(js.slice(from, to + 1));
    } catch {
      return fail("changed", "a gallery's file isn't JSON");
    }
    return isObj(value) ? value : fail("changed", "a gallery's file holds no gallery");
  }
  function keptOf(g) {
    const files = objects(g.files).map((f) => compact({
      hash: typeof f.hash === "string" ? f.hash : void 0,
      name: typeof f.name === "string" ? f.name : void 0,
      width: typeof f.width === "number" ? f.width : void 0,
      height: typeof f.height === "number" ? f.height : void 0
    }));
    const kept = compact({
      id: g.id,
      title: g.title,
      japanese_title: g.japanese_title,
      language: g.language,
      language_localname: g.language_localname,
      type: g.type,
      date: g.date,
      datepublished: g.datepublished,
      artists: g.artists,
      groups: g.groups,
      parodies: g.parodies ?? g.parodys,
      characters: g.characters,
      tags: g.tags,
      related: g.related,
      languages: objects(g.languages).map((l) => compact({ galleryid: l.galleryid, name: l.name })),
      nhentaigalleryid: g.nhentaigalleryid,
      files,
      pages: g.pages
    });
    if (JSON.stringify(kept).length <= MOST_KEPT) return kept;
    kept.files = files.map((f) => compact({ hash: f.hash, width: f.width, height: f.height }));
    if (JSON.stringify(kept).length <= MOST_KEPT) return kept;
    kept.files = files.map((f) => compact({ hash: f.hash }));
    if (JSON.stringify(kept).length <= MOST_KEPT) return kept;
    delete kept.files;
    kept.pages = files.length;
    return kept;
  }
  var video = (g) => g.type === "anime";
  var named2 = (list, key2) => objects(list).map((one) => one[key2]);
  function derivedOf(k) {
    const title = text(k.title) ?? text(k.japanese_title);
    const ja = text(k.japanese_title);
    const files = objects(k.files);
    const id = /^\d+$/.test(String(k.id)) ? String(k.id) : void 0;
    const sex = (t) => t.female === "1" || t.female === 1 ? "tag:female" : t.male === "1" || t.male === 1 ? "tag:male" : "tag";
    const tags = [
      ...objects(k.tags).map((t) => tag(sex(t), t.tag)),
      ...named2(k.parodies, "parody").map((n) => tag("parody", n)),
      ...named2(k.characters, "character").map((n) => tag("character", n)),
      ...named2(k.groups, "group").map((n) => tag("group", n))
    ].filter((t) => t !== void 0);
    const year = typeof k.datepublished === "string" ? /^(\d{4})/.exec(k.datepublished)?.[1] : void 0;
    const count = files.length || (typeof k.pages === "number" ? k.pages : 0);
    const others = objects(k.languages).map((l) => ({ ref: String(l.galleryid), language: languageCode(l.name) })).filter(({ ref }) => /^\d+$/.test(ref) && ref !== id);
    const nh = typeof k.nhentaigalleryid === "number" || typeof k.nhentaigalleryid === "string" ? String(k.nhentaigalleryid) : void 0;
    return compact({
      ref: id,
      title,
      altTitles: ja && ja !== title ? [{ lang: "ja", text: ja }] : void 0,
      cover: files[0]?.hash ? { hash: files[0].hash } : void 0,
      people: people(named2(k.artists, "artist"), ["art"]),
      tags,
      category: category(k.type, KINDS),
      language: languageCode(k.language),
      posted: seconds(k.date),
      years: year ? { start: Number(year) } : void 0,
      counts: count ? { pages: count } : void 0,
      related: [
        ...asList(k.related).map(String).filter((r) => /^\d+$/.test(r)).map((r) => ({ ref: r, relation: "similar" })),
        ...others.map((other) => compact({ ...other, relation: "translation" }))
      ],
      links: nh && /^\d+$/.test(nh) ? [{ site: "nhentai", id: nh, url: `https://nhentai.net/g/${nh}/` }] : void 0,
      pageHints: files.length && files.every((f) => f.width && f.height) ? files.map((f) => ({ width: f.width, height: f.height })) : void 0,
      thumbs: files.length && files.every((f) => f.hash) ? true : void 0
    });
  }
  function itemOf(k) {
    const item = derivedOf(k);
    if (!item.ref) return fail("changed", "a gallery has no number");
    return item.title ? item : fail("changed", "a gallery has no title");
  }
  function cardOf(k) {
    const { pageHints: _hints, thumbs: _thumbs, ...card } = itemOf(k);
    return card;
  }
  function idsOf(bytes) {
    if (!bytes) return fail("changed", "a list came with no bytes");
    const view = new DataView(bytes);
    const out = [];
    for (let at2 = 0; at2 + 4 <= view.byteLength; at2 += 4) out.push(view.getUint32(at2));
    return out;
  }
  var escaped = (s) => encodeURIComponent(s).replace(/%3A/gi, ":");
  function nozomi(area, tag2, language, [by, key2] = ADDED) {
    const ordered = by !== ADDED[0] || key2 !== ADDED[1];
    const path = area ? [area, ...ordered ? [by, key2] : [], `${escaped(tag2)}-${escaped(language)}`].join("/") : ordered ? `${by}/${key2}-${escaped(language)}` : `${escaped(tag2)}-${escaped(language)}`;
    return `${LTN}/${path}.nozomi`;
  }
  function termList(term, language, order = ADDED) {
    const colon = term.indexOf(":");
    const ns = term.slice(0, colon), name = term.slice(colon + 1);
    if (!name) return null;
    if (ns === "female" || ns === "male") return nozomi("tag", term, language, order);
    if (ns === "language") return nozomi(null, "index", name, order);
    return /^[a-z]+$/.test(ns) ? nozomi(ns, name, language, order) : null;
  }
  var either = (term) => term.includes("|");
  var imageId = (hash) => parseInt(hash.slice(-1) + hash.slice(-3, -1), 16);
  var serverOf = (rules, id) => rules.on.find(([, ids]) => ids.includes(id))?.[0] ?? rules.d;
  var pageAddress = (rules, hash) => `https://w${1 + serverOf(rules, imageId(hash))}.${CDN}/${rules.b}${imageId(hash)}/${hash}.webp`;
  var thumbAddress = (size) => (rules, hash) => `https://${String.fromCharCode(97 + serverOf(rules, imageId(hash)))}tn.${CDN}/webp${size}tn/${hash.slice(-1)}/${hash.slice(-3, -1)}/${hash}.webp`;
  function rulesOf(js) {
    const d = /\bvar\s+o\s*=\s*(\d+)/.exec(js ?? "")?.[1];
    const b = /\bb\s*:\s*['"]([^'"]*)['"]/.exec(js ?? "")?.[1];
    if (!js || d === void 0 || b === void 0) return fail("changed", "gg.js isn't as expected");
    const on = [];
    let pending = [];
    for (const m of js.matchAll(/\bcase\s+(\d+)\s*:|\bo\s*=\s*(\d+)\s*;\s*break\s*;/g)) {
      if (m[1] !== void 0) pending.push(Number(m[1]));
      else {
        on.push([Number(m[2]), pending]);
        pending = [];
      }
    }
    return { b, d: Number(d), on };
  }
  function nodeOf(bytes) {
    if (!bytes) return fail("changed", "a node of the word index came with no bytes");
    const view = new DataView(bytes);
    let at2 = 0;
    const int = () => {
      const v = view.getInt32(at2);
      at2 += 4;
      return v;
    };
    const long = () => {
      const v = Number(view.getBigUint64(at2));
      at2 += 8;
      return v;
    };
    const keys = [];
    for (let n = int(); n > 0; n--) {
      const size = int();
      if (size < 1 || size > 32) return fail("changed", "a node of the word index isn't as expected");
      keys.push(new Uint8Array(bytes, at2, size));
      at2 += size;
    }
    const datas = [];
    for (let n = int(); n > 0; n--) datas.push([long(), int()]);
    const subs = [];
    for (let n = 0; n < 17; n++) subs.push(long());
    return { keys, datas, subs };
  }
  var compare = (a, b) => {
    for (let i = 0; i < Math.min(a.length, b.length); i++) if (a[i] !== b[i]) return a[i] < b[i] ? -1 : 1;
    return 0;
  };
  var toBase64 = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes)));
  var fromBase64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)).buffer;
  var source_default = defineSource((h) => {
    const bytes = (url, from, to, see) => h.fetch(url, { as: "bytes", headers: { range: `bytes=${from}-${to}` }, ...see ? { see } : {} });
    const gallery = async (id) => {
      const had = await h.cache.get(`g:${id}`);
      if (isObj(had)) return had;
      const g = galleryOf((await h.fetch(`${LTN}/galleries/${id}.js`)).text);
      const kept = keptOf(g);
      if (JSON.stringify(kept).length <= MOST_GALLERY_KEPT) await h.cache.set(`g:${id}`, kept, KEPT_SECONDS);
      return g;
    };
    const cards = async (ids) => {
      const got = await Promise.all(ids.map((id) => gallery(String(id)).then((g) => video(g) ? void 0 : cardOf(keptOf(g)), (thrown) => {
        if (thrown?.code === "not-found") return void 0;
        throw thrown;
      })));
      return got.filter((card) => card !== void 0);
    };
    const rules = async (fresh) => {
      const had = fresh ? void 0 : await h.cache.get("gg");
      if (isObj(had)) return had;
      const value = rulesOf((await h.fetch(`${LTN}/gg.js`)).text);
      await h.cache.set("gg", value, RULES_SECONDS);
      return value;
    };
    const picture = async (hash, address) => {
      if (typeof hash !== "string" || !HASH.test(hash)) return fail("changed", "a picture is { hash }");
      try {
        return await h.picture(address(await rules(false), hash), { see: [403, 404] });
      } catch (thrown) {
        const status = thrown.status;
        if (status !== 403 && status !== 404) throw thrown;
        await h.cache.drop("gg");
        return h.picture(address(await rules(true), hash));
      }
    };
    const listPart = async (url, next, oldest = false) => {
      if (url && oldest) return endPart(url, next);
      const offset = typeof next === "number" && next > 0 ? next : 0;
      if (!url) return { items: [], next: null };
      const got = await bytes(url, offset * 4, (offset + PART) * 4 - 1, [404, 416]);
      if (got.status === 404 || got.status === 416) return { items: [], next: null };
      const all = idsOf(got.bytes);
      const ids = got.status === 200 ? all.slice(offset, offset + PART) : all;
      const total = got.status === 200 ? all.length : typeof got.total === "number" ? got.total / 4 : void 0;
      const after = offset + ids.length;
      return { items: await cards(ids), next: (total !== void 0 ? after < total : ids.length === PART) ? after : null };
    };
    const endPart = async (url, next) => {
      const from = typeof next === "number" && next > 0 ? next : null;
      const got = await h.fetch(url, { as: "bytes", headers: { range: from === null ? `bytes=-${PART * 4}` : `bytes=${Math.max(0, from - PART) * 4}-${from * 4 - 1}` }, see: [404, 416] });
      if (got.status === 404 || got.status === 416) return { items: [], next: null };
      const all = idsOf(got.bytes), whole2 = got.status === 200;
      const end = from ?? (whole2 ? all.length : (got.total ?? 0) / 4);
      const ids = whole2 ? all.slice(Math.max(0, end - PART), end) : all, left = end - ids.length;
      return { items: await cards(ids.reverse()), next: left > 0 ? left : null };
    };
    const whole = async (url) => {
      if (!url) return [];
      const got = await h.fetch(url, { as: "bytes", see: [404] });
      return got.status === 404 ? [] : idsOf(got.bytes);
    };
    const languagesOf = (how) => {
      const pressed = how?.language ? LANGUAGES.find((name) => languageCode(name) === how.language) : void 0;
      return [.../* @__PURE__ */ new Set([...listIn(how, "language").map((id) => id === "textless-narrative" ? TEXTLESS : id).filter((name) => name === TEXTLESS || LANGUAGES.includes(name)), ...pressed ? [pressed] : []])];
    };
    const typesOf = (how) => listIn(how, "category").filter((type) => TYPES.includes(type));
    const partOf = async (ids, at2, rest) => {
      const here = rest ? ids : ids.slice(at2), after = at2 + Math.min(PART, here.length), left = here.slice(PART);
      const next = rest || ids.length > MOST_SEARCH_KEPT ? { at: after, ids: left.slice(0, CARRIED) } : after;
      return { items: await cards(here.slice(0, PART)), next: left.length || rest && here.length === PART ? next : null };
    };
    const indexVersion = async () => {
      const had = await h.cache.get("index");
      if (typeof had === "string") return had;
      const version = text((await h.fetch(`${LTN}/galleriesindex/version`)).text);
      if (!version || !/^\d+$/.test(version)) return fail("changed", "the word index has no version");
      await h.cache.set("index", version, KEPT_SECONDS);
      return version;
    };
    const indexNode = async (version, address, depth) => {
      const key2 = `node:${version}:${address}`;
      const had = depth < 2 ? await h.cache.get(key2) : void 0;
      if (typeof had === "string") return nodeOf(fromBase64(had));
      const got = (await bytes(`${LTN}/galleriesindex/galleries.${version}.index`, address, address + NODE_BYTES - 1)).bytes;
      if (depth < 2 && got) await h.cache.set(key2, toBase64(got), KEPT_SECONDS);
      return nodeOf(got);
    };
    const byWord = async (word) => {
      const version = await indexVersion();
      const key2 = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(word))).slice(0, 4);
      let depth = 0;
      let node = await indexNode(version, 0, depth);
      for (; ; ) {
        let at3 = node.keys.findIndex((k) => compare(key2, k) <= 0);
        if (at3 < 0) at3 = node.keys.length;
        if (at3 < node.keys.length && compare(key2, node.keys[at3]) === 0) break;
        const sub = node.subs[at3];
        if (!sub) return [];
        node = await indexNode(version, sub, ++depth);
      }
      const at2 = node.keys.findIndex((k) => compare(key2, k) === 0);
      const [offset, length] = node.datas[at2] ?? fail("changed", "the word index names no data for a word it has");
      if (length < 4 || length > 1e8) return fail("changed", "the word index names data of no sense");
      const ids = idsOf((await bytes(`${LTN}/galleriesindex/galleries.${version}.data`, offset, offset + length - 1)).bytes);
      return ids.slice(1, 1 + ids[0]);
    };
    const anyOf = async (lists) => {
      const all = await Promise.all(lists);
      return all.length === 1 ? all[0] : [...new Set(all.flat())].sort((a, b) => b - a);
    };
    const byTerm = (term, languages, order = ADDED) => anyOf(term.split("|").flatMap((one) => one.includes(":") ? languages.map((language) => whole(termList(one, language, order))) : [byWord(one)]));
    const inOrder = async (languages, order) => {
      const theirs = (by) => anyOf(languages.map((language) => whole(nozomi(null, "index", language, by))));
      if (order === ADDED || languages.length === 1) return theirs(order);
      const has = new Set(await theirs(ADDED));
      return (await whole(nozomi(null, "index", "all", order))).filter((id) => has.has(id));
    };
    const source = {
      // (A list in one language and of one kind is a file of the site's. Several are put together, as a search is.)
      list: async (kind, next, how) => {
        if (!ORDERS[kind]) return fail("changed", `there is no list "${kind}"`);
        return source.search("", next, { ...how, sort: kind });
      },
      // The site's own search, as its pages run it: each term's galleries (a word by the word index, a namespaced
      // term or a chosen tag by its list), the first in the order chosen and every other narrowing it, terms with
      // `-` taken away.
      search: async (query, next, how) => {
        const spoken = languagesOf(how), languages = spoken.length ? spoken : ["all"], types = typesOf(how);
        const order = ORDERS[how?.sort ?? ""] ?? ADDED, oldest = how?.sort === "oldest";
        const terms = query.toLowerCase().trim().replace(/\s+or\s+/g, "|").split(/\s+/).filter(Boolean).map((t) => t.replace(/_/g, " "));
        for (const t of how?.tags ?? []) {
          const [area, prefix] = AREAS[t.kind] ?? [];
          const name = text(t.name)?.toLowerCase();
          if (area && name) terms.push(`${area === "tag" && prefix ? prefix : `${area}:`}${name}`);
        }
        for (const p of how?.people ?? []) {
          const name = text(p.name)?.toLowerCase();
          if (p.role === "art" && name) terms.push(`artist:${name}`);
        }
        if (types.length) terms.push(types.map((type) => `type:${type}`).join("|"));
        for (const t of listIn(how, "exclude").map((one) => one.toLowerCase().trim().replace(/^-+/, "").replace(/_/g, " ")).filter(Boolean)) {
          terms.push(`-${t.includes(":") ? t : `tag:${t}|female:${t}|male:${t}`}`);
        }
        const listed = (t) => t.includes(":") && !either(t);
        const positive = terms.filter((t) => !t.startsWith("-")).sort((a, b) => Number(listed(b)) - Number(listed(a)));
        const negative = terms.filter((t) => t.startsWith("-")).map((t) => t.slice(1)).filter(Boolean);
        if (!negative.length && languages.length === 1 && (!positive.length || positive.length === 1 && listed(positive[0]))) {
          return listPart(positive.length ? termList(positive[0], languages[0], order) : nozomi(null, "index", languages[0], order), next, oldest);
        }
        const carried = isObj(next) ? { at: Number(next.at), ids: asList(next.ids).map(Number) } : null;
        if (carried?.ids.length) return partOf(carried.ids, carried.at, true);
        const key2 = `search:${JSON.stringify([positive, negative, languages, order, oldest])}`;
        const had = await h.cache.get(key2);
        let ids;
        if (Array.isArray(had)) ids = had;
        else {
          const [first] = positive, lists = first?.split("|").every((one) => one.includes(":"));
          const starts = first && (order === ADDED ? lists || languages[0] === "all" : listed(first) && languages.length === 1);
          ids = starts ? await byTerm(first, languages, order) : await inOrder(languages, order);
          for (const term of starts ? positive.slice(1) : positive) {
            if (!ids.length) break;
            const has = new Set(await byTerm(term, languages));
            ids = ids.filter((id) => has.has(id));
          }
          for (const term of negative) {
            if (!ids.length) break;
            const has = new Set(await byTerm(term, languages));
            ids = ids.filter((id) => !has.has(id));
          }
        }
        if (oldest && !Array.isArray(had)) ids.reverse();
        if (ids.length <= MOST_SEARCH_KEPT) await h.cache.set(key2, ids, KEPT_SECONDS);
        return partOf(ids, carried?.at ?? (typeof next === "number" && next > 0 ? next : 0), false);
      },
      item: async (ref) => {
        if (!/^\d+$/.test(ref)) return fail("not-found", "a gallery's ref is its number");
        const kept = keptOf(await gallery(ref));
        if (video(kept)) return fail("not-found", "an anime is a video, with no pages to read");
        return { ...itemOf(kept), extra: kept };
      },
      pages: async (ref, had) => {
        if (!/^\d+$/.test(ref)) return fail("not-found", "a gallery's ref is its number");
        const kept = isObj(had) && String(had.id) === ref ? objects(had.files) : [];
        const files = kept.length && kept.every((f) => typeof f.hash === "string") ? kept : objects((await gallery(ref)).files);
        if (!files.length) return fail("not-found", "the gallery has no pages");
        return files.map((f) => {
          if (typeof f.hash !== "string" || !HASH.test(f.hash)) return fail("changed", "a page has no hash");
          return compact({ picture: { hash: f.hash }, width: typeof f.width === "number" ? f.width : void 0, height: typeof f.height === "number" ? f.height : void 0 });
        });
      },
      page: async (p) => picture(isObj(p) ? p.hash : void 0, pageAddress),
      // A cover, or a page's thumbnail (`small`).
      cover: async (p) => picture(isObj(p) ? p.hash : void 0, thumbAddress(isObj(p) && p.small === true ? "small" : "big")),
      thumbs: async (ref, _next, had) => {
        if (!/^\d+$/.test(ref)) return fail("not-found", "a gallery's ref is its number");
        const kept = isObj(had) && String(had.id) === ref ? objects(had.files) : [];
        const files = kept.length && kept.every((f) => typeof f.hash === "string") ? kept : objects((await gallery(ref)).files);
        return { items: files.flatMap((f, i) => typeof f.hash === "string" && HASH.test(f.hash) ? [{ page: i + 1, picture: { hash: f.hash, small: true } }] : []), next: null };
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
        if (!url || !/^(?:www\.)?hitomi\.la$/i.test(url.hostname)) return null;
        let path = url.pathname;
        try {
          path = decodeURIComponent(path);
        } catch {
        }
        const m = /^\/(?:reader|galleries)\/(\d+)\.html$/.exec(path) ?? /^\/(?:doujinshi|manga|cg|gamecg|imageset)\/[^/]*-(\d+)\.html$/.exec(path);
        return m ? { ref: m[1] } : null;
      }
    };
    return source;
  });
  return __toCommonJS(entry_exports);
})();
