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

  // packages/toongod.org/entry.ts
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
        const whole = m[1].replace(/[ ,.']/g, "");
        n = Number(m[2] ? `${whole}.${m[2]}` : whole) * (m[3] ? SCALES[m[3]] : 1);
      }
    }
    if (n === void 0 || !Number.isFinite(n) || n < 0) return void 0;
    return Math.round(n) || void 0;
  }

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

  // packages/toongod.org/capture.ts
  var capture_default = defineCapture((at2) => ({
    pictures: "img.wp-manga-chapter-img",
    page: (img) => {
      const n = /^image-(\d+)$/.exec(img.id)?.[1], file = (img.dataset.src ?? img.src).trim();
      return n === void 0 || !/^https:/.test(file) ? null : { n: Number(n) + 1, file };
    },
    listed: () => {
      if (at2.reads(location.href)) return null;
      const cards = /* @__PURE__ */ new Map();
      for (const link of document.querySelectorAll('a[href*="/webtoon/"]')) {
        const read = at2.reads(link.href);
        if (!read || read.chapter) continue;
        const had = cards.get(read.ref), img = link.querySelector("img");
        cards.set(read.ref, { ref: read.ref, title: had?.title || (link.textContent ?? "").trim().replace(/\s*18\+$/, "") || link.title, cover: had?.cover || img?.dataset.src?.trim() || img?.src || "" });
      }
      return cards.size ? [...cards.values()].filter((card) => card.title) : null;
    }
  }));

  // packages/toongod.org/source.ts
  var HOME = "https://www.toongod.org";
  var SLUG = /^[a-z0-9][a-z0-9-]*$/;
  var ORDERS = { latest: "latest", popular: "views", trending: "trending", new: "new-manga", oldest: "new-manga", rated: "rating", title: "alphabet" };
  var STATUSES = { ongoing: "on-going", completed: "end", hiatus: "on-hold", cancelled: "canceled", upcoming: "upcoming" };
  var GENRES = /* @__PURE__ */ new Set([
    "action",
    "adventure",
    "bl",
    "borderline-h",
    "comedy",
    "crime",
    "drama",
    "ecchi",
    "explicit-sex",
    "fantasy",
    "full-color",
    "ghosts",
    "gl",
    "harem",
    "historical",
    "horror",
    "incest",
    "isekai",
    "josei",
    "magical",
    "martial-arts",
    "mature",
    "mystery",
    "psychological",
    "romance",
    "school-life",
    "sci-fi",
    "shoujo",
    "shounen",
    "slice-of-life",
    "smut",
    "sport",
    "supernatural",
    "thriller",
    "uncensored",
    "vampire",
    "yuri"
  ]);
  var slugged = (genre) => genre.trim().toLowerCase().replace(/\s+/g, "-");
  var CATEGORIES2 = { manhwa: "manhwa", manhua: "manhua", manga: "manga" };
  var isObj = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
  var str = (v) => typeof v === "string" && v.trim() ? v.trim() : void 0;
  var names = (v) => (Array.isArray(v) ? v : []).map((n) => text(n)).filter((n) => !!n);
  function alternatives(line, title) {
    const plainly = (s) => s.replace(/[’‘`]/g, "'").toLowerCase();
    if (!line || title && plainly(line) === plainly(title)) return [];
    const parts = line.split(title?.includes(",") ? /\s+\/\s+|[;|]/ : /\s+\/\s+|[;|]|,\s/).map(text);
    return [...new Set(parts.filter((p) => !!p && (!title || plainly(p) !== plainly(title))))];
  }
  function derivedOf(s, key2 = str(s.key)) {
    const title = text(s.title);
    const category = CATEGORIES2[(text(s.type) ?? "").toLowerCase()];
    return compact({
      ref: key2 && SLUG.test(key2) ? key2 : void 0,
      title,
      altTitles: alternatives(text(s.alternative), title).map((alt) => ({ text: alt })),
      description: str(s.description),
      cover: str(s.cover),
      people: mergePeople(people(names(s.authors), ["author"]), people(names(s.artists), ["art"])),
      tags: names(s.genres).map((g) => tag("genre", g)).filter((t) => t !== void 0),
      category,
      rating: s.adult === true ? "pornographic" : void 0,
      direction: category === "manhwa" || category === "manhua" ? "vertical" : void 0,
      status: status(s.status),
      years: s.year ? { start: s.year } : void 0,
      updated: typeof s.updated === "number" ? s.updated : void 0,
      counts: s.chapters ? { chapters: s.chapters } : void 0,
      related: (Array.isArray(s.similar) ? s.similar : []).filter((one) => isObj(one) && SLUG.test(String(one.key))).map((one) => compact({ ref: String(one.key), relation: "similar", title: text(one.title) }))
    });
  }
  var keptOf = (s) => ({ kind: "title", titleKey: s.key, series: s });
  function facts(root) {
    const rows = /* @__PURE__ */ new Map();
    for (const row of all(root, ".post-content_item")) {
      const heading = text(first(row, ".summary-heading")?.textContent)?.toLowerCase().replace(/(?:\(s\)|(?<!u)s)$/, ""), said = first(row, ".summary-content");
      if (heading && said && !rows.has(heading)) rows.set(heading, said);
    }
    return rows;
  }
  var linked = (cell) => names(all(cell, "a").map((a) => a.textContent));
  var pictureOf = (img) => absolute((attr(img, "data-src") ?? attr(img, "src"))?.trim().replace(/-\d+x\d+(?=\.\w+$)/, ""), HOME);
  function seriesOf(root, key2, title) {
    const rows = facts(root), own = (heading) => text(rows.get(heading)?.textContent);
    return compact({
      key: key2,
      title,
      alternative: own("alternative"),
      authors: linked(rows.get("author")),
      artists: linked(rows.get("artist")),
      genres: linked(rows.get("genre")),
      type: own("type"),
      status: own("status"),
      adult: first(root, ".manga-title-badges.adult") ? true : void 0,
      year: Number(/\b(?:19|20)\d\d\b/.exec(own("release") ?? "")?.[0]) || void 0
    });
  }
  function description(doc, key2) {
    const said = [];
    for (const el of first(doc, ".description-summary .summary__content")?.children ?? []) {
      if (/^H\d$/.test(el.tagName) && !said.length) continue;
      if (el.tagName !== "P" || first(el, `a[href*="/webtoon/${key2}/"]`)) break;
      said.push(el);
    }
    return said.map((p) => plain(p)).filter(Boolean).join("\n\n") || void 0;
  }
  function similarOf(doc, key2) {
    return all(doc, ".related-manga .widget-title a").flatMap((a) => {
      const at2 = slugsOf(attr(a, "href"))?.series;
      return at2 && at2 !== key2 ? [compact({ key: at2, title: text(a.textContent) })] : [];
    });
  }
  function statsOf(doc) {
    return compact({
      score: Number(text(first(doc, "#averagerate")?.textContent)) || void 0,
      votes: count(text(first(doc, "#countrate")?.textContent)),
      views: count(/([\d.,]+[KMB]?) views/i.exec(text(first(doc, ".post-content")?.textContent) ?? "")?.[1]),
      favourites: count(/([\d.,]+[KMB]?) users? bookmarked/i.exec(text(first(doc, ".add-bookmark")?.textContent) ?? "")?.[1])
    });
  }
  var dated = (el) => seconds(attr(first(el, "[title]"), "title") ?? text(el?.textContent), { now: Math.floor(Date.now() / 36e5) * 3600 });
  function cardOf(el) {
    const link = first(el, ".post-title a"), ref = slugsOf(attr(link, "href"))?.series, title = text(link?.textContent);
    if (!ref || !title) return void 0;
    const chapters = Math.floor(chapterNumber(text(first(el, ".latest-chap .chapter a")?.textContent)).number ?? 0) || void 0;
    return compact({ ...derivedOf({ ...seriesOf(el, ref, title), cover: pictureOf(first(el, "img")), chapters, updated: dated(first(el, ".post-on")) }), stats: compact({ score: Number(text(first(el, ".total_votes")?.textContent)) || void 0 }) });
  }
  function chapterOf(row, at2, key2) {
    const link = first(row, "a"), slugs = slugsOf(attr(link, "href"));
    if (slugs?.series !== at2 || !slugs.chapter) return void 0;
    const name = text(link?.textContent), { number } = chapterNumber(name);
    return compact({
      ref: `${key2}~${slugs.chapter}`,
      number,
      // What its name says beyond its number ("Chapter 80 - END": "END").
      title: number === void 0 ? name : text(name?.replace(/^(?:chapter|ch\.?|episode|ep\.?)\s*[\d.]+\s*(?:[-–—:]\s*)?/i, "")),
      posted: dated(first(row, ".chapter-release-date"))
    });
  }
  function slugsOf(address) {
    const m = /^https:\/\/www\.toongod\.org\/webtoons?\/([a-z0-9][a-z0-9-]*)(?:\/([a-z0-9][a-z0-9-]*))?\/?(?:[?#]|$)/.exec(address ?? "");
    return m ? compact({ series: m[1], chapter: m[2] }) : void 0;
  }
  var seriesIn = (ref) => ref.split("~")[0];
  var source_default = defineSource((h) => {
    const page = async (url) => {
      const got = await h.fetch(url);
      return { at: slugsOf(got.url), doc: parse(got.text ?? "") };
    };
    const nowAt = (key2) => `at:${key2}`;
    const slugNow = async (key2) => {
      const at2 = await h.cache.get(nowAt(key2));
      return typeof at2 === "string" ? at2 : key2;
    };
    const movedTo = async (key2, at2) => {
      if (at2 && at2 !== key2) await h.cache.set(nowAt(key2), at2, 86400);
    };
    const browse = async (query, how, order, next) => {
      if (how?.sort === "oldest") return fromEnd(next, (n) => browsed(query, how, order, n));
      const { items, next: more } = await browsed(query, how, order, typeof next === "number" ? next : 1);
      return { items, next: more };
    };
    const browsed = async (query, how, order, n) => {
      const { filters = {}, tags = [], people: asked = [] } = how ?? {}, chosen = tagsIn(how);
      const genres = /* @__PURE__ */ new Set([...chosen.in, ...tags.map((t) => slugged(t.name))]);
      if ([...genres].some((g) => !GENRES.has(g))) return { items: [], next: null };
      const q = new URLSearchParams({ s: text(query) ?? "", post_type: "wp-manga" });
      for (const g of genres) q.append("genre[]", g);
      const any = chosen.match === "any", year = filters.year;
      if (genres.size > 1 && !any) q.set("op", "1");
      for (const { name, role } of asked) q.set(role === "art" ? "artist" : "author", name);
      if (year) q.set("release", String(year));
      if (filters.rating === "none") q.set("adult", "0");
      else if (filters.rating === "only") q.set("adult", "1");
      for (const s of listIn(how, "status")) if (STATUSES[s]) q.append("status[]", STATUSES[s]);
      const by = ORDERS[how?.sort ?? order ?? ""];
      if (by) q.set("m_orderby", by);
      const { doc } = await page(`${HOME}/${n > 1 ? `page/${n}/` : ""}?${q}`);
      const cards = all(doc, ".c-tabs-item__content");
      if (!cards.length && !first(doc, ".search-wrap, .not-found-content, .no-results")) return fail("changed", "a list isn't as expected");
      const has = (item, slug) => !!item.tags?.some((t) => slugged(t.name) === slug);
      const holds = [
        ...genres.size ? [(item) => any ? [...genres].some((g) => has(item, g)) : [...genres].every((g) => has(item, g))] : [],
        ...asked.map(({ name }) => (item) => !!item.people?.some((p) => p.name.toLowerCase().includes(name.trim().toLowerCase()))),
        ...year ? [(item) => item.years?.start === year] : []
      ];
      const items = cards.map(cardOf).filter((c) => c !== void 0 && (holds.length < 2 || holds.every((fits) => fits(c))));
      const last = Math.max(n, ...all(doc, ".wp-pagenavi a").map((a) => Number(/\/page\/(\d+)\//.exec(attr(a, "href") ?? "")?.[1] ?? 0)));
      return { items, next: cards.length && first(doc, "a.nextpostslink") ? n + 1 : null, pages: last };
    };
    const opened = keptPage(h, "t", async (asked) => {
      const { at: at2, doc } = await page(`${HOME}/webtoon/${await slugNow(asked)}/`), title = text(first(doc, ".post-title h1")?.textContent), slug = at2?.series;
      await movedTo(asked, slug);
      if (!title || !slug) return fail("changed", "a series has no title");
      const chapters = all(doc, "li.wp-manga-chapter").map((row) => chapterOf(row, slug, slug)).filter((c) => c !== void 0).reverse();
      const series = compact({
        ...seriesOf(first(doc, ".profile-manga") ?? doc, slug, title),
        cover: absolute(attr(first(doc, 'meta[property="og:image"]'), "content"), HOME),
        description: description(doc, slug),
        chapters: chapters.length || void 0,
        updated: chapters.at(-1)?.posted,
        similar: similarOf(doc, slug)
      });
      return { series, chapters, stats: statsOf(doc) };
    });
    return {
      list: async (kind, next, how) => kind in ORDERS ? browse("", how, kind, next) : fail("changed", `there is no list "${kind}"`),
      search: async (query, next, how) => browse(query, how, void 0, next),
      item: async (ref, kept) => {
        const asked = seriesIn(ref), saved = isObj(kept) ? str(kept.titleKey) : void 0;
        if (!SLUG.test(asked)) return fail("not-found", "not a series' slug");
        const { series: said, chapters, stats } = await opened(asked);
        const slug = said.key, key2 = saved && SLUG.test(saved) ? saved : slug, series = { ...said, key: key2 };
        return compact({ ...derivedOf(series), stats, chapters: chapters.map((c) => ({ ...c, ref: `${key2}${c.ref.slice(slug.length)}` })), extra: keptOf(series) });
      },
      // Its type (manhwa, manhua, manga), and how many chapters it really has, are on a series' own page alone.
      detailsOf: (cards) => filled(cards, async ({ ref }) => {
        const { category, direction, counts } = derivedOf((await opened(ref)).series);
        return compact({ category, direction, counts });
      }),
      pages: async (ref) => {
        const [series, chapter] = ref.split("~");
        if (!SLUG.test(series ?? "") || !SLUG.test(chapter ?? "")) return fail("not-found", "not a chapter's ref");
        const slug = await slugNow(series);
        let { at: at2, doc } = await page(`${HOME}/webtoon/${slug}/${chapter}/`);
        if (at2 && at2.series !== slug) {
          await movedTo(series, at2.series);
          ({ at: at2, doc } = await page(`${HOME}/webtoon/${at2.series}/${chapter}/`));
        }
        if (!at2?.chapter) return fail("not-found", "the site has no such chapter");
        const pages = all(doc, "img.wp-manga-chapter-img").map((img) => {
          const picture = absolute((attr(img, "data-src") ?? attr(img, "src"))?.trim(), HOME);
          return picture ? { picture } : fail("changed", "a page has no address");
        });
        return pages.length ? pages : fail("changed", "the chapter has no pictures");
      },
      derive: (kept) => {
        if (!isObj(kept) || !isObj(kept.series)) return null;
        const s = kept.series, key2 = str(s.key) ?? str(kept.titleKey), derived = derivedOf(s, key2);
        return Object.keys(derived).length ? { ...derived, ...key2 && SLUG.test(key2) ? { extra: keptOf({ ...s, key: key2 }) } : {} } : null;
      },
      // A slug that fits in 24 characters as it is, a longer one by its first 8. A chapter's is its series' first 8 and its own.
      shortId: (ref) => {
        const [series = "", chapter] = ref.split("~");
        return chapter ? `${series.slice(0, 8)}-${chapter}`.slice(0, 24) : series.length <= 24 ? series : series.slice(0, 8);
      }
    };
  });
  return __toCommonJS(entry_exports);
})();
