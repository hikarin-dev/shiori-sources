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

  // packages/mangadex.org/entry.ts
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
  function lines(value) {
    if (typeof value !== "string") return text(value);
    const s = value.replace(INVISIBLE, "").replace(/\r\n?/g, "\n").split("\n").map((line) => line.replace(/[^\S\n]+/g, " ").trim()).join("\n").replace(/\n{3,}/g, "\n\n").trim();
    return nothing(s) ? void 0 : s;
  }
  var empty = (v) => v === void 0 || v === null || typeof v === "number" && Number.isNaN(v) || typeof v === "string" && v.trim() === "" || Array.isArray(v) && v.length === 0 || typeof v === "object" && v !== null && !Array.isArray(v) && Object.getPrototypeOf(v) === Object.prototype && Object.keys(v).length === 0;
  function compact(value) {
    const out = {};
    for (const [key2, v] of Object.entries(value)) {
      const kept2 = Array.isArray(v) ? v.filter((entry) => entry !== void 0) : v;
      if (!empty(kept2)) out[key2] = kept2;
    }
    return out;
  }

  // lib/html.ts
  var BLOCKS = /* @__PURE__ */ new Set([
    "ADDRESS",
    "ARTICLE",
    "ASIDE",
    "BLOCKQUOTE",
    "DD",
    "DIV",
    "DL",
    "DT",
    "FIGCAPTION",
    "FIGURE",
    "FOOTER",
    "FORM",
    "H1",
    "H2",
    "H3",
    "H4",
    "H5",
    "H6",
    "HEADER",
    "HR",
    "LI",
    "MAIN",
    "NAV",
    "OL",
    "PRE",
    "SECTION",
    "TABLE",
    "TR",
    "UL"
  ]);
  var PARAGRAPHS = /* @__PURE__ */ new Set(["P"]);
  var SKIPPED = /* @__PURE__ */ new Set(["SCRIPT", "STYLE", "TEMPLATE", "NOSCRIPT"]);
  var ELEMENT_NODE = 1;
  var TEXT_NODE = 3;
  function parse(html) {
    return new DOMParser().parseFromString(html, "text/html");
  }
  function walk(node, out) {
    for (const child of node.childNodes) {
      if (child.nodeType === TEXT_NODE) out.push(child.data.replace(/\s+/g, " "));
      if (child.nodeType !== ELEMENT_NODE) continue;
      const name = child.tagName.toUpperCase();
      if (SKIPPED.has(name)) continue;
      if (name === "BR") {
        out.push("\n");
        continue;
      }
      const edge = PARAGRAPHS.has(name) ? 2 : BLOCKS.has(name) ? 1 : 0;
      out.push(edge);
      walk(child, out);
      out.push(edge);
    }
  }
  function join(out) {
    let s = "";
    let breaks = 0;
    for (const piece of out) {
      if (typeof piece === "number") {
        breaks = Math.max(breaks, piece);
        continue;
      }
      if (breaks && piece.trim() === "") continue;
      if (breaks) s += "\n".repeat(breaks);
      breaks = 0;
      s += piece;
    }
    return s;
  }
  function plain(node) {
    if (node == null) return void 0;
    if (typeof node === "string") {
      if (!/<[a-z!/]/i.test(node)) return lines(parse(node).body.textContent);
      node = parse(node).body;
    }
    const out = [];
    walk(node, out);
    return lines(join(out));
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
    "esperanto": "eo"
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
  var LONG_CODES = new Set(Object.values(NAMES).map((c) => c.split("-")[0]).filter((c) => c.length === 3));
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
  var DATE_LIKE = /\d{4}\s*[-/.年년]\s*\d{1,2}\s*[-/.月월]\s*\d{1,2}|\d{1,2}\s*[-/.]\s*\d{1,2}\s*[-/.]\s*\d{2,4}/u;
  var YEAR_FROM = 1900;
  var YEAR_TO = 2099;
  function chapterNumber(name) {
    if (typeof name !== "string" && typeof name !== "number") return {};
    const s = String(name).normalize("NFKC").toLowerCase().replace(/\s+/g, " ").trim();
    const out = {};
    const volume = pick(VOLUME, s);
    if (volume !== void 0) out.volume = volume;
    let number = pick(CHAPTER, s);
    if (number === void 0 && volume === void 0 && !DATE_LIKE.test(s)) {
      const bare = BARE.exec(s);
      const n = bare ? Number(bare[1]) : void 0;
      if (n !== void 0 && !(Math.trunc(n) >= YEAR_FROM && Math.trunc(n) <= YEAR_TO)) number = n;
    }
    if (number !== void 0) out.number = number;
    return out;
  }
  function pick(patterns, s) {
    for (const re of patterns) {
      const m = re.exec(s);
      if (m) return Number(m[1]);
    }
    return void 0;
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
  var STATUS_WORDS = {
    "ongoing": "ongoing",
    "on going": "ongoing",
    "publishing": "ongoing",
    "releasing": "ongoing",
    "serializing": "ongoing",
    "serialising": "ongoing",
    "updating": "ongoing",
    "in progress": "ongoing",
    "\u9023\u8F09\u4E2D": "ongoing",
    "\u8FDE\u8F7D\u4E2D": "ongoing",
    "\u9023\u8F09": "ongoing",
    "\u8FDE\u8F7D": "ongoing",
    "\uC5F0\uC7AC\uC911": "ongoing",
    "\uC5F0\uC7AC": "ongoing",
    "berjalan": "ongoing",
    "en curso": "ongoing",
    "en emisi\xF3n": "ongoing",
    "public\xE1ndose": "ongoing",
    "em andamento": "ongoing",
    "em lan\xE7amento": "ongoing",
    "en cours": "ongoing",
    "\u0432\u044B\u043F\u0443\u0441\u043A\u0430\u0435\u0442\u0441\u044F": "ongoing",
    "\u043F\u0440\u043E\u0434\u043E\u043B\u0436\u0430\u0435\u0442\u0441\u044F": "ongoing",
    "\u0111ang ti\u1EBFn h\xE0nh": "ongoing",
    "completed": "completed",
    "complete": "completed",
    "finished": "completed",
    "ended": "completed",
    "\u5B8C\u7D50": "completed",
    "\u5B8C\u7ED3": "completed",
    "\u5DF2\u5B8C\u7ED3": "completed",
    "\u5DF2\u5B8C\u7D50": "completed",
    "\uC644\uACB0": "completed",
    "tamat": "completed",
    "selesai": "completed",
    "finalizado": "completed",
    "completado": "completed",
    "completo": "completed",
    "conclu\xEDdo": "completed",
    "termin\xE9": "completed",
    "terminado": "completed",
    "\u0437\u0430\u0432\u0435\u0440\u0448\u0451\u043D": "completed",
    "\u0437\u0430\u0432\u0435\u0440\u0448\u0435\u043D": "completed",
    "\u043E\u043A\u043E\u043D\u0447\u0435\u043D": "completed",
    "ho\xE0n th\xE0nh": "completed",
    "hiatus": "hiatus",
    "on hold": "hiatus",
    "paused": "hiatus",
    "\u4F11\u8F09": "hiatus",
    "\u4F11\u8F7D": "hiatus",
    "\uD734\uC7AC": "hiatus",
    "en pausa": "hiatus",
    "hiato": "hiatus",
    "en pause": "hiatus",
    "\u0437\u0430\u043C\u043E\u0440\u043E\u0436\u0435\u043D": "hiatus",
    "cancelled": "cancelled",
    "canceled": "cancelled",
    "discontinued": "cancelled",
    "dropped": "cancelled",
    "abandoned": "cancelled",
    "\u6253\u3061\u5207\u308A": "cancelled",
    "\uC911\uB2E8": "cancelled",
    "cancelado": "cancelled",
    "abandonado": "cancelled",
    "annul\xE9": "cancelled",
    "abandonn\xE9": "cancelled"
  };
  function status(word) {
    const s = text(word)?.normalize("NFKC").toLowerCase().replace(/[\s_-]+/g, " ");
    return s && Object.hasOwn(STATUS_WORDS, s) ? STATUS_WORDS[s] : void 0;
  }

  // packages/mangadex.org/capture.ts
  var FILE = /^[a-z]*(\d+)-[0-9a-f]{16,}\.[a-z]+$/i;
  var capture_default = defineCapture((at2) => ({
    // (The pages' own box is `.md--page`, but in a wide strip.)
    pictures: ".md--reader-pages img",
    // (Not its file: a person may have the site show its smaller copies, under the same names.)
    page: (img) => Number(FILE.exec(img.alt)?.[1]) || null,
    listed: () => {
      if (at2.reads(location.href)) return null;
      const cards = /* @__PURE__ */ new Map();
      for (const link of document.querySelectorAll('a[href*="/title/"]')) {
        const read = at2.reads(link.href);
        if (!read) continue;
        const img = (link.parentElement ?? link).querySelector('img[src*="/covers/"]');
        const had = cards.get(read.ref);
        const named2 = link.closest(".swiper-slide")?.querySelector("h2, h6") ?? link;
        cards.set(read.ref, { ref: read.ref, title: had?.title || (link.title || named2.textContent || "").trim(), cover: had?.cover || img?.src || "" });
      }
      return cards.size ? [...cards.values()] : null;
    }
  }));

  // packages/mangadex.org/source.ts
  var API = "https://api.mangadex.org";
  var UPLOADS = "https://uploads.mangadex.org";
  var REPORT = "https://api.mangadex.network/report";
  var UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
  var RATINGS2 = ["safe", "suggestive", "erotica", "pornographic"];
  var NO_GROUP = "00e03853-1b96-4f41-9542-c71b8692033b";
  var LIST_SIZE = 32;
  var IDS = 100;
  var FEED_SIZE = 500;
  var MOST = 1e4;
  var AT_HOME_SECONDS = 300;
  var ORDERS = {
    relevance: ["order[relevance]", "desc"],
    latest: ["order[latestUploadedChapter]", "desc"],
    "latest-last": ["order[latestUploadedChapter]", "asc"],
    popular: ["order[followedCount]", "desc"],
    "popular-last": ["order[followedCount]", "asc"],
    rated: ["order[rating]", "desc"],
    "rated-last": ["order[rating]", "asc"],
    new: ["order[createdAt]", "desc"],
    "new-last": ["order[createdAt]", "asc"],
    title: ["order[title]", "asc"],
    "title-desc": ["order[title]", "desc"],
    year: ["order[year]", "desc"],
    "year-last": ["order[year]", "asc"]
  };
  var LISTS = {
    latest: ["order[latestUploadedChapter]", "desc"],
    popular: ["order[followedCount]", "desc"],
    rated: ["order[rating]", "desc"],
    new: ["order[createdAt]", "desc"],
    "popular-new": ["order[followedCount]", "desc"]
  };
  var STAFF = "d2ae45e0-b5e2-4e7f-a688-17925c2d7d6b";
  var PICKED = { recommended: /^recommended$/i, "self-published": /^self-published$/i, seasonal: /^seasonal: (winter|spring|summer|fall) (\d{4})$/i };
  var SEASONS = ["winter", "spring", "summer", "fall"];
  var TAG_FILTERS = ["genre", "theme", "format", "warning"];
  var LINKS = {
    al: ["AniList", "https://anilist.co/manga/"],
    ap: ["Anime-Planet", "https://www.anime-planet.com/manga/"],
    bw: ["BookWalker", "https://bookwalker.jp/"],
    mu: ["MangaUpdates", "https://www.mangaupdates.com/series/"],
    nu: ["Novel Updates", "https://www.novelupdates.com/series/"],
    kt: ["Kitsu", "https://kitsu.app/manga/"],
    mal: ["MyAnimeList", "https://myanimelist.net/manga/"],
    amz: ["Amazon"],
    ebj: ["eBookJapan"],
    cdj: ["CDJapan"],
    raw: ["Original"],
    engtl: ["Official English"]
  };
  var CODES3 = {
    zh: "zh-Hans",
    "zh-hk": "zh-Hant",
    "zh-ro": "zh-Latn",
    "ja-ro": "ja-Latn",
    "ko-ro": "ko-Latn",
    "pt-br": "pt-BR",
    "es-la": "es-419",
    tl: "fil"
  };
  var SITE_CODES = Object.fromEntries(Object.entries(CODES3).map(([site, code2]) => [code2.toLowerCase(), site]));
  var KINDS = { genre: "genre", theme: "theme", format: "format", content: "tag" };
  var isObj = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
  var asList = (v) => Array.isArray(v) ? v : [];
  var str = (v) => typeof v === "string" && v ? v : void 0;
  var lang = (code2) => {
    if (typeof code2 !== "string") return void 0;
    const c = code2.toLowerCase();
    return Object.hasOwn(CODES3, c) ? CODES3[c] : languageCode(c);
  };
  var numberOf = (v) => {
    const n = typeof v === "string" && v.trim() ? Number(v) : typeof v === "number" ? v : NaN;
    return Number.isFinite(n) ? n : void 0;
  };
  var words2 = (v) => typeof v === "string" ? text(plain(v.replace(/</g, "&lt;"))) : void 0;
  var markdown = (v) => {
    if (typeof v !== "string") return void 0;
    const bare = v.replace(/\r\n?/g, "\n").replace(/!?\[([^\]]*)\]\((?:[^()\s]|\([^()]*\))*\)/g, "$1").replace(/<(https?:\/\/[^>\s]+)>/g, "$1").replace(/^\s{0,3}(?:[-*_]\s*){3,}$/gm, "").replace(/^\s{0,3}#{1,6}\s+/gm, "").replace(/^\s{0,3}>\s?/gm, "").replace(/(\*\*|__|~~)(.+?)\1/g, "$2").replace(/\\([\\`*_{}[\]()#+\-.!>~|])/g, "$1");
    return lines(plain(bare.replace(/</g, "&lt;")));
  };
  function address(path, params = []) {
    const q = new URLSearchParams();
    for (const [key2, value] of params) q.append(key2, String(value));
    const s = q.toString();
    return `${API}${path}${s ? `?${s}` : ""}`;
  }
  function mangaOf(entity) {
    if (!isObj(entity) || typeof entity.id !== "string" || !isObj(entity.attributes)) return fail("changed", "a title isn't as expected");
    const a = entity.attributes;
    const rels = asList(entity.relationships).filter(isObj);
    const named2 = (type) => rels.filter((r) => r.type === type && isObj(r.attributes) && str(r.attributes.name)).map((r) => ({ id: String(r.id), name: String(r.attributes.name) }));
    const tags = asList(a.tags).filter(isObj).flatMap((t) => {
      const at2 = isObj(t.attributes) ? t.attributes : {};
      const names = isObj(at2.name) ? at2.name : {};
      const name = str(names.en) ?? Object.values(names).map(str).find(Boolean);
      return name ? [{ id: String(t.id), name, ...str(at2.group) ? { group: String(at2.group) } : {} }] : [];
    });
    return compact({
      id: entity.id.toLowerCase(),
      title: isObj(a.title) ? a.title : void 0,
      altTitles: asList(a.altTitles).filter(isObj),
      description: isObj(a.description) && Object.keys(a.description).length ? a.description : void 0,
      originalLanguage: str(a.originalLanguage),
      contentRating: str(a.contentRating),
      demographic: str(a.publicationDemographic),
      status: str(a.status),
      year: typeof a.year === "number" ? a.year : void 0,
      tags,
      authors: named2("author"),
      artists: named2("artist"),
      cover: rels.filter((r) => r.type === "cover_art").map((r) => isObj(r.attributes) ? str(r.attributes.fileName) : void 0).find(Boolean),
      related: rels.filter((r) => r.type === "manga" && str(r.related)).map((r) => compact({ id: String(r.id).toLowerCase(), related: String(r.related), title: isObj(r.attributes) && isObj(r.attributes.title) ? r.attributes.title : void 0 })),
      languages: asList(a.availableTranslatedLanguages).filter((l) => typeof l === "string"),
      links: isObj(a.links) && Object.keys(a.links).length ? a.links : void 0
    });
  }
  function linksOf(links) {
    return Object.entries(isObj(links) ? links : {}).flatMap(([key2, value]) => {
      const [site, page] = Object.hasOwn(LINKS, key2) ? LINKS[key2] : [], said = str(value);
      if (!site || !said) return [];
      if (/^https?:\/\//.test(said)) return /^https:/.test(said) && URL.canParse(said) ? [{ site, url: said }] : [];
      if (!page || !/^[\w-]+(?:\/[\w-]+)?$/.test(said)) return [];
      return [{ site, id: said, url: key2 === "mu" && /^\d+$/.test(said) ? `https://www.mangaupdates.com/series.html?id=${said}` : `${page}${said}` }];
    });
  }
  function derivedOf(m) {
    const title = {};
    let bare;
    for (const [code2, value] of Object.entries(isObj(m.title) ? m.title : {})) {
      const t = words2(value);
      const l = lang(code2);
      if (t && l) title[l] ??= t;
      else if (t) bare ??= t;
    }
    const altTitles = [];
    for (const one of asList(m.altTitles).filter(isObj)) {
      for (const [code2, value] of Object.entries(one)) {
        const t = words2(value);
        const l = lang(code2);
        if (!t) continue;
        if (l && !(l in title)) title[l] = t;
        else if (!Object.values(title).includes(t) && t !== bare && !altTitles.some((x) => x.text === t && x.lang === l)) altTitles.push(l ? { lang: l, text: t } : { text: t });
      }
    }
    const description = {};
    for (const [code2, value] of Object.entries(isObj(m.description) ? m.description : {})) {
      const t = markdown(value);
      const l = lang(code2);
      if (t && l) description[l] ??= t;
    }
    const tagged = asList(m.tags).filter(isObj).map((t) => tag(KINDS[String(t.group)] ?? "tag", t.name));
    const tags = [...tagged, tag("demographic", m.demographic)].filter((t) => t !== void 0);
    const names = (list) => asList(list).filter(isObj).map((p) => p.name);
    const original = lang(m.originalLanguage);
    const has = (name) => tags.some((t) => t.name === name);
    const category = has("doujinshi") ? "doujinshi" : m.originalLanguage === "ja" ? "manga" : m.originalLanguage === "ko" ? "manhwa" : m.originalLanguage === "zh" || m.originalLanguage === "zh-hk" ? "manhua" : void 0;
    return compact({
      ref: m.id,
      title: Object.keys(title).length ? title : bare,
      altTitles,
      description: Object.keys(description).length ? description : void 0,
      cover: m.cover && m.id ? `${UPLOADS}/covers/${m.id}/${m.cover}` : void 0,
      people: mergePeople(people(names(m.authors), ["story"]), people(names(m.artists), ["art"])),
      tags,
      category,
      rating: m.contentRating && RATINGS2.includes(m.contentRating) ? m.contentRating : void 0,
      status: status(m.status),
      years: typeof m.year === "number" && m.year > 0 ? { start: m.year } : void 0,
      original,
      direction: has("long strip") ? "vertical" : void 0,
      related: asList(m.related).filter(isObj).map((r) => compact({
        ref: String(r.id),
        relation: r.related === "prequel" || r.related === "sequel" ? r.related : "other",
        title: words2(Object.values(isObj(r.title) ? r.title : {})[0])
      })),
      links: linksOf(m.links),
      languages: [...new Set(asList(m.languages).map(lang).filter((l) => l !== void 0))]
    });
  }
  var slug = (name) => name.toLowerCase().replace(/'/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^(?=\d)/, "n");
  function itemOf(m) {
    const item = derivedOf(m);
    return item.title ? item : fail("changed", "a title has no name");
  }
  var kept = (m) => compact({ kind: "title", mangaId: m.id, manga: m });
  function chapterOf(entity) {
    if (!isObj(entity) || typeof entity.id !== "string" || !isObj(entity.attributes)) return fail("changed", "a chapter isn't as expected");
    const a = entity.attributes;
    const pages = typeof a.pages === "number" ? a.pages : 0;
    const external = !!str(a.externalUrl) && (pages === 0 || pages === 1 && a.updatedAt !== a.readableAt);
    const volume = numberOf(a.volume);
    const own = numberOf(a.chapter);
    const whole = a.chapter == null && volume !== void 0;
    const title = words2(a.title) ?? (a.chapter == null && !whole ? "Oneshot" : void 0);
    const groups = asList(entity.relationships).filter(isObj).filter((r) => r.type === "scanlation_group" && r.id !== NO_GROUP && isObj(r.attributes)).map((r) => words2(r.attributes.name));
    return compact({
      ref: entity.id.toLowerCase(),
      kind: whole ? "volume" : void 0,
      number: whole ? volume : own ?? chapterNumber(title).number,
      volume: whole ? void 0 : volume,
      title,
      posted: seconds(a.readableAt) ?? seconds(a.publishAt),
      // (since when it can be read here, as the site shows it)
      groups: groups.filter((g) => !!g),
      language: lang(a.translatedLanguage),
      pages: !external && pages > 0 ? pages : void 0,
      lock: external ? { kind: "external" } : void 0
    });
  }
  var source_default = defineSource((h) => {
    const json = async (url, see) => {
      const answer = await h.fetch(url, { as: "json", ...see ? { see } : {} });
      if (!isObj(answer.json)) return fail("changed", "the API's answer isn't an object");
      return { status: answer.status, body: answer.json };
    };
    const languages = async () => {
      const chosen = await h.setting("languages");
      return Array.isArray(chosen) ? chosen.filter((l) => typeof l === "string").map((l) => SITE_CODES[l] ?? l) : [];
    };
    const ratings = RATINGS2.map((r) => ["contentRating[]", r]);
    const includes = [["includes[]", "author"], ["includes[]", "artist"], ["includes[]", "cover_art"]];
    const titles = async (asked, next) => {
      const offset = typeof next === "number" ? next : 0;
      const params = asked.some(([name]) => name === "contentRating[]") ? asked : [...asked, ...ratings];
      const { body } = await json(address("/manga", [["limit", LIST_SIZE], ["offset", offset], ...includes, ...params]));
      if (!Array.isArray(body.data)) return fail("changed", "a list has no data");
      const after = offset + LIST_SIZE;
      const total = typeof body.total === "number" ? body.total : 0;
      return {
        items: body.data.map((entity) => itemOf(mangaOf(entity))),
        next: after < total && after + LIST_SIZE <= MOST ? after : null
      };
    };
    const translated = async () => (await languages()).map((l) => ["availableTranslatedLanguage[]", l]);
    const picked = async (kind) => {
      const had = await h.cache.get("picked");
      if (isObj(had)) return asList(had[kind]);
      const { body } = await json(address(`/user/${STAFF}/list`, [["limit", IDS]]));
      const lists = asList(body.data).filter(isObj).map((l) => ({ name: isObj(l.attributes) ? str(l.attributes.name) ?? "" : "", titles: asList(l.relationships).filter(isObj).filter((r) => r.type === "manga").map((r) => String(r.id)) }));
      const season = (called, name) => {
        const [, when, year] = called.exec(name) ?? [];
        return when ? Number(year) * 4 + SEASONS.indexOf(when.toLowerCase()) : 0;
      };
      const found = Object.fromEntries(Object.entries(PICKED).map(([id, called]) => [id, lists.filter((l) => called.test(l.name)).sort((a, b) => season(called, b.name) - season(called, a.name))[0]?.titles.slice(0, IDS) ?? []]));
      await h.cache.set("picked", found, 3600);
      return found[kind];
    };
    const tagIds = async () => {
      const had = await h.cache.get("tags-by-slug");
      if (isObj(had)) return had;
      const { body } = await json(address("/manga/tag"));
      const ids = {};
      for (const t of asList(body.data).filter(isObj)) {
        const name = isObj(t.attributes) && isObj(t.attributes.name) ? str(t.attributes.name.en) : void 0;
        if (name && typeof t.id === "string") ids[slug(name)] = t.id;
      }
      if (!Object.keys(ids).length) return fail("changed", "the site lists no tags");
      await h.cache.set("tags-by-slug", ids, 3600);
      return ids;
    };
    const personId = async (name) => {
      const wanted = name.trim().toLowerCase(), key2 = `person:${wanted}`, had = await h.cache.get(key2);
      if (typeof had === "string") return had;
      const { body } = await json(address("/author", [["name", name.trim()], ["limit", 100]]));
      const found = asList(body.data).filter(isObj).find((p) => isObj(p.attributes) && str(p.attributes.name)?.toLowerCase() === wanted);
      if (typeof found?.id !== "string") return void 0;
      await h.cache.set(key2, found.id, 86400);
      return found.id;
    };
    const manga = async (id) => {
      const { status: code2, body } = await json(address(`/manga/${id}`, [...includes, ["includes[]", "manga"]]), [404]);
      return code2 === 404 ? null : mangaOf(body.data);
    };
    const seriesOfChapter = async (id) => {
      const { status: code2, body } = await json(address(`/chapter/${id}`), [404]);
      if (code2 === 404) return null;
      const series = isObj(body.data) ? asList(body.data.relationships).filter(isObj).find((r) => r.type === "manga") : void 0;
      return typeof series?.id === "string" ? series.id.toLowerCase() : fail("changed", "a chapter names no title");
    };
    const titled = (m) => m ? { ...itemOf(m), extra: kept(m) } : fail("not-found", "no such title");
    const atHome = async (chapter, fresh) => {
      const key2 = `at-home:${chapter}`;
      const had = fresh ? void 0 : await h.cache.get(key2);
      if (isObj(had)) return had;
      const { body } = await json(address(`/at-home/server/${chapter}`));
      const ch = isObj(body.chapter) ? body.chapter : {};
      const base = str(body.baseUrl), hash = str(ch.hash), files = (list) => asList(list).filter((f) => typeof f === "string");
      const data = files(ch.data), saver = files(ch.dataSaver);
      if (!base || !hash) return fail("changed", "the API names no server for the chapter");
      if (!data.length) return fail("not-found", "the chapter has no pages here");
      const value = { base: base.replace(/\/+$/, ""), hash, data, saver };
      await h.cache.set(key2, value, AT_HOME_SECONDS);
      return value;
    };
    const fetchPage = async (at2, file) => {
      const folder = at2.data.includes(file) ? "data" : at2.saver.includes(file) ? "data-saver" : null;
      if (!folder) return fail("changed", "the chapter no longer has this page");
      const url = `${at2.base}/${folder}/${at2.hash}/${file}`;
      const reported = !new URL(url).hostname.endsWith("mangadex.org");
      const started = Date.now();
      try {
        const got = await h.picture(url, { see: [403, 404] });
        if (reported) h.tell(REPORT, { url, success: true, cached: /^HIT/i.test(got.headers["x-cache"] ?? ""), bytes: got.bytes.byteLength, duration: got.took });
        return got;
      } catch (thrown) {
        if (reported) h.tell(REPORT, { url, success: false, cached: false, bytes: 0, duration: Date.now() - started });
        throw thrown;
      }
    };
    return {
      list: async (kind, next) => {
        if (Object.hasOwn(PICKED, kind)) {
          const ids = await picked(kind);
          if (!ids.length) return fail("changed", `the site's staff keep no list "${kind}"`);
          const { body } = await json(address("/manga", [["limit", IDS], ...includes, ...ids.map((id) => ["ids[]", id]), ...ratings, ...kind === "seasonal" ? [ORDERS.popular] : []]));
          return { items: asList(body.data).map((entity) => itemOf(mangaOf(entity))), next: null };
        }
        const order = LISTS[kind];
        if (!order) return fail("changed", `there is no list "${kind}"`);
        const since = kind === "popular-new" ? [["createdAtSince", `${new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10)}T00:00:00`]] : [];
        return titles([["hasAvailableChapters", "true"], ...await translated(), ...since, order], next);
      },
      search: async (query, next, how) => {
        const params = [];
        const q = text(query);
        if (q) params.push(["title", q]);
        for (const value of asList(how?.filters?.status)) params.push(["status[]", String(value)]);
        for (const value of asList(how?.filters?.rating)) params.push(["contentRating[]", String(value)]);
        for (const value of asList(how?.filters?.demographic)) params.push(["publicationDemographic[]", String(value)]);
        for (const value of asList(how?.filters?.original)) params.push(["originalLanguage[]", SITE_CODES[String(value)] ?? String(value)]);
        const year = /^\s*(\d{4})\s*$/.exec(String(how?.filters?.year ?? ""))?.[1];
        if (year) params.push(["year", year]);
        for (const { name, role } of how?.people ?? []) {
          const id = await personId(name);
          if (!id) return { items: [], next: null };
          params.push([role === "art" ? "artists[]" : "authors[]", id]);
        }
        const chosen = (id) => asList(how?.filters?.[id]).map(String);
        const wanted = how?.tags ?? [];
        const demographics = wanted.filter((t) => t.kind === "demographic");
        const tagged = [...TAG_FILTERS.flatMap(chosen), ...wanted.filter((t) => t.kind !== "demographic").map((t) => slug(t.name))];
        const out = TAG_FILTERS.flatMap((id) => chosen(`not-${id}`));
        for (const t of demographics) params.push(["publicationDemographic[]", t.name.toLowerCase()]);
        if (tagged.length || out.length) {
          const ids = await tagIds();
          if (tagged.some((name) => !ids[name])) return { items: [], next: null };
          params.push(...tagged.map((name) => ["includedTags[]", ids[name]]), ...out.flatMap((name) => ids[name] ? [["excludedTags[]", ids[name]]] : []));
          if (tagged.length && how?.filters?.any === true) params.push(["includedTagsMode", "OR"]);
          if (out.length && how?.filters?.["not-all"] === true) params.push(["excludedTagsMode", "AND"]);
        }
        if (how?.filters?.only === true) params.push(["hasAvailableChapters", "true"]);
        const spoken = chosen("language");
        params.push(...spoken.length ? spoken.map((l) => ["availableTranslatedLanguage[]", SITE_CODES[l] ?? l]) : await translated());
        const order = how?.sort ? ORDERS[how.sort] : void 0;
        if (order) params.push(order);
        return titles(params, next);
      },
      item: async (ref, had) => {
        const id = ref.toLowerCase();
        if (!UUID.test(id)) return fail("not-found", "a title's id is a UUID");
        const k = isObj(had) ? had : {};
        if (k.kind === "chapter") {
          const series2 = typeof k.mangaId === "string" && UUID.test(k.mangaId) ? k.mangaId : await seriesOfChapter(id);
          return titled(series2 ? await manga(series2) : null);
        }
        const found = await manga(id);
        if (found) return titled(found);
        const series = await seriesOfChapter(id);
        return titled(series ? await manga(series) : null);
      },
      chapters: async (ref, next) => {
        const every = isObj(next) && next.every === true;
        const offset = every ? Number(next.offset) : typeof next === "number" ? next : 0;
        const wanted = every ? [] : await languages();
        const { body } = await json(address(`/manga/${ref.toLowerCase()}/feed`, [
          ["limit", FEED_SIZE],
          ["offset", offset],
          ...wanted.map((l) => ["translatedLanguage[]", l]),
          ["includes[]", "scanlation_group"],
          ...RATINGS2.map((r) => ["contentRating[]", r]),
          // Left out, the feed gives chapters with pages and external ones alike (1 would give the empty or external ones alone).
          ["includeFuturePublishAt", 0],
          ["order[volume]", "asc"],
          ["order[chapter]", "asc"]
        ]));
        if (!Array.isArray(body.data)) return fail("changed", "a chapter list has no data");
        const all = body.data.filter((c) => !isObj(c) || !isObj(c.attributes) || c.attributes.pages !== 0 || str(c.attributes.externalUrl)).map(chapterOf);
        const after = offset + FEED_SIZE;
        const total = typeof body.total === "number" ? body.total : 0;
        if (!total && !offset && wanted.length) return { items: [], next: { every: true, offset: 0 } };
        return {
          // Releases of whole volumes after the chapters.
          items: [...all.filter((c) => c.kind !== "volume"), ...all.filter((c) => c.kind === "volume")],
          next: after < total && after + FEED_SIZE <= MOST ? every ? { every, offset: after } : after : null
        };
      },
      pages: async (ref) => {
        const chapter = ref.toLowerCase();
        if (!UUID.test(chapter)) return fail("not-found", "a chapter's id is a UUID");
        const at2 = await atHome(chapter, true);
        const files = await h.setting("quality") === "data-saver" && at2.saver.length === at2.data.length ? at2.saver : at2.data;
        return files.map((file) => ({ picture: { chapter, file } }));
      },
      page: async (picture) => {
        const p = isObj(picture) ? picture : {};
        const chapter = str(p.chapter), file = str(p.file);
        if (!chapter || !file) return fail("changed", "a page is { chapter, file }");
        try {
          return await fetchPage(await atHome(chapter, false), file);
        } catch (thrown) {
          const status2 = thrown.status;
          if (status2 !== 403 && status2 !== 404 && thrown.code !== "unavailable") throw thrown;
          await h.cache.drop(`at-home:${chapter}`);
          return fetchPage(await atHome(chapter, true), file);
        }
      },
      // What a kept title holds; nothing, where it keeps no title this source can read.
      derive: (had) => {
        const m = isObj(had) && isObj(had.manga) ? had.manga : null;
        if (!m) return null;
        const { id, ...rest } = m;
        const manga2 = str(id) ? { ...m, id: String(id).toLowerCase() } : rest;
        const derived = derivedOf(manga2);
        return Object.keys(derived).length ? { ...derived, extra: kept(manga2) } : null;
      },
      reads: (link) => {
        const url = URL.parse(link);
        if (!url || !/^(?:www\.)?mangadex\.org$/i.test(url.hostname)) return null;
        const [kind, id] = url.pathname.split("/").filter(Boolean).map((part) => part.toLowerCase());
        if (!id || !UUID.test(id)) return null;
        if (kind === "title" || kind === "manga") return { ref: id };
        if (kind === "chapter") return { ref: id, chapter: id, kept: { kind: "chapter", chapterId: id } };
        return null;
      }
    };
  });
  return __toCommonJS(entry_exports);
})();
