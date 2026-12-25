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

  // packages/omegascans.org/entry.ts
  var entry_exports = {};
  __export(entry_exports, {
    capture: () => capture_default,
    source: () => source_default
  });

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

  // lib/cards.ts
  async function filled(cards, ask) {
    const got = await Promise.allSettled(cards.map(ask));
    const failed = got.find((g) => g.status === "rejected");
    if (failed && got.every((g) => g.status === "rejected")) throw failed.reason;
    return cards.map((card, i) => {
      const g = got[i];
      return g.status === "fulfilled" ? { ...card, ...g.value } : card;
    });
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
  function absolute(href, base) {
    const h = href?.trim();
    if (!h) return void 0;
    const url = URL.parse(h, base);
    if (!url || url.protocol !== "https:" && url.protocol !== "http:") return void 0;
    url.protocol = "https:";
    return url.href;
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
    "esperanto": "eo"
  };
  var key = (s) => s.normalize("NFKD").replace(/[̀-ͯ]/g, "").normalize("NFC").toLowerCase().replace(/[()[\]_,.:/-]+/g, " ").replace(/\s+/g, " ").trim();
  var BY_NAME = new Map(Object.entries(NAMES).map(([name, code]) => [key(name), code]));
  var named = new Intl.DisplayNames(["en"], { type: "language", fallback: "none" });
  var LONG_CODES = new Set(Object.values(NAMES).map((c) => c.split("-")[0]).filter((c) => c.length === 3));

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

  // packages/omegascans.org/capture.ts
  var PICTURES = 'img[src*="/uploads/series/"]';
  var capture_default = defineCapture((at2) => ({
    pictures: PICTURES,
    page: (img) => ({ n: [...document.querySelectorAll(PICTURES)].indexOf(img) + 1, file: img.src }),
    listed: () => {
      if (at2.reads(location.href)) return null;
      const cards = /* @__PURE__ */ new Map();
      for (const link of document.querySelectorAll('a[href*="/series/"]')) {
        const read = at2.reads(link.href);
        if (!read || read.chapter) continue;
        const had = cards.get(read.ref), img = link.querySelector("img");
        cards.set(read.ref, { ref: read.ref, title: had?.title || (link.textContent ?? "").trim(), cover: had?.cover || img?.src || "" });
      }
      return cards.size ? [...cards.values()].map((card) => ({ ...card, title: card.title || card.ref.replaceAll("-", " ") })) : null;
    }
  }));

  // packages/omegascans.org/source.ts
  var API = "https://api.omegascans.org";
  var LIST_SIZE = 12;
  var SLUG = /^[a-z0-9][a-z0-9-]*$/;
  var ORDERS = {
    popular: ["total_views", "desc"],
    latest: ["latest", "desc"],
    new: ["created_at", "desc"],
    title: ["title", "asc"],
    updated: ["updated_at", "desc"],
    "popular-last": ["total_views", "asc"],
    "latest-last": ["latest", "asc"],
    "new-last": ["created_at", "asc"],
    "title-desc": ["title", "desc"],
    "updated-last": ["updated_at", "asc"]
  };
  var LISTS = /* @__PURE__ */ new Set(["latest", "popular", "new", "official"]);
  var TRENDING = { trending: "daily", "trending-week": "weekly" };
  var STATUSES = { ongoing: "Ongoing", hiatus: "Hiatus", dropped: "Dropped", completed: "Completed" };
  var GENRES = {
    ability: 29,
    action: 24,
    adventure: 35,
    bdsm: 38,
    breeding: 45,
    campus: 20,
    cohabitation: 27,
    comedy: 19,
    countryside: 47,
    crime: 21,
    cult: 48,
    drama: 2,
    ecchi: 37,
    fantasy: 3,
    friendsmom: 44,
    "group-sex": 51,
    hardcore: 4,
    harem: 8,
    humiliation: 40,
    hypnosis: 9,
    isekai: 13,
    magicalgirl: 41,
    "married-woman": 49,
    milf: 16,
    military: 25,
    modernfantasy: 46,
    netorare: 12,
    netori: 11,
    "novel-adaptation": 10,
    ntl: 34,
    ntr: 33,
    office: 17,
    possession: 42,
    revenge: 22,
    romance: 1,
    seinen: 32,
    "slice-of-life": 36,
    sm: 5,
    "special-ability": 53,
    sports: 52,
    stepmom: 43,
    supernatural: 23,
    teacher: 39,
    training: 28,
    yuri: 14
  };
  var optionId = (name) => name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  var WEEKDAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
  var HANGUL = /[ᄀ-ᇿ㄰-㆏가-힯]/u;
  var KANA = /[぀-ヿ]/u;
  var isObj = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
  var asList = (v) => Array.isArray(v) ? v : [];
  var str = (v) => typeof v === "string" && v.trim() ? v.trim() : void 0;
  var num = (v) => {
    const n = typeof v === "string" && v.trim() ? Number(v) : v;
    return typeof n === "number" && Number.isFinite(n) ? n : void 0;
  };
  var address = (v) => {
    const s = str(v);
    return s ? absolute(/^https?:\/\//i.test(s) ? s : `${API}/${s.replace(/^\/+/, "")}`, API) : void 0;
  };
  var scriptOf = (s) => HANGUL.test(s) ? "ko" : KANA.test(s) ? "ja" : void 0;
  function seriesOf(s) {
    if (!isObj(s)) return fail("changed", "a series isn't as expected");
    const schedule = isObj(s.release_schedule) ? Object.entries(s.release_schedule).filter(([, on]) => on === true).map(([day]) => day) : [];
    return compact({
      key: str(s.series_slug),
      id: num(s.id),
      title: str(s.title),
      alternative: str(s.alternative_names),
      author: str(s.author),
      studio: str(s.studio),
      tags: asList(s.tags).map((t) => isObj(t) ? str(t.name) : str(t)).filter((t) => !!t),
      thumbnail: address(s.thumbnail),
      status: str(s.status),
      year: num(s.release_year),
      description: str(s.description),
      schedule,
      chapters: isObj(s.meta) ? num(s.meta.chapters_count) : void 0,
      link: str(s.nu_link)
    });
  }
  function derivedOf(s, key2 = str(s.key)) {
    const title = text(s.title);
    const alternatives = [...new Set((str(s.alternative)?.split("|") ?? []).map(text))].filter((alt) => !!alt && alt !== title);
    const original = alternatives.map(scriptOf).find(Boolean);
    const category = original === "ja" ? "manga" : "manhwa";
    const state = status(s.status);
    const schedule = asList(s.schedule).filter((d) => WEEKDAYS.includes(d));
    const link = str(s.link);
    return compact({
      ref: key2 && SLUG.test(key2) ? key2 : void 0,
      title,
      altTitles: alternatives.map((alt) => {
        const lang = scriptOf(alt);
        return lang ? { lang, text: alt } : { text: alt };
      }),
      description: plain(str(s.description)),
      cover: str(s.thumbnail),
      people: people(s.author, ["author"]),
      tags: [...asList(s.tags).map((t) => tag("genre", t)), tag("publisher", s.studio)].filter((t) => t !== void 0),
      category,
      original,
      direction: category === "manhwa" ? "vertical" : void 0,
      status: state,
      years: s.year && Number.isInteger(s.year) && s.year > 0 ? { start: s.year } : void 0,
      // The weekdays it updates on, while it does.
      schedule: state === "ongoing" ? schedule : void 0,
      counts: s.chapters ? { chapters: s.chapters } : void 0,
      links: link?.startsWith("https://") ? [{ site: "Novel Updates", url: link }] : void 0
    });
  }
  var keptOf = (s) => ({ kind: "title", titleKey: s.key, series: s });
  function itemOf(s) {
    const item = derivedOf(s);
    return item.ref && item.title ? { ...item, extra: keptOf(s) } : fail("changed", "a series has no slug or no title");
  }
  function statsOf(s) {
    const { rating, ratings_count: votes, total_views: views, meta } = isObj(s) ? s : {};
    return compact({ score: num(rating) || void 0, votes: num(votes) || void 0, views: num(views) || void 0, favourites: isObj(meta) ? num(meta.who_bookmarked_count) || void 0 : void 0 });
  }
  function cardOf(s) {
    if (!isObj(s)) return fail("changed", "a series isn't as expected");
    const { extra: _, ...item } = itemOf(seriesOf(s));
    const released = [...asList(s.free_chapters), ...asList(s.paid_chapters)].map((c) => (isObj(c) ? seconds(str(c.created_at)) : void 0) ?? 0);
    return compact({ ...item, updated: Math.max(0, ...released) || void 0, stats: statsOf(s) });
  }
  function chapterOf(slug, c, now) {
    if (!isObj(c)) return fail("changed", "a chapter isn't as expected");
    const own = str(c.chapter_slug);
    if (!own || !SLUG.test(own)) return fail("changed", "a chapter has no slug");
    const posted = seconds(str(c.created_at));
    if (posted !== void 0 && posted > now) return void 0;
    const name = text(c.chapter_name);
    const { number } = chapterNumber(name);
    const rest = number === void 0 ? name : text(name?.replace(/^(?:chapter|ch\.?|episode|ep\.?)\s*[\d.]+\s*(?:[-–—:]\s*)?/i, "").replace(/^\[(.*)\]$/, "$1"));
    const title = [rest, text(c.chapter_title)].filter(Boolean).join(" - ");
    const price = num(c.price) ?? 0;
    const freeAt = seconds(str(c.free_at));
    return compact({
      ref: `${slug}~${own}`,
      number,
      title,
      posted,
      lock: price > 0 ? freeAt !== void 0 && freeAt > now ? { kind: "early", freeAt } : { kind: "paid" } : void 0,
      thumbnail: address(c.chapter_thumbnail)
    });
  }
  function partsOf(ref) {
    const [series, chapter] = ref.split("~");
    return chapter ? { series, chapter } : { series };
  }
  function shortIdOf(ref) {
    const { series, chapter } = partsOf(ref);
    if (!chapter) return series.length <= 24 ? series : series.slice(0, 8);
    return `${series.slice(0, 8)}-${chapter}`.slice(0, 24);
  }
  var source_default = defineSource((h) => {
    const json = async (url) => (await h.fetch(url, { as: "json" })).json;
    const browse = async (query, how, kind, next) => {
      const official = kind === "official";
      const page = typeof next === "number" ? next : 1;
      const tags = /* @__PURE__ */ new Set();
      for (const value of tagsIn(how).in) {
        const id = GENRES[value];
        if (id !== void 0) tags.add(id);
      }
      const typed = text(query) ?? "", names = (how?.people ?? []).map((p) => p.name);
      for (const t of how?.tags ?? []) {
        if (t.kind === "publisher") {
          names.push(t.name);
          continue;
        }
        const id = GENRES[optionId(t.name)];
        if (id === void 0) return { items: [], next: null };
        tags.add(id);
      }
      const chosen = how?.filters?.status;
      const [orderBy, order] = ORDERS[how?.sort && ORDERS[how.sort] ? how.sort : official ? "latest" : kind ?? "popular"];
      const q = new URLSearchParams({
        // Its one box finds a series by its titles, its author and its studio: a name is asked for, and what is typed beside it held against the titles.
        query_string: names[0] ?? typed,
        status: typeof chosen === "string" && STATUSES[chosen] ? STATUSES[chosen] : "All",
        order,
        orderBy,
        series_type: "Comic",
        page: String(page),
        perPage: String(LIST_SIZE),
        tags_ids: `[${[...tags].join(",")}]`,
        adult: "true"
      });
      if (official) q.set("partner", "true");
      const body = await json(`${API}/query?${q}`);
      if (!isObj(body) || !Array.isArray(body.data)) return fail("changed", "a list has no data");
      const meta = isObj(body.meta) ? body.meta : {};
      const last = num(meta.last_page), current = num(meta.current_page) ?? page;
      const cards = body.data.map(cardOf);
      const holds = (card) => [card.title, ...(card.altTitles ?? []).map((alt) => alt.text)].some((name) => String(name).toLowerCase().includes(typed.toLowerCase()));
      return { items: names.length && typed ? cards.filter(holds) : cards, next: last !== void 0 && current < last && body.data.length ? current + 1 : null };
    };
    const trending = async (type) => {
      const body = await json(`${API}/trending?type=${type}`), all = Array.isArray(body) ? body : isObj(body) ? body.data : null;
      if (!Array.isArray(all)) return fail("changed", "the trending list isn't a list");
      return { items: all.filter((s) => isObj(s) && s.series_type !== "Novel").map(cardOf), next: null };
    };
    const series = async (slug) => {
      if (!SLUG.test(slug)) return fail("not-found", "not a series' slug");
      const said = await json(`${API}/series/${slug}`);
      return { kept: seriesOf(said), stats: statsOf(said) };
    };
    const slugOf = (ref, kept) => {
      const key2 = isObj(kept) ? str(kept.titleKey) ?? (isObj(kept.series) ? str(kept.series.key) : void 0) : void 0;
      return key2 && SLUG.test(key2) ? key2 : partsOf(ref).series;
    };
    return {
      list: async (kind, next, how) => TRENDING[kind] ? trending(TRENDING[kind]) : LISTS.has(kind) ? browse("", how, kind, next) : fail("changed", `there is no list "${kind}"`),
      search: async (query, next, how) => browse(query, how, void 0, next),
      // A list names no series' tags or people: each card's own series is asked.
      detailsOf: (cards) => filled(cards, async ({ ref }) => {
        const { people: people2, tags } = derivedOf((await series(ref)).kept);
        return compact({ people: people2, tags });
      }),
      item: async (ref, kept) => {
        const { kept: said, stats } = await series(slugOf(ref, kept));
        return compact({ ...itemOf(said), stats });
      },
      chapters: async (ref, _next, kept) => {
        const slug = slugOf(ref, kept);
        if (!SLUG.test(slug)) return fail("not-found", "not a series' slug");
        const listed = await json(`${API}/chapter/all/${slug}`);
        if (!Array.isArray(listed)) return fail("changed", "a chapter list isn't a list");
        const now = Math.floor(Date.now() / 1e3);
        return { items: listed.map((c) => chapterOf(slug, c, now)).filter((c) => c !== void 0).reverse(), next: null };
      },
      pages: async (ref) => {
        const { series: slug, chapter } = partsOf(ref);
        if (!chapter || !SLUG.test(slug) || !SLUG.test(chapter)) return fail("not-found", "not a chapter's ref");
        const body = await json(`${API}/chapter/${slug}/${chapter}`);
        if (!isObj(body) || !isObj(body.chapter)) return fail("changed", "a chapter isn't as expected");
        const data = isObj(body.chapter.chapter_data) ? body.chapter.chapter_data : void 0;
        if (body.paywall === true && !data) return fail("unavailable", "the chapter is sold for coins");
        const images = asList(data?.images).length ? asList(data?.images) : asList(data?.files).length ? asList(data?.files).map((f) => isObj(f) ? f.url : void 0) : asList(body.data);
        const pages = images.map((image) => {
          const picture = address(image);
          return picture ? { picture } : fail("changed", "a page has no address");
        });
        if (!pages.length) return fail("not-found", "the chapter has no pictures");
        return pages;
      },
      // What a kept series holds (today's galleries' and this source's alike); nothing, where it keeps no series.
      derive: (kept) => {
        if (!isObj(kept) || !isObj(kept.series)) return null;
        const s = kept.series;
        const key2 = str(s.key) ?? str(kept.titleKey);
        const derived = derivedOf(s, key2);
        return Object.keys(derived).length ? { ...derived, ...key2 && SLUG.test(key2) ? { extra: keptOf({ ...s, key: key2 }) } : {} } : null;
      },
      shortId: shortIdOf
    };
  });
  return __toCommonJS(entry_exports);
})();
