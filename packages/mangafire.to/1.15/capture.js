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

  // packages/mangafire.to/entry.ts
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
  function fail(code, message) {
    throw Object.assign(new Error(message ?? code), { code });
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
      const kept = Array.isArray(v) ? v.filter((entry) => entry !== void 0) : v;
      if (!empty(kept)) out[key2] = kept;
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

  // lib/filters.ts
  var valueOf = (how, id) => how?.filters?.[id];
  function leftOut(how) {
    return listIn(how, "exclude").flatMap((one2) => {
      const [, space, name] = /^\s*-*(?:([a-z]+):)?\s*(.*?)\s*$/i.exec(one2.replace(/"/g, ""));
      return name ? [{ ...space ? { space: space.toLowerCase() } : {}, name }] : [];
    });
  }
  function listIn(how, id) {
    const value = valueOf(how, id);
    return Array.isArray(value) ? value.map(String) : [];
  }
  var rangeIn = (how, id) => endsOf(how, id, (end) => typeof end === "number");
  function endsOf(how, id, fits) {
    const { from, to } = valueOf(how, id) ?? {};
    return { ...fits(from) ? { from } : {}, ...fits(to) ? { to } : {} };
  }
  function tagsIn(how, id = "tags") {
    return { in: [], out: [], ...valueOf(how, id) };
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
  var key = (s) => s.normalize("NFKD").replace(/[̀-ͯ]/g, "").normalize("NFC").toLowerCase().replace(/[()[\]_,.:/-]+/g, " ").replace(/\s+/g, " ").trim();
  var BY_NAME = new Map(Object.entries(NAMES).map(([name, code]) => [key(name), code]));
  var named = new Intl.DisplayNames(["en"], { type: "language", fallback: "none" });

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
    const names2 = Array.isArray(value) ? value : typeof value === "string" ? text(value)?.split(BETWEEN) ?? [] : [];
    return mergePeople(names2.flatMap((n) => {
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

  // packages/mangafire.to/capture.ts
  var PICTURES = "img.reader-page__image, img.reader-img";
  var capture_default = defineCapture((at2) => ({
    pictures: PICTURES,
    page: (img) => {
      const src = img.src;
      if (!/^https:\/\/[^/]*\.mfcdn\d*\.[a-z]+\//i.test(src)) return null;
      const said = /page\s+(\d+)/i.exec(img.alt)?.[1];
      return { n: said ? Number(said) : [...document.querySelectorAll(PICTURES)].indexOf(img) + 1, file: src };
    },
    listed: () => {
      if (at2.reads(location.href)) return null;
      const cards = /* @__PURE__ */ new Map();
      for (const link of document.querySelectorAll('a[href*="/title/"]')) {
        const read = at2.reads(link.href);
        if (!read || read.chapter) continue;
        const img = link.querySelector("img");
        const had = cards.get(read.ref);
        const title = had?.title || (link.querySelector('[class*="title"]')?.textContent || link.title || link.textContent || img?.alt || "").trim();
        const cover2 = had?.cover || img?.dataset.src || img?.src || "";
        cards.set(read.ref, { ref: read.ref, title, cover: cover2 });
      }
      return cards.size ? [...cards.values()] : null;
    }
  }));

  // packages/mangafire.to/source.ts
  var HOME = "https://mangafire.to";
  var LIST_SIZE = 30;
  var ROSTER_SIZE = 200;
  var OLD_VOLUME_BASE = 9e11;
  var RATINGS2 = ["safe", "suggestive", "erotica", "pornographic"];
  var STATUSES = { releasing: "ongoing", finished: "completed", on_hiatus: "hiatus", discontinued: "cancelled" };
  var RELEASES = { official: "Official", unofficial: "Unofficial" };
  var CODES2 = { "es-la": "es-419", "pt-br": "pt-BR" };
  var siteCode = (code) => code === "es-419" ? "es-la" : code.toLowerCase();
  var LINKS = { mal: "MyAnimeList", al: "AniList", mu: "MangaUpdates", md: "MangaDex", mb: "MangaBaka" };
  var ORDERS = {
    relevance: ["relevance", "desc"],
    latest: ["chapter_updated_at", "desc"],
    popular: ["views_30d", "desc"],
    "popular-week": ["views_7d", "desc"],
    "popular-all": ["views_total", "desc"],
    trending: ["trending", "desc"],
    new: ["created_at", "desc"],
    oldest: ["created_at", "asc"],
    rated: ["score", "desc"],
    rank: ["rank", "asc"],
    followed: ["follows_total", "desc"],
    title: ["title", "asc"],
    year: ["year", "desc"]
  };
  var LISTS = /* @__PURE__ */ new Set(["latest", "popular", "popular-week", "popular-all", "trending", "new", "rated", "rank", "followed"]);
  var TOPS = {
    "recent-day": ["popular", 1],
    "recent-week": ["popular", 7],
    "recent-month": ["popular", 30],
    "recent-quarter": ["popular", 90],
    "recent-halfyear": ["popular", 180],
    "recent-year": ["popular", 365],
    "followed-day": ["follows", 1],
    "followed-week": ["follows", 7],
    "followed-month": ["follows", 30],
    "followed-quarter": ["follows", 90],
    "followed-halfyear": ["follows", 180],
    "followed-year": ["follows", 365]
  };
  var MANY = {
    type: "types",
    status: "statuses",
    rating: "content_ratings"
  };
  var GENRES = {
    "action": "1",
    "adult": "268929",
    "adventure": "78",
    "boys-love": "4",
    "comedy": "5",
    "crime": "268921",
    "drama": "6",
    "ecchi": "7",
    "fantasy": "79",
    "girls-love": "9",
    "hentai": "268930",
    "historical": "268922",
    "horror": "530",
    "isekai": "13",
    "magical-girls": "268923",
    "mature": "268931",
    "mecha": "19",
    "medical": "268924",
    "mystery": "22",
    "philosophical": "268925",
    "psychological": "536",
    "romance": "26",
    "sci-fi": "28",
    "slice-of-life": "538",
    "smut": "268932",
    "sports": "34",
    "superhero": "268926",
    "thriller": "38",
    "tragedy": "268927",
    "wuxia": "268928"
  };
  var FORMATS = {
    "four-koma": "268970",
    "adaptation": "268973",
    "anthology": "268971",
    "award-winning": "268972",
    "doujinshi": "268974",
    "full-color": "268978",
    "long-strip": "268976",
    "oneshot": "268975",
    "web-comic": "268977"
  };
  var THEMES = {
    "aliens": "268933",
    "animals": "268934",
    "cooking": "268935",
    "crossdressing": "268936",
    "delinquents": "268937",
    "demons": "268938",
    "genderswap": "268939",
    "ghosts": "268940",
    "gyaru": "268941",
    "harem": "268942",
    "incest": "268943",
    "loli": "268944",
    "mafia": "268945",
    "magic": "268946",
    "martial-arts": "268947",
    "military": "268948",
    "monster-girls": "268949",
    "monsters": "268950",
    "music": "268951",
    "ninja": "268952",
    "office-workers": "268953",
    "police": "268954",
    "post-apocalyptic": "268955",
    "reincarnation": "268956",
    "reverse-harem": "268957",
    "samurai": "268958",
    "school-life": "268959",
    "shota": "268960",
    "supernatural": "268961",
    "survival": "268962",
    "time-travel": "268963",
    "traditional-games": "268964",
    "vampires": "268965",
    "video-games": "268966",
    "villainess": "268967",
    "virtual-reality": "268968",
    "zombies": "268969"
  };
  var DEMOGRAPHICS = {
    "josei": "268919",
    "kodomo": "340652",
    "seinen": "268920",
    "shoujo": "268917",
    "shounen": "268918"
  };
  var optionId = (name) => {
    const s = name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    return s === "4-koma" ? "four-koma" : s;
  };
  var ALL_GENRES = { ...GENRES, ...FORMATS };
  var TAGS = { ...ALL_GENRES, ...THEMES, ...DEMOGRAPHICS };
  var isObj = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
  var asList = (v) => Array.isArray(v) ? v : [];
  var str = (v) => typeof v === "string" && v ? v : typeof v === "number" && Number.isFinite(v) ? String(v) : void 0;
  var num = (v) => {
    const n = typeof v === "string" && v.trim() ? Number(v) : v;
    return typeof n === "number" && Number.isFinite(n) ? n : void 0;
  };
  var lang = (code) => {
    if (typeof code !== "string" || !code) return void 0;
    return CODES2[code.toLowerCase()] ?? code.toLowerCase();
  };
  var either = (o, ...names2) => names2.map((n) => o[n]).find((v) => v !== void 0 && v !== null);
  function listed(body) {
    const list = isObj(body) ? either(body, "data", "items") : void 0;
    if (!Array.isArray(list)) return fail("changed", "a list has no entries");
    const meta = isObj(body) && isObj(body.meta) ? body.meta : {};
    const last = num(either(meta, "last_page", "lastPage")), page = num(meta.page);
    const more = either(meta, "has_more", "hasNext") ?? (last !== void 0 && page !== void 0 ? page < last : false);
    return { list: list.filter(isObj), more: more === true && list.length > 0 };
  }
  var one = (body) => isObj(body) && "data" in body ? body.data : body;
  function cover(p, card = false) {
    if (!isObj(p)) return void 0;
    return card ? str(p.medium) ?? str(p.large) ?? str(p.small) : str(p.large) ?? str(p.medium) ?? str(p.small);
  }
  var MADE_IN = { manga: "ja", manhwa: "ko", manhua: "zh" };
  var originalOf = (type) => typeof type === "string" && Object.hasOwn(MADE_IN, type) ? MADE_IN[type] : void 0;
  var kindOf = (type) => category(typeof type === "string" ? type : void 0, CATEGORIES);
  var statusOf = (s) => typeof s === "string" && Object.hasOwn(STATUSES, s) ? STATUSES[s] : void 0;
  var names = (list) => asList(list).filter(isObj).map((e) => text(either(e, "name", "title")));
  var tagsOf = (list, kind) => asList(list).filter(isObj).map((e) => tag(kind, either(e, "name", "title")));
  var yearOf = (t) => {
    const year = num(t.year);
    return year ? { start: year } : void 0;
  };
  var ratingOf = (t) => {
    const r = str(either(t, "content_rating", "contentRating"));
    return r && RATINGS2.includes(r) ? r : void 0;
  };
  function cardOf(t) {
    if (!isObj(t)) return fail("changed", "a title isn't as expected");
    const ref = str(either(t, "hid", "id"));
    const title = text(either(t, "title", "name"));
    if (!ref || !title) return fail("changed", "a title has no id or no name");
    return compact({
      ref,
      title,
      cover: cover(t.poster, true),
      category: kindOf(t.type),
      original: originalOf(t.type),
      rating: ratingOf(t),
      status: statusOf(t.status),
      years: yearOf(t),
      updated: seconds(either(t, "chapter_updated_at", "chapterUpdatedAt")),
      counts: compact({ chapters: Math.floor(num(either(t, "latest_chapter", "latestChapter")) ?? 0) || void 0 }),
      stats: compact({ score: num(t.rated_avg) || void 0, rank: num(t.rank) })
    });
  }
  function derivedOf(t, hid = str(either(t, "hid", "id"))) {
    const ref = hid;
    const title = text(either(t, "title", "name"));
    const altTitles = [...new Set(asList(either(t, "alt_titles", "altTitles")).map(text))].filter((alt) => !!alt && alt !== title).map((alt) => ({ text: alt }));
    const linked = Array.isArray(t.links) ? t.links.filter(isObj).map((l) => [l.site, l.url]) : isObj(t.links) ? Object.entries(t.links) : [];
    const links = linked.flatMap(([key2, url]) => {
      const site = typeof key2 === "string" ? LINKS[key2] : void 0, address = typeof url === "string" && url.startsWith("https://") ? url : void 0;
      const id = key2 === "mal" ? str(t.mal_id) : key2 === "al" ? str(t.anilist_id) : void 0;
      return site && address ? [compact({ site, id, url: address })] : [];
    });
    const rated = isObj(t.rating) ? t.rating : {};
    const score = num(either(rated, "average")) ?? num(either(t, "rated_avg", "rating"));
    const votes = num(either(rated, "count")) ?? num(t.ratingCount);
    const favourites = num(t.follows), rank = num(t.rank);
    return compact({
      ref,
      title,
      altTitles,
      description: plain(str(either(t, "synopsis_html", "synopsisHtml", "synopsis", "description"))),
      cover: cover(t.poster),
      people: mergePeople(people(names(t.authors), ["story"]), people(names(t.artists), ["art"])),
      tags: [
        ...tagsOf(t.genres, "genre"),
        ...tagsOf(t.themes, "theme"),
        ...tagsOf(t.demographics, "demographic"),
        ...tagsOf(t.formats, "format"),
        ...tagsOf(t.tags, "tag")
      ].filter((x) => x !== void 0),
      category: kindOf(t.type),
      original: originalOf(t.type),
      rating: ratingOf(t),
      status: statusOf(t.status),
      years: yearOf(t),
      updated: seconds(either(t, "chapter_updated_at", "chapterUpdatedAt")),
      direction: names(t.formats).includes("Long Strip") ? "vertical" : void 0,
      links,
      languages: languagesOf(t),
      stats: compact({ score: votes ? score : void 0, votes, favourites, rank })
    });
  }
  function itemOf(t) {
    const item = derivedOf(t);
    return item.ref && item.title ? item : fail("changed", "a title has no id or no name");
  }
  var keptOf = (t, hid = str(either(t, "hid", "id"))) => compact({ kind: "title", titleHid: hid, title: t });
  var titled = (t) => ({ ...itemOf(t), extra: keptOf(t) });
  var languagesOf = (t) => isObj(t) ? [...new Set(asList(t.languages).map(lang).filter((x) => x !== void 0))] : [];
  var postedOf = (c) => num(either(c, "created_at", "createdAt"));
  function chapterOf(hid, slug, c) {
    const id = str(c.id);
    if (!id) return fail("changed", "a chapter has no id");
    const number = num(c.number);
    const release = typeof c.type === "string" ? RELEASES[c.type] : void 0;
    return compact({
      ref: `${hid}~${id}`,
      number,
      volume: num(c.volume),
      title: text(c.name),
      posted: seconds(postedOf(c)),
      groups: release ? [release] : void 0,
      language: lang(c.language),
      extra: compact({ titleHid: hid, chapterId: id, slug, number, language: str(c.language), type: str(c.type) })
    });
  }
  function volumeOf(hid, slug, v) {
    if (!str(v.id)) return fail("changed", "a volume has no id");
    const id = `v-${str(v.id)}`;
    return compact({
      ref: `${hid}~${id}`,
      kind: "volume",
      number: num(v.number),
      title: text(v.name),
      language: lang(v.language),
      thumbnail: str(v.poster_url),
      extra: compact({ titleHid: hid, chapterId: id, slug, number: num(v.number), language: str(v.language), kind: "volume" })
    });
  }
  function partsOf(ref) {
    const [hid, id] = ref.split("~");
    return id ? { hid, id } : { hid };
  }
  var slugIn = (kept) => {
    if (!isObj(kept)) return void 0;
    return str(kept.slug) ?? (isObj(kept.title) ? str(kept.title.slug) : void 0);
  };
  function linkOf(ref, kept) {
    const { hid, id } = partsOf(ref);
    if (!/^[A-Za-z0-9]+$/.test(hid) || id !== void 0 && !/^(?:v-)?[A-Za-z0-9]+$/.test(id)) return null;
    const slug = slugIn(kept);
    const title = `${HOME}/title/${hid}${slug ? `-${slug}` : ""}`;
    if (!id) return title;
    return id.startsWith("v-") ? `${title}/volume/${id.slice(2)}` : `${title}/chapter/${id}`;
  }
  function readsOf(address) {
    const url = URL.parse(address);
    if (!url || !/^(?:www\.)?mangafire\.to$/i.test(url.hostname)) return null;
    const [first, second, third, fourth] = url.pathname.split("/").filter(Boolean).map(decodeURIComponent);
    if (first === "title" && second) {
      const hid = /^([A-Za-z0-9]+)(?:-|$)/.exec(second)?.[1];
      if (!hid) return null;
      if (!third) return { ref: hid };
      if ((third === "chapter" || third === "volume") && fourth) {
        return /^[A-Za-z0-9]+$/.test(fourth) ? { ref: hid, chapter: `${hid}~${third === "volume" ? "v-" : ""}${fourth}` } : null;
      }
      return /^\d+-chapter-/.test(third) ? { ref: hid } : null;
    }
    if ((first === "manga" || first === "read") && second) {
      const hid = /\.([A-Za-z0-9]+)$/.exec(second)?.[1];
      return hid ? { ref: hid } : null;
    }
    return null;
  }
  var source_default = defineSource((h) => {
    const api = async (path, params = {}) => {
      const answer = await h.page("site", "get", { path, params });
      if (!isObj(answer) || typeof answer.status !== "number") return fail("changed", "the site's page answered nothing that can be read");
      const { status, data } = answer;
      if (status >= 200 && status < 300 && data !== null && data !== void 0) return data;
      const said = isObj(data) ? String(either(data, "error", "message") ?? "") : typeof data === "string" ? data.slice(0, 200) : "";
      if (status === 404) return fail("not-found", said || "the site has no such thing");
      return fail("unavailable", `the site's API answered ${status}`);
    };
    const languages = async () => {
      const chosen = await h.setting("languages");
      return Array.isArray(chosen) ? chosen.filter((l) => typeof l === "string") : [];
    };
    const titles = async (params, next) => {
      const page = typeof next === "number" ? next : 1;
      const { list, more } = listed(await api("/titles", { ...params, page, limit: LIST_SIZE }));
      return { items: list.map(cardOf), next: more ? page + 1 : null };
    };
    const title = async (hid) => {
      const t = one(await api(`/titles/${hid}`));
      if (!isObj(t)) return fail("not-found", "no such title");
      return t;
    };
    const lookup = async (name, kind) => {
      const key2 = `${kind}:${name}`;
      const kept = await h.cache.get(key2);
      if (typeof kept === "string") return kept || void 0;
      const rows = asList(one(await api("/tags", kind === "tag" ? { type: "tag", keyword: name } : { keyword: name })));
      const found = rows.filter(isObj).find((r) => r.type === kind && String(r.name ?? "").toLowerCase() === name);
      const id = found ? str(found.id) : void 0;
      await h.cache.set(key2, id ?? "", 3600);
      return id;
    };
    const browse = async (query, how, kind, next) => {
      const params = {};
      const words2 = text(query);
      if (words2) params.keyword = words2.slice(0, 200);
      const add = (param, id) => {
        const was = params[param] ?? [];
        if (!was.includes(id)) params[param] = [...was, id];
      };
      for (const [filter, param] of Object.entries(MANY)) {
        for (const value of listIn(how, filter)) add(param, value);
      }
      const tags = tagsIn(how);
      for (const one2 of tags.in) if (TAGS[one2]) add("genres_in", TAGS[one2]);
      for (const one2 of tags.out) if (TAGS[one2]) add("genres_ex", TAGS[one2]);
      for (const { space, name } of leftOut(how)) {
        const id = !space || space !== "tag" ? TAGS[optionId(name)] : void 0, typed = id ?? await lookup(name.toLowerCase(), "tag");
        if (typed !== void 0) add("genres_ex", typed);
      }
      const year = rangeIn(how, "year"), chapters = rangeIn(how, "chapters");
      if (year.from) params.year_from = year.from;
      if (chapters.from) params.min_chap = chapters.from;
      if (year.to) params.year_to = year.to;
      if (chapters.to) params.max_chap = chapters.to;
      if (how?.filters?.hot === true) params.hot = 1;
      for (const t of how?.tags ?? []) {
        const name = optionId(t.name);
        const id = t.kind === "genre" || t.kind === "format" ? ALL_GENRES[name] : t.kind === "theme" ? THEMES[name] : t.kind === "demographic" ? DEMOGRAPHICS[name] : await lookup(t.name.toLowerCase(), "tag");
        if (id === void 0) return { items: [], next: null };
        add(t.kind === "theme" ? "theme_ids" : t.kind === "demographic" ? "demographics" : "genres_in", id);
      }
      for (const p of how?.people ?? []) {
        const id = await lookup(p.name.toLowerCase(), p.role === "art" ? "artist" : "author");
        if (id === void 0) return { items: [], next: null };
        add(p.role === "art" ? "artists" : "authors", id);
      }
      const mode = tags.match === "any" ? "or" : "and";
      if (asList(params.genres_in).length > 1 || asList(params.genres_ex).length) params.genres_mode = mode;
      if (asList(params.theme_ids).length > 1) params.theme_mode = mode;
      const sort = how?.sort && ORDERS[how.sort] ? how.sort : kind ?? (words2 ? "relevance" : "latest");
      const order = ORDERS[sort === "relevance" && !words2 ? "latest" : sort];
      params.order = { [order[0]]: order[1] };
      const asked = [...new Set([...how?.language ? [how.language] : [], ...listIn(how, "language")].map(siteCode))];
      const chosen = asked.length ? asked : (await languages()).map(siteCode);
      if (chosen.length) params.languages = chosen;
      return titles(params, next);
    };
    return {
      list: async (kind, next, how) => {
        const top = TOPS[kind];
        if (!top) return LISTS.has(kind) ? browse("", how, kind, next) : fail("changed", `there is no list "${kind}"`);
        const rated = listIn(how, "rating"), types = listIn(how, "type");
        const params = { type: top[0], days: top[1], limit: LIST_SIZE, content_ratings: rated.length ? rated : RATINGS2, ...types.length ? { types } : {} };
        return { items: listed(await api("/titles/top", params)).list.map(cardOf), next: null };
      },
      search: async (query, next, how) => browse(query, how, void 0, next),
      // A list names no title's tags or people: each card's own title is asked. One that can't be had leaves its card
      // as it was; none of them, the call fails as the first did.
      detailsOf: async (cards) => {
        const got = await Promise.allSettled(cards.map((card) => title(card.ref)));
        const failed = got.find((g) => g.status === "rejected");
        if (failed && got.every((g) => g.status === "rejected")) throw failed.reason;
        return cards.map((card, i) => {
          const g = got[i];
          if (g.status === "rejected") return card;
          const { altTitles, people: people2, tags } = derivedOf(g.value);
          return compact({ ...card, altTitles, people: people2, tags });
        });
      },
      item: async (ref, kept) => {
        const k = isObj(kept) ? kept : {};
        const hid = str(k.titleHid) ?? partsOf(ref).hid;
        if (!/^[A-Za-z0-9]+$/.test(hid) || /^\d+$/.test(hid) && !str(k.titleHid)) return fail("not-found", "not a title's id");
        return titled(await title(hid));
      },
      chapters: async (ref, next, kept) => {
        const { hid } = partsOf(ref);
        const slug = slugIn(kept);
        const at2 = isObj(next) ? next : {}, page = typeof at2.p === "number" ? at2.p : 1;
        let t = isObj(kept) && isObj(kept.title) ? kept.title : {};
        if (!languagesOf(t).length) t = await title(hid);
        const had = languagesOf(t).map(siteCode), wanted = (await languages()).map(siteCode).filter((c) => had.includes(c));
        if (!had.length) return { items: [], next: null };
        const roster = async (of, p) => {
          const { list, more: more2 } = listed(await api(`/titles/${hid}/${of}`, { language: wanted.length === 1 ? wanted[0] : "all", page: p, limit: ROSTER_SIZE, order: "asc" }));
          return { items: list.filter((c) => wanted.length < 2 || wanted.includes(String(c.language))).map((c) => (of === "volumes" ? volumeOf : chapterOf)(hid, slug, c)), more: more2 };
        };
        const volumes = async (p) => {
          if (either(t, "has_volumes", "hasVolumes") === false) return { items: [], next: null };
          const { items: items2, more: more2 } = await roster("volumes", p);
          return { items: items2, next: more2 ? { v: true, p: p + 1 } : null };
        };
        if (at2.v === true) return volumes(page);
        const { items, more } = await roster("chapters", page);
        if (more) return { items, next: { p: page + 1 } };
        const whole = await volumes(1);
        return { items: [...items, ...whole.items], next: whole.next };
      },
      pages: async (ref) => {
        const { id } = partsOf(ref);
        if (!id || !/^(?:v-)?[A-Za-z0-9]+$/.test(id)) return fail("not-found", "not a chapter's ref");
        const got = one(await api(id.startsWith("v-") ? `/volumes/${id.slice(2)}` : `/chapters/${id}`));
        if (!isObj(got)) return fail("not-found", "no such chapter");
        const pages = asList(isObj(got.pages) ? either(got.pages, "data", "items") : got.pages).filter(isObj).map((p) => {
          const url = str(p.url);
          if (!url?.startsWith("https://")) return fail("changed", "a page has no address");
          const width = num(p.width), height = num(p.height);
          return width && height ? { picture: url, width, height } : { picture: url };
        });
        if (!pages.length) return fail("not-found", "the chapter has no pages");
        return pages;
      },
      // What a kept title holds (its id where the title or the record keeps it); nothing, where it keeps no title.
      derive: (kept) => {
        const t = isObj(kept) && isObj(kept.title) ? kept.title : null;
        if (!t) return null;
        const hid = str(either(t, "hid", "id")) ?? str(kept.titleHid);
        const derived = derivedOf(t, hid);
        return Object.keys(derived).length ? { ...derived, extra: keptOf(t, hid) } : null;
      },
      link: linkOf,
      reads: readsOf,
      moved: movedOf
    };
  });
  function movedOf(ref, kept) {
    if (!/^\d{1,12}$/.test(ref) || !isObj(kept) || kept.kind !== "chapter") return null;
    const hid = str(kept.titleHid);
    const c = isObj(kept.chapter) ? kept.chapter : {};
    const number = num(c.number);
    if (!hid || number === void 0) return null;
    const volume = Number(ref) >= OLD_VOLUME_BASE;
    const language = lang(either(kept, "language") ?? c.language);
    const posted = volume ? void 0 : seconds(num(either(c, "createdAt", "created_at")));
    const type = !volume && typeof c.type === "string" && c.type ? c.type : void 0;
    return {
      series: hid,
      match: compact({ number, kind: volume ? "volume" : void 0, language, posted, extra: type ? { type } : void 0 })
    };
  }
  return __toCommonJS(entry_exports);
})();
