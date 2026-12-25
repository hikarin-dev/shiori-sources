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

  // packages/hentainexus.com/entry.ts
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

  // lib/tags.ts
  function tag(kind, name) {
    const n = text(name)?.toLowerCase();
    return n ? { kind, name: n } : void 0;
  }

  // packages/hentainexus.com/capture.ts
  var capture_default = defineCapture((at2) => ({
    pictures: "figure.image img",
    page: () => {
      const m = /^\/read\/\d+(?:\/(\d+))?/.exec(location.pathname);
      return m ? Number(m[1] ?? 1) : null;
    },
    listed: () => {
      if (at2.reads(location.href)) return null;
      const cards = [...document.querySelectorAll('a[href*="/view/"]')].filter((link) => link.querySelector(".card-header-title"));
      if (!cards.length) return null;
      return cards.flatMap((link) => {
        const read = at2.reads(link.href);
        return read ? [{ ref: read.ref, title: link.querySelector(".card-header-title")?.textContent ?? "", cover: link.querySelector("img")?.src ?? "" }] : [];
      });
    }
  }));

  // packages/hentainexus.com/source.ts
  var HOME = "https://hentainexus.com";
  var HOST = "hentainexus.com";
  var DOWNLOADS = "downloads.hentainexus.com";
  var isObj = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
  var str = (v) => typeof v === "string" && v ? v : void 0;
  var strings = (v) => Array.isArray(v) ? v.filter((s) => typeof s === "string" && s !== "") : [];
  var num = (v) => typeof v === "number" && Number.isFinite(v) ? v : void 0;
  var TAG_ROWS = {
    Circle: "group",
    Event: "event",
    Magazine: "magazine",
    Publisher: "publisher",
    Parody: "parody",
    Book: "other",
    Tags: "tag"
  };
  var KINDS = [["doujin", "doujinshi"], ["western", "western"], ["cg set", "artist cg"], ["light novel", "novel"]];
  var PREFIXES = {
    tag: "tag",
    group: "circle",
    event: "event",
    magazine: "magazine",
    publisher: "publisher",
    parody: "parody"
  };
  var PRIMES = [2, 3, 5, 7, 11, 13, 17, 19];
  var KEY_LENGTH = 64;
  function readerList(encoded) {
    let bytes;
    try {
      bytes = Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0));
    } catch {
      return fail("changed", "the reader's list isn't base64");
    }
    if (bytes.length <= KEY_LENGTH) return fail("changed", "the reader's list is too short");
    for (let i2 = 0; i2 < HOST.length; i2++) bytes[i2] ^= HOST.charCodeAt(i2);
    const key2 = bytes.subarray(0, KEY_LENGTH);
    let check = 0;
    for (const b of key2) {
      check ^= b;
      for (let bit = 0; bit < 8; bit++) check = check & 1 ? check >>> 1 ^ 12 : check >>> 1;
    }
    const step = PRIMES[check & 7];
    const table = Array.from({ length: 256 }, (_, i2) => i2);
    const swap = (a, b) => {
      const t = table[a];
      table[a] = table[b];
      table[b] = t;
    };
    for (let i2 = 0, j2 = 0; i2 < 256; i2++) {
      j2 = j2 + table[i2] + key2[i2 % KEY_LENGTH] & 255;
      swap(i2, j2);
    }
    const out = new Uint8Array(bytes.length - KEY_LENGTH);
    let i = 0, j = 0, k = 0, z = 0;
    for (let n = 0; n < out.length; n++) {
      i = i + step & 255;
      j = k + table[j + table[i] & 255] & 255;
      k = k + i + table[i] & 255;
      swap(i, j);
      z = table[j + table[i + table[z + k & 255] & 255] & 255];
      out[n] = bytes[n + KEY_LENGTH] ^ z;
    }
    try {
      return JSON.parse(new TextDecoder().decode(out));
    } catch {
      return fail("changed", "the reader's list isn't JSON");
    }
  }
  function partOf(html, page) {
    const doc = parse(html);
    const items = all(doc, ".container .columns .column").flatMap((el) => {
      const ref = /^\/view\/(\d+)$/.exec(attr(first(el, "a"), "href") ?? "")?.[1];
      const title = text(first(el, ".card-header-title")?.textContent);
      if (!ref || !title) return [];
      return [compact({ ref, title, cover: absolute(attr(first(el, ".card-image img"), "src"), HOME) })];
    });
    const pages = Math.max(page, ...all(doc, 'a[href*="/page/"]').map((a) => Number(/\/page\/(\d+)/.exec(attr(a, "href") ?? "")?.[1] ?? 0)));
    return { items, next: first(doc, "a.pagination-next[href]") ? page + 1 : null, pages };
  }
  var linked = (cell) => all(cell, "a").flatMap((a) => {
    const name = text([...a.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join(" "));
    return name ? [name.replace(/\s*\([\d,]+\)$/, "")] : [];
  });
  function galleryOf(ref, html) {
    const doc = parse(html);
    const title = text(first(doc, "h1.title")?.textContent);
    if (!title) return fail("changed", "a gallery's page has no title");
    const rows = {};
    let description, pages, favorites, published;
    for (const tr of all(doc, "table.view-page-details tr")) {
      const label = text(first(tr, "td.viewcolumn")?.textContent);
      const cell = all(tr, "td")[1];
      if (!label || !cell) continue;
      const words2 = text(cell.textContent);
      if (label === "Description") description = plain(cell);
      else if (label === "Pages") pages = Number(words2?.replace(/,/g, "")) || void 0;
      else if (label === "Favorites") favorites = Number(words2?.replace(/,/g, "")) || void 0;
      else if (label === "Published") published = words2;
      else if (label === "Tags") rows.Tags = all(cell, ".tag a").flatMap((a) => text(a.textContent)?.replace(/\s*\([\d,]+\)$/, "") ?? []);
      else {
        const names = linked(cell);
        rows[label] = names.length ? names : words2 ? [words2] : [];
      }
    }
    const thumbs = all(doc, `a[href^="/read/${ref}/"] img`).flatMap((img) => absolute(attr(img, "src"), HOME) ?? []);
    const kept = compact({
      id: ref,
      title,
      thumbnail: absolute(attr(first(doc, "figure.image img"), "src"), HOME),
      description,
      rows,
      pages,
      favorites,
      published,
      thumbs: thumbs.length || void 0
    });
    return { kept, thumbs };
  }
  function derivedOf(k) {
    const rows = isObj(k.rows) ? k.rows : {};
    const row = (label) => strings(rows[label]);
    const tags = Object.entries(TAG_ROWS).flatMap(([label, kind]) => row(label).map((n) => tag(kind, n)).filter((t) => t !== void 0));
    const people = [
      ...row("Artist").map((name) => ({ name, roles: ["art"] })),
      ...row("Author").map((name) => ({ name, roles: ["story"] }))
    ];
    const pages = num(k.pages), favorites = num(k.favorites);
    return compact({
      ref: str(k.id),
      title: str(k.title),
      description: str(k.description),
      cover: str(k.thumbnail),
      // (Its tag for a work with nothing explicit; everything else it has is, as the manifest's default says.)
      rating: row("Tags").includes("non-h") ? "suggestive" : void 0,
      people,
      tags,
      category: KINDS.find(([word]) => row("Tags").includes(word))?.[1],
      posted: seconds(str(k.published)),
      counts: pages ? { pages } : void 0,
      thumbs: num(k.thumbs) ? true : void 0,
      stats: favorites ? { favourites: favorites } : void 0
    });
  }
  function termsOf(how) {
    const quoted = (s) => /\s/.test(s) ? `"${s}"` : s;
    const terms = [];
    for (const t of how?.tags ?? []) {
      const prefix = PREFIXES[t.kind], name = text(t.name)?.replace(/"/g, "");
      if (prefix && name) terms.push(`${prefix}:${quoted(name)}`);
    }
    for (const p of how?.people ?? []) {
      const name = text(p.name)?.replace(/"/g, "");
      const prefix = p.role === "art" ? "artist" : p.role === "story" ? "author" : void 0;
      if (prefix && name) terms.push(`${prefix}:${quoted(name)}`);
    }
    const pages = rangeIn(how, "pages"), liked = rangeIn(how, "favourites");
    if (pages.from) terms.push(`pages:>=${pages.from}`);
    if (pages.to) terms.push(`pages:<=${pages.to}`);
    if (liked.from) terms.push(`favorites:>=${liked.from}`);
    if (liked.to) terms.push(`favorites:<=${liked.to}`);
    for (const { space, name } of leftOut(how)) for (const prefix of space ? [space] : Object.values(PREFIXES)) terms.push(`-${prefix}:${quoted(name)}`);
    if (how?.sort === "favourites") terms.push("sort:popular");
    return terms;
  }
  var pageOf = (next) => typeof next === "number" && Number.isInteger(next) && next > 1 ? next : 1;
  var refOf = (ref) => /^\d+$/.test(ref) ? ref : fail("not-found", "a gallery's ref is its number");
  var source_default = defineSource((h) => {
    const listed = async (query, next, oldest = false) => {
      const read = async (page) => {
        const answer = await h.fetch(`${HOME}${page > 1 ? `/page/${page}` : "/"}${query ? `?${new URLSearchParams({ q: query })}` : ""}`);
        return partOf(answer.text ?? "", page);
      };
      if (oldest) return fromEnd(next, read);
      const { items, next: more } = await read(pageOf(next));
      return { items, next: more };
    };
    const gallery = keptPage(h, "g", async (ref) => galleryOf(ref, (await h.fetch(`${HOME}/view/${refOf(ref)}`)).text ?? ""));
    return {
      list: async (kind, next, how) => {
        if (kind === "popular") {
          const answer = await h.fetch(`${HOME}/explore/hot`);
          return { items: partOf(answer.text ?? "", 1).items, next: null };
        }
        const terms = termsOf({ ...how, sort: kind });
        return listed(terms.join(" "), next);
      },
      search: async (query, next, how) => listed([text(query), ...termsOf(how)].filter(Boolean).join(" "), next, how?.sort === "oldest"),
      // A list gives a gallery's title and cover alone: the rest is on each card's own page.
      detailsOf: (cards) => filled(cards, async ({ ref }) => {
        const { people, tags, counts, posted, rating, category } = derivedOf((await gallery(ref)).kept);
        return compact({ people, tags, counts, posted, rating, category });
      }),
      item: async (ref) => {
        const { kept } = await gallery(ref);
        return { ...derivedOf(kept), extra: kept };
      },
      // The reader's list: each page's original where the account is given it, else the full-size WebP.
      pages: async (ref) => {
        const html = (await h.fetch(`${HOME}/read/${refOf(ref)}`)).text ?? "";
        const encoded = /initReader\(\s*"([A-Za-z0-9+/=]+)"/.exec(html)?.[1];
        if (!encoded) return fail("changed", "the reader has no page list");
        const list = readerList(encoded);
        if (!Array.isArray(list)) return fail("changed", "the reader's list isn't a list");
        const pages = list.filter((e) => isObj(e) && e.type === "image").map((e) => {
          const picture = absolute(str(e.image_source) ?? str(e.image_fallback), HOME);
          return picture ? { picture } : fail("changed", "a page has no picture");
        });
        return pages.length ? pages : fail("changed", "the reader lists no page");
      },
      // Every page's thumbnail, on the gallery's own page.
      thumbs: async (ref) => {
        const { thumbs } = await gallery(ref);
        return { items: thumbs.map((picture, i) => ({ page: i + 1, picture })), next: null };
      },
      // The gallery as one file, for an account (the site's "Download"). `/zip/{id}` redirects to the file on the
      // downloads host under a pass of the account's own; signed out it sends the person to the sign-in page (a sign in
      // the manifest). The redirect is seen and not followed, so nothing of the file is asked here (and were the file
      // served at once, only its first byte); the answer is `/zip/{id}` itself, so the library's fetch, whenever it
      // comes, follows a pass of its own.
      archive: async (ref) => {
        const zip = `${HOME}/zip/${refOf(ref)}`;
        const answer = await h.fetch(zip, { see: [302, 303], headers: { range: "bytes=0-0" }, as: "bytes" });
        if (answer.status === 302 || answer.status === 303) {
          const to = URL.parse(answer.headers.location ?? "", zip);
          return to?.hostname === DOWNLOADS ? { url: zip } : fail("changed", "the download leads somewhere unknown");
        }
        if (/^text\/html/i.test(answer.headers["content-type"] ?? "")) return fail("changed", "the download answered a page, not a file");
        return { url: zip };
      },
      // Who is signed in: the name the site's menu shows in place of its "Login" link.
      account: async () => {
        const doc = parse((await h.fetch(`${HOME}/`)).text ?? "");
        const end = first(doc, ".navbar-end");
        if (!end) return fail("changed", "the site's menu isn't as expected");
        if (first(end, 'a[href^="/login"]')) return null;
        const name = text(first(end, ".navbar-link")?.textContent);
        return name ? { name } : fail("changed", "the site's menu names no one");
      },
      derive: (had) => {
        if (!isObj(had)) return null;
        const derived = derivedOf(had);
        return Object.keys(derived).length ? { ...derived, extra: had } : null;
      },
      reads: (address) => {
        const url = URL.parse(address);
        if (!url || !/^(?:www\.)?hentainexus\.com$/i.test(url.hostname)) return null;
        const m = /^\/(?:view|read)\/(\d+)(?:\/[^/]*)?\/?$/.exec(url.pathname);
        return m ? { ref: m[1] } : null;
      }
    };
  });
  return __toCommonJS(entry_exports);
})();
