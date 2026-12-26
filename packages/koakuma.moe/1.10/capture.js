var __capture = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all2) => {
    for (var name in all2)
      __defProp(target, name, { get: all2[name], enumerable: true });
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

  // packages/koakuma.moe/entry.ts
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
  function first(root, selector) {
    return root?.querySelector(selector) ?? null;
  }
  function all(root, selector) {
    return root ? [...root.querySelectorAll(selector)] : [];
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
  function attr(node, name) {
    return node?.getAttribute(name)?.trim() || void 0;
  }
  function absolute(href, base) {
    const h = href?.trim();
    if (!h) return void 0;
    const url = URL.parse(h, base);
    if (!url || url.protocol !== "https:" && url.protocol !== "http:") return void 0;
    url.protocol = "https:";
    return url.href;
  }

  // lib/kept.ts
  var SECONDS = 600;
  var MOST = 6e4;
  function keptPage(h, name, ask) {
    return async (ref) => {
      const key2 = `${name}:${ref}`;
      const had = await h.cache.get(key2);
      if (had !== void 0 && had !== null) return had;
      const got = await ask(ref);
      if (JSON.stringify(got).length <= MOST) await h.cache.set(key2, got, SECONDS);
      return got;
    };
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
    const first2 = m[1].toLowerCase();
    if (first2.length === 3 && !LONG_CODES.has(first2)) return void 0;
    const base = Object.hasOwn(CODES2, first2) ? CODES2[first2] : first2;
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
  var SCALES = {
    k: 1e3,
    m: 1e6,
    b: 1e9,
    "\u5343": 1e3,
    "\u4E07": 1e4,
    "\u842C": 1e4,
    "\u5104": 1e8,
    "\u4EBF": 1e8
  };
  var COUNT = /^(\d+(?:[ ,.'](?:\d{3}))*)(?:[.,](\d+))?(?:\s*([kmb千万萬億亿])(?!\p{L}))?/u;
  function count(value) {
    let n;
    if (typeof value === "number") n = value;
    else if (typeof value === "string") {
      const m = COUNT.exec(value.normalize("NFKC").trim().toLowerCase());
      if (m) {
        const whole2 = m[1].replace(/[ ,.']/g, "");
        n = Number(m[2] ? `${whole2}.${m[2]}` : whole2) * (m[3] ? SCALES[m[3]] : 1);
      }
    }
    if (n === void 0 || !Number.isFinite(n) || n < 0) return void 0;
    return Math.round(n) || void 0;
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
  var NAMESPACES = {
    tag: "tag",
    female: "tag:female",
    f: "tag:female",
    male: "tag:male",
    m: "tag:male",
    mixed: "tag:mixed",
    x: "tag:mixed",
    other: "other",
    o: "other",
    misc: "other",
    parody: "parody",
    series: "parody",
    p: "parody",
    character: "character",
    c: "character",
    group: "group",
    circle: "group",
    g: "group",
    cosplayer: "cosplayer",
    cos: "cosplayer",
    genre: "genre",
    theme: "theme",
    demographic: "demographic",
    format: "format",
    magazine: "magazine",
    publisher: "publisher",
    event: "event",
    location: "location"
  };
  var NOT_TAGS = /* @__PURE__ */ new Set(["artist", "a", "language", "l", "category", "type", "reclass", "uploader"]);
  function tag(kind, name) {
    const n = text(name)?.toLowerCase();
    return n ? { kind, name: n } : void 0;
  }
  function namespaced(value, namespaces) {
    const s = text(value);
    if (!s) return void 0;
    const colon = s.indexOf(":");
    if (colon > 0) {
      const space = s.slice(0, colon).trim().toLowerCase();
      const kind = namespaces && Object.hasOwn(namespaces, space) ? namespaces[space] : Object.hasOwn(NAMESPACES, space) ? NAMESPACES[space] : void 0;
      if (kind) return tag(kind, s.slice(colon + 1));
      if (NOT_TAGS.has(space)) return void 0;
    }
    return tag("tag", s);
  }

  // lib/words.ts
  var letters = (s) => s.normalize("NFKD").replace(/\P{L}/gu, "").toLowerCase();
  function category(word, known) {
    if (typeof word !== "string") return void 0;
    const w = letters(word);
    return w ? known.find((k) => letters(k) === w) : void 0;
  }

  // packages/koakuma.moe/capture.ts
  var capture_default = defineCapture((at2) => ({
    pictures: "main img",
    page: (img) => {
      const n = /^Page (\d+)$/.exec(img.alt)?.[1];
      return n && /^https:/.test(img.src) ? { n: Number(n), file: img.src } : null;
    },
    listed: () => {
      if (at2.reads(location.href)) return null;
      const cards = [...document.querySelectorAll("article[data-gallery-card]")];
      if (!cards.length) return null;
      return cards.flatMap((card) => {
        const link = card.querySelector("figure a[title]"), read = link && at2.reads(link.href);
        return read ? [{ ref: read.ref, title: link.title, cover: card.querySelector("figure img")?.src ?? "" }] : [];
      });
    }
  }));

  // packages/koakuma.moe/source.ts
  var HOME = "https://koakuma.moe";
  var API = `${HOME}/api/v1/galleries`;
  var PART = 24;
  var LAST = 1e4;
  var BITS = { manga: 1, doujinshi: 2, artistcg: 4, nonh: 8, cosplay: 16 };
  var KINDS = ["doujinshi", "manga", "artist cg", "cosplay"];
  var WINDOWS = { popular: "week", "popular-day": "day", "popular-month": "month", "popular-halfyear": "halfyear", "popular-year": "year" };
  var ORDERS = {
    relevance: "best",
    latest: "newest",
    oldest: "oldest",
    views: "views",
    favourites: "favorites",
    rated: "rating",
    pages: "pages",
    title: "title",
    "title-desc": "title-desc"
  };
  var COLLECTIONS = { koharu: 1, sukebe: 2, koakuma: 4 };
  var ONLY = { expunged: "expunged", removed: "source_removed", torrent: "torrent" };
  var SEARCHED = {
    tag: "tag",
    "tag:female": "female",
    "tag:male": "male",
    "tag:mixed": "mixed",
    parody: "parody",
    character: "character",
    group: "group",
    cosplayer: "cosplayer",
    magazine: "magazine",
    location: "location",
    other: "other"
  };
  var NO_TAGS = /* @__PURE__ */ new Set(["uploader", "reclass", "temp"]);
  var WORDLESS = /* @__PURE__ */ new Set(["speechless", "textless narrative"]);
  var isObj = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
  var str = (v) => typeof v === "string" && v ? v : void 0;
  var whole = (v) => {
    const n = Number(v);
    return Number.isInteger(n) && n > 0 ? n : void 0;
  };
  var idIn = (address) => /^\/g\/(\d+)(?:\/|$)/.exec(URL.parse(address ?? "", HOME)?.pathname ?? "")?.[1];
  var spoken = (name) => name && WORDLESS.has(name) ? "zxx" : languageCode(name);
  var ratingOf = (kind) => !kind ? void 0 : /^non-h$/i.test(kind) ? "suggestive" : "pornographic";
  function derivedOf(k) {
    const tags = [], artists = [];
    for (const one of Array.isArray(k.tags) ? k.tags : []) {
      const said = str(one), name = said?.slice(said.indexOf(":") + 1);
      if (!said || !name) continue;
      if (said.startsWith("artist:")) artists.push(name);
      else if (!said.startsWith("language:") && !NO_TAGS.has(said.slice(0, said.indexOf(":")))) {
        const t = namespaced(said);
        if (t) tags.push(t);
      }
    }
    const pages = whole(k.pages), title = str(k.title), other = str(k.alt), shapes = Array.isArray(k.shapes) ? k.shapes : [];
    const near = (list) => (Array.isArray(list) ? list : []).filter(isObj);
    return compact({
      ref: str(k.id),
      title,
      altTitles: other && other !== title ? [compact({ lang: str(k.altLang), text: other })] : void 0,
      cover: str(k.cover),
      description: str(k.description),
      people: people(artists, ["art"]),
      tags,
      category: category(str(k.category), KINDS),
      rating: ratingOf(str(k.category)),
      language: spoken(str(k.language)),
      posted: seconds(str(k.posted)),
      counts: pages ? { pages } : void 0,
      thumbs: pages ? true : void 0,
      uploader: str(k.uploader),
      links: near(k.links),
      pageHints: shapes.map(([width, height]) => ({ width, height })),
      related: [...near(k.versions).map((v) => ({ ...v, relation: "translation" })), ...near(k.beside)].flatMap((v) => {
        const ref = str(v.id);
        return ref ? [compact({ ref, relation: v.relation, title: str(v.title), language: languageCode(str(v.language)) })] : [];
      })
    });
  }
  function cardOf(entry) {
    const a = isObj(entry) && isObj(entry.attributes) ? entry.attributes : null;
    const ref = isObj(entry) ? str(entry.id) : void 0, title = text(a?.title);
    if (!a || !ref || !title) return [];
    const pages = whole(a.pages);
    return [compact({
      ref,
      title,
      cover: absolute(isObj(a.cover) ? str(a.cover.url) : void 0, HOME),
      category: category(isObj(a.category) ? str(a.category.name) : void 0, KINDS),
      rating: ratingOf(isObj(a.category) ? str(a.category.name) : void 0),
      language: spoken(isObj(a.language) ? str(a.language.name) : void 0),
      posted: seconds(str(a.published_at)),
      counts: pages ? { pages } : void 0
    })];
  }
  function detailedOf(json) {
    const names = /* @__PURE__ */ new Map();
    for (const one of Array.isArray(json.included) ? json.included : []) {
      const a = isObj(one) && one.type === "tags" && isObj(one.attributes) ? one.attributes : null, space = str(a?.namespace), name = str(a?.name);
      if (a && space && name) names.set(String(one.id), `${space}:${name}`);
    }
    const found = /* @__PURE__ */ new Map();
    for (const one of Array.isArray(json.data) ? json.data : []) {
      if (!isObj(one) || !str(one.id) || !isObj(one.attributes)) continue;
      const a = one.attributes, its = isObj(one.relationships) && isObj(one.relationships.tags) ? one.relationships.tags.data : null;
      const rated = isObj(a.rating) ? a.rating : {};
      found.set(str(one.id), { stats: compact({ score: Number(rated.average) || void 0, votes: whole(rated.count) }), kept: compact({
        title: text(a.title),
        alt: text(a.subtitle),
        category: isObj(a.category) ? str(a.category.name) : void 0,
        language: isObj(a.language) ? str(a.language.name) : void 0,
        tags: (Array.isArray(its) ? its : []).flatMap((t) => isObj(t) ? names.get(String(t.id)) ?? [] : [])
      }) });
    }
    return found;
  }
  function foundOf(card) {
    const link = first(card, 'h2 a[href^="/g/"]'), ref = idIn(attr(link, "href")), title = text(link?.textContent);
    if (!ref || !title) return [];
    const pages = whole(all(card, "span").map((el) => /^([\d,]+) pages?$/.exec(text(el.textContent) ?? "")?.[1]).find(Boolean)?.replace(/,/g, ""));
    return [compact({
      ref,
      title,
      cover: absolute(attr(first(card, "figure img"), "src"), HOME),
      category: category(text(first(card, 'a[href^="/categories/"]')?.textContent), KINDS),
      rating: ratingOf(text(first(card, 'a[href^="/categories/"]')?.textContent)),
      posted: seconds(attr(first(card, "time[datetime]"), "datetime")),
      counts: pages ? { pages } : void 0
    })];
  }
  function galleryOf(ref, html) {
    const doc = parse(html), head = first(doc, "#gallery-head");
    const title = text(first(doc, "#gallery-title")?.textContent);
    if (!title || !head) return fail("changed", "a gallery's page has no title");
    const tags = all(doc, "#gallery-tags ul[data-namespace] a[title]").flatMap((a) => text(attr(a, "title")) ?? []);
    const shapes = [];
    const thumbs = all(doc, `a[href^="/g/${ref}/read/"] figure img`).flatMap((img) => {
      const page = whole(/\/read\/(\d+)$/.exec(attr(img.closest("a"), "href") ?? "")?.[1]), picture = absolute(attr(img, "src"), HOME);
      if (!page || !picture || !text(first(img.closest("a"), "figcaption")?.textContent)) return [];
      const [w, h] = [whole(attr(img, "width")), whole(attr(img, "height"))];
      if (w && h && shapes.length === page - 1) shapes.push([w, h]);
      return [{ page, picture }];
    });
    const rated = plain(first(doc, "[data-rating-summary]")) ?? "", alt = first(head, "h1 + div[lang]");
    const uploader = all(doc, "#gallery-box dt").find((dt) => text(dt.textContent) === "Uploader")?.nextElementSibling;
    const versions = all(doc, '[aria-labelledby="versions-title"] li').flatMap((row) => {
      const link = first(row, 'a[href^="/g/"]'), id = idIn(attr(link, "href"));
      return id && id !== ref ? [compact({ id, title: text(link?.textContent), language: attr(first(row, "svg[data-flag]"), "aria-label") })] : [];
    });
    return {
      kept: compact({
        id: ref,
        title,
        alt: text(alt?.textContent),
        altLang: attr(alt, "lang"),
        cover: absolute(attr(first(doc, `a[href="/g/${ref}/read/1"] img`), "src"), HOME),
        category: text(first(head, 'a[href^="/categories/"]')?.textContent),
        language: tags.find((t) => t.startsWith("language:") && spoken(t.slice(9)))?.slice(9),
        tags,
        pages: whole(/^([\d,]+) pages?$/.exec(attr(first(head, '[title$=" pages"], [title="1 page"]'), "title") ?? "")?.[1]?.replace(/,/g, "")),
        posted: attr(first(head, "time[datetime]"), "datetime"),
        // Its other versions, each a gallery of its own, its language the flag's name.
        versions,
        uploader: text(first(uploader, "a")?.textContent),
        description: plain(first(doc, "article[data-description] [data-prose]")),
        links: all(doc, "#gallery-tags dt[data-links] + dd a").flatMap((a) => {
          const site = text(a.textContent), url = absolute(attr(a, "href"), HOME);
          return site && url ? [{ site, url }] : [];
        }),
        shapes,
        beside: besideOf(doc, ref, versions.map((v) => v.id))
      }),
      stats: compact({ score: Number(/^[\d.]+/.exec(rated)?.[0]) || void 0, votes: count(/([\d,]+) ratings?/.exec(rated)?.[1]), favourites: count(attr(first(doc, 'dd[data-stat="favorites"]'), "title")) }),
      thumbs
    };
  }
  function besideOf(doc, ref, versions) {
    const met = /* @__PURE__ */ new Set([ref, ...versions]), out = [];
    const add = (link, relation, title = text(link?.textContent)) => {
      const id = idIn(attr(link, "href"));
      if (id && !met.has(id)) {
        met.add(id);
        out.push(compact({ id, relation, title }));
      }
    };
    for (const a of all(doc, '#gallery-head a[href^="/g/"]')) add(a, "older");
    for (const a of all(doc, 'main [data-alert] a[href^="/g/"]')) add(a, "newer");
    const rows = all(doc, 'section[aria-labelledby="related-title"] li:not([aria-hidden])'), here = rows.find((row) => first(row, ":scope > [aria-current]"));
    rows.forEach((row, i) => {
      const link = first(row, ':scope > a[href^="/g/"], :scope > div a[href^="/g/"]'), holds = !here || row.contains(here) || here.contains(row);
      add(link, holds ? "other" : i < rows.indexOf(here) ? "prequel" : "sequel", text((first(link ?? row, "[data-row-number] + span") ?? link)?.textContent));
    });
    for (const card of all(doc, "main article[data-gallery-card]")) add(first(card, 'h2 a[href^="/g/"]'), "similar");
    return out;
  }
  var LEAST_STARS = { two: 2, three: 3, four: 4, five: 5 };
  function wordsOf(query, how) {
    const quoted = (space, name) => `${space}:"${name.replace(/["$]/g, "")}$"`;
    const terms = [text(query) ?? ""];
    for (const t of how?.tags ?? []) {
      const space = SEARCHED[t.kind], name = text(t.name);
      if (space && name) terms.push(quoted(space, name));
    }
    for (const p of how?.people ?? []) {
      const name = text(p.name);
      if (p.role === "art" && name) terms.push(quoted("artist", name));
    }
    for (const one of listIn(how, "exclude")) {
      const [, space, name] = /^\s*-*(?:([a-z]+):)?(.*?)\s*$/.exec(one);
      if (name) terms.push(space ? `-${quoted(space, name)}` : `-"${name.replace(/"/g, "")}"`);
    }
    const { stars } = how?.filters ?? {}, liked = rangeIn(how, "favourites"), posted = daysIn(how, "posted"), pages = rangeIn(how, "pages");
    if (posted.from) terms.push(`uploaded:>=${posted.from}`);
    if (posted.to) terms.push(`uploaded:<=${posted.to}`);
    if (pages.from) terms.push(`pages:>=${pages.from}`);
    if (pages.to) terms.push(`pages:<=${pages.to}`);
    if (LEAST_STARS[String(stars)]) terms.push(`rating:>=${LEAST_STARS[String(stars)]}`);
    if (liked.from) terms.push(`favorites:>=${liked.from}`);
    if (liked.to) terms.push(`favorites:<=${liked.to}`);
    return terms.filter(Boolean).join(" ");
  }
  var refOf = (ref) => /^\d+$/.test(ref) ? ref : fail("not-found", "a gallery's ref is its number");
  var source_default = defineSource((h) => {
    const bitsOf = (ids, bits) => ids.reduce((sum, id) => sum | (bits[id] ?? 0), 0);
    const languagesOf = (how) => [...how?.language ? [how.language] : [], ...listIn(how, "language").map((l) => l === "none" ? "zxx" : l)].join(",");
    const partOf = (next) => typeof next === "number" && Number.isInteger(next) && next > 1 ? next : 1;
    const galleries = async (params, next, how) => {
      const page = partOf(next), url = new URL(API);
      for (const [name, value] of Object.entries(params)) url.searchParams.set(name, value);
      const cat = bitsOf(listIn(how, "category"), BITS), part = bitsOf(listIn(how, "collection"), COLLECTIONS), lang = languagesOf(how);
      if (cat) url.searchParams.set("filter[cat]", String(cat));
      if (part) url.searchParams.set("filter[part]", String(part));
      if (lang) url.searchParams.set("filter[lang]", lang);
      url.searchParams.set("page[number]", String(page));
      url.searchParams.set("page[size]", String(PART));
      const { json } = await h.fetch(url.href, { as: "json", headers: { accept: "application/vnd.api+json" } });
      if (!isObj(json) || !Array.isArray(json.data)) return fail("changed", "the API's list has no galleries");
      const total = isObj(json.meta) && isObj(json.meta.page) ? whole(json.meta.page.total) ?? 0 : 0;
      return { items: json.data.flatMap(cardOf), next: page * PART < total && page < LAST ? page + 1 : null };
    };
    const found = async (query, next, how) => {
      const page = partOf(next), url = new URL(`${HOME}/browse`), words2 = wordsOf(query, how);
      const cat = bitsOf(listIn(how, "category"), BITS), part = bitsOf(listIn(how, "collection"), COLLECTIONS), lang = languagesOf(how);
      url.searchParams.set("q", words2);
      url.searchParams.set("sort", ORDERS[how?.sort === "relevance" && !words2 ? "latest" : how?.sort ?? (words2 ? "relevance" : "latest")] ?? "newest");
      if (cat) url.searchParams.set("cat", String(cat));
      if (part) url.searchParams.set("part", String(part));
      if (lang) url.searchParams.set("lang", lang);
      for (const id of listIn(how, "only")) if (ONLY[id]) url.searchParams.append("only", ONLY[id]);
      for (const id of listIn(how, "hide")) url.searchParams.append("hide", id);
      if (page > 1) url.searchParams.set("page", String(page));
      const doc = parse((await h.fetch(url.href)).text ?? ""), cards = all(doc, "article[data-gallery-card]");
      if (!cards.length && !first(doc, 'form[action="/browse"]')) return fail("changed", "the search page isn't as expected");
      return { items: cards.flatMap(foundOf), next: cards.length && first(doc, 'a[rel~="next"][href*="page="]') ? page + 1 : null };
    };
    const gallery = keptPage(h, "g", async (ref) => galleryOf(ref, (await h.fetch(`${HOME}/g/${refOf(ref)}`)).text ?? ""));
    return {
      list: async (kind, next, how) => galleries(WINDOWS[kind] ? { sort: "-popularity", "filter[window]": WINDOWS[kind] } : { sort: "-published_at" }, next, how),
      search: async (query, next, how) => found(query, next, how),
      // No list says a gallery's tags, nor the search page its language: the API says them of up to 48 galleries at once,
      // asked by their numbers. A list's part has 24, a search's 48.
      detailsOf: async (cards) => {
        const url = new URL(API);
        url.searchParams.set("filter[id]", cards.map(({ ref }) => refOf(ref)).join(","));
        url.searchParams.set("include", "tags");
        const { json } = await h.fetch(url.href, { as: "json", headers: { accept: "application/vnd.api+json" } });
        if (!isObj(json) || !Array.isArray(json.data)) return fail("changed", "the API's answer to several galleries has none");
        const found2 = detailedOf(json);
        return cards.map((card) => {
          const got = found2.get(card.ref);
          if (!got) return card;
          const { people: by, tags, altTitles, language } = derivedOf(got.kept);
          return { ...card, ...compact({ people: by, tags, altTitles, language, stats: got.stats }) };
        });
      },
      item: async (ref) => {
        const { kept, stats } = await gallery(ref);
        return compact({ ...derivedOf(kept), stats, extra: kept });
      },
      // The reader names every page's picture on any of its pages, in the site's lighter copies; the files as uploaded are
      // named by the gallery's download page, all of them at once too.
      pages: async (ref) => {
        if (await h.setting("quality") === "original") {
          const said = first(parse((await h.fetch(`${HOME}/g/${refOf(ref)}/download`)).text ?? ""), "#download-data")?.textContent;
          let data;
          try {
            data = JSON.parse(said ?? "");
          } catch {
            return fail("changed", "the download page names no files");
          }
          const files = (isObj(data) && Array.isArray(data.pages) ? data.pages : []).map((p) => isObj(p) && isObj(p.original) ? absolute(str(p.original.url), HOME) : void 0);
          return files.length && files.every((f) => f !== void 0) ? files.map((picture) => ({ picture })) : fail("changed", "the download page names no original for a page");
        }
        const doc = parse((await h.fetch(`${HOME}/g/${refOf(ref)}/read/1`)).text ?? "");
        const pages = all(doc, "a[data-reader-preview][data-src]").flatMap((a) => {
          const picture = absolute(attr(a, "data-src"), HOME);
          return picture ? [{ picture }] : [];
        });
        return pages.length ? pages : fail("changed", "the reader lists no page");
      },
      // A gallery's page shows its first pages' thumbnails (24), and each further page of it the next ones.
      thumbs: async (ref, next) => {
        const page = partOf(next);
        const { kept, thumbs } = page === 1 ? await gallery(ref) : galleryOf(ref, (await h.fetch(`${HOME}/g/${refOf(ref)}?page=${page}`)).text ?? "");
        return { items: thumbs, next: thumbs.length && thumbs.at(-1).page < (whole(kept.pages) ?? 0) ? page + 1 : null };
      },
      derive: (had) => {
        if (!isObj(had)) return null;
        const derived = derivedOf(had);
        return Object.keys(derived).length ? { ...derived, extra: had } : null;
      },
      reads: (address) => {
        const url = URL.parse(address);
        const ref = url && /^(?:www\.)?koakuma\.moe$/i.test(url.hostname) ? idIn(url.href) : void 0;
        return ref ? { ref } : null;
      }
    };
  });
  return __toCommonJS(entry_exports);
})();
