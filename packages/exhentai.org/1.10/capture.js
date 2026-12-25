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

  // packages/exhentai.org/entry.ts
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

  // lib/dates.ts
  var DAY = 86400;
  var WEEK = 7 * DAY;
  var MONTH = 30 * DAY;
  var YEAR = 365 * DAY;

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

  // families/ehentai/capture.ts
  var VIEWER = /^\/s\/([0-9a-f]{10})\/(\d+)-(\d+)/;
  var capture_default = defineCapture((at) => ({
    pictures: "img#img",
    page: () => {
      const m = VIEWER.exec(location.pathname);
      return m ? { n: Number(m[3]), picture: { g: m[2], s: m[1], n: Number(m[3]) } } : null;
    },
    listed: () => {
      const list = document.querySelector(".itg");
      if (!list) return null;
      return [...list.querySelectorAll(".glname, .gl4t")].flatMap((name) => {
        const link = name.closest('a[href*="/g/"]') ?? name.querySelector('a[href*="/g/"]');
        const read = link && at.reads(link.href);
        const cover = name.closest("tr, .gl1t")?.querySelector("img");
        return read ? [{ ref: read.ref, link: link.href, title: (name.querySelector(".glink") ?? name).textContent ?? "", cover: cover?.dataset.src ?? cover?.src ?? "" }] : [];
      });
    }
  }));

  // families/ehentai/source.ts
  var MOST_A_REQUEST = 25;
  var KEPT_SECONDS = 300;
  var GALLERY = /\/g\/(\d+)\/([0-9a-f]{10})(?:\/|$)/;
  var VIEWER2 = /\/s\/([0-9a-f]{10})\/(\d+)-(\d+)(?:[/?#]|$)/;
  var TOKEN = /^[0-9a-f]{10}$/;
  var KINDS = ["doujinshi", "manga", "artist cg", "game cg", "western", "image set", "cosplay", "asian porn", "misc"];
  var BITS = {
    misc: 1,
    doujinshi: 2,
    manga: 4,
    artistcg: 8,
    gamecg: 16,
    imageset: 32,
    cosplay: 64,
    asianporn: 128,
    nonh: 256,
    western: 512
  };
  var ALL_BITS = 1023;
  var STARS = { two: 2, three: 3, four: 4, five: 5 };
  var TOPLISTS = { "popular-day": 15, "popular-month": 13, "popular-year": 12, "popular-all": 11 };
  var TOPLIST_PARTS = 200;
  var LANGUAGES = {
    ja: "japanese",
    en: "english",
    zh: "chinese",
    ko: "korean",
    es: "spanish",
    ru: "russian",
    fr: "french",
    pt: "portuguese",
    vi: "vietnamese",
    th: "thai",
    de: "german",
    it: "italian",
    pl: "polish",
    id: "indonesian",
    hu: "hungarian",
    nl: "dutch",
    tr: "turkish",
    uk: "ukrainian",
    ar: "arabic",
    cs: "czech",
    af: "afrikaans",
    sq: "albanian",
    arc: "aramaic",
    hy: "armenian",
    bn: "bengali",
    bs: "bosnian",
    bg: "bulgarian",
    my: "burmese",
    ca: "catalan",
    ceb: "cebuano",
    cr: "cree",
    hr: "croatian",
    da: "danish",
    eo: "esperanto",
    et: "estonian",
    fi: "finnish",
    ka: "georgian",
    el: "greek",
    gu: "gujarati",
    he: "hebrew",
    hi: "hindi",
    hmn: "hmong",
    is: "icelandic",
    ga: "irish",
    jv: "javanese",
    kn: "kannada",
    kk: "kazakh",
    km: "khmer",
    ku: "kurdish",
    lad: "ladino",
    lo: "lao",
    la: "latin",
    lv: "latvian",
    mr: "marathi",
    mn: "mongolian",
    ne: "nepali",
    no: "norwegian",
    om: "oromo",
    pap: "papiamento",
    ps: "pashto",
    fa: "persian",
    pa: "punjabi",
    ro: "romanian",
    sg: "sango",
    sa: "sanskrit",
    sr: "serbian",
    sn: "shona",
    sk: "slovak",
    sl: "slovenian",
    so: "somali",
    sw: "swahili",
    sv: "swedish",
    fil: "tagalog",
    ta: "tamil",
    te: "telugu",
    bo: "tibetan",
    ti: "tigrinya",
    ur: "urdu",
    cy: "welsh",
    yi: "yiddish",
    zu: "zulu"
  };
  var NOT_LANGUAGES = /* @__PURE__ */ new Set(["translated", "rewrite", "speechless", "text cleaned"]);
  var NAMESPACES2 = { temp: "tag" };
  var SEARCHED = {
    tag: "tag",
    "tag:female": "female",
    "tag:male": "male",
    "tag:mixed": "mixed",
    parody: "parody",
    character: "character",
    group: "group",
    cosplayer: "cosplayer",
    location: "location",
    other: "other"
  };
  var CODES2 = new Map(Object.entries(LANGUAGES).map(([code, name]) => [name, code]));
  var LIFTED = { language: "f_sfl", uploader: "f_sfu", tags: "f_sft" };
  var WARNING = "Never Warn Me Again";
  var isObj = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
  var asString = (v) => typeof v === "string" ? v : typeof v === "number" ? String(v) : void 0;
  var whole = (v) => {
    const n = Number(v);
    return Number.isInteger(n) && n > 0 ? n : void 0;
  };
  function derivedOf(entry, home) {
    const id = asString(entry.gid ?? entry.id);
    const ref = id && /^\d+$/.test(id) ? id : void 0;
    const title = plain(text(entry.title)) ?? plain(text(entry.title_jpn));
    const ja = plain(text(entry.title_jpn));
    const tags = [], artists = [], languages = [];
    let wordless = false;
    for (const raw of Array.isArray(entry.tags) ? entry.tags : []) {
      const s = text(raw);
      if (!s) continue;
      const colon = s.indexOf(":");
      const space = colon > 0 ? s.slice(0, colon) : "", name = s.slice(colon + 1);
      if (space === "artist") artists.push(name);
      else if (space === "language") {
        if (!NOT_LANGUAGES.has(name)) languages.push(name);
        else wordless ||= name === "speechless" || name === "text cleaned";
      } else {
        const t = namespaced(s, NAMESPACES2);
        if (t) tags.push(t);
      }
    }
    const kind = text(entry.category), shapes = Array.isArray(entry.shapes) ? entry.shapes : [];
    const older = asString(entry.parent_gid);
    return compact({
      ref,
      title,
      description: lines(entry.comment),
      altTitles: ja && ja !== title ? [{ lang: "ja", text: ja }] : void 0,
      cover: typeof entry.thumb === "string" ? absolute(entry.thumb, home) : void 0,
      people: people(artists, ["art"]),
      tags,
      category: category(kind, KINDS),
      // Everything the site has is for adults, but its Non-H galleries, which are kept apart by their category.
      rating: kind && kind.toLowerCase() !== "non-h" ? "pornographic" : void 0,
      posted: whole(entry.posted),
      // (A gallery with no language's tag is one the site calls Japanese.)
      language: languages.map((name) => CODES2.get(name)).find((code) => code !== void 0) ?? (tags.length && !languages.length && !wordless ? "ja" : void 0),
      counts: whole(entry.filecount) ? { pages: whole(entry.filecount) } : void 0,
      uploader: text(entry.uploader),
      related: [
        ...(Array.isArray(entry.newer) ? entry.newer : []).map((g) => compact({ ref: g.gid, relation: "newer", title: g.title })),
        ...older && older !== "0" ? [{ ref: older, relation: "older" }] : []
      ],
      pageHints: shapes.map(([width, height]) => ({ width, height }))
    });
  }
  function itemOf(entry, home) {
    const item = derivedOf(entry, home);
    return item.ref && item.title ? item : fail("changed", "a gallery's entry has no id or no title");
  }
  function sheetOf(html, gid, home) {
    if (html?.includes(WARNING)) return fail("check", "the gallery is behind the site's content warning");
    const doc = parse(html ?? "");
    const root = first(doc, "#gdt");
    if (!root) return fail("changed", "a gallery's page has no thumbnails");
    const links = [];
    for (const a of all(root, "a[href]")) {
      const m = VIEWER2.exec(attr(a, "href") ?? "");
      if (!m || m[2] !== gid) continue;
      const styled = first(a, '[style*="url("]') ?? a.closest('[style*="url("]');
      links.push(compact({ s: m[1], n: Number(m[3]), thumb: thumbOf(attr(styled, "style"), home) }));
    }
    const numbers = all(doc, "table.ptt td a").map((a) => whole(text(a.textContent))).filter((n) => n !== void 0);
    return { links, pages: Math.max(1, ...numbers), said: saidOf(doc, links, home) };
  }
  function saidOf(doc, links, home) {
    const facts = new Map(all(doc, "#gdd tr").map((row) => [text(first(row, ".gdt1")?.textContent), text(first(row, ".gdt2")?.textContent)]));
    const shapes = links.map(({ thumb }) => isObj(thumb) ? [thumb.w, thumb.h] : void 0);
    return compact({
      comment: plain(first(doc, "#comment_0")),
      newer: all(doc, "#gnd a[href]").flatMap((a) => {
        const m = GALLERY.exec(URL.parse(attr(a, "href"), home)?.pathname ?? "");
        return m ? [compact({ gid: m[1], token: m[2], title: text(a.textContent) })] : [];
      }),
      // (From page 1 on, each with its own: a shape means nothing without its page.)
      shapes: links[0]?.n === 1 && shapes.every((s) => s !== void 0) ? shapes : [],
      votes: count(first(doc, "#rating_count")?.textContent),
      favourites: facts.get("Favorited:") === "Once" ? 1 : count(facts.get("Favorited:"))
    });
  }
  function thumbOf(style, home) {
    const url = /url\(\s*['"]?([^'")]+)['"]?\s*\)/.exec(style ?? "")?.[1];
    const picture = url ? absolute(url, home) : void 0;
    if (!picture) return void 0;
    const w = whole(/(?:^|[;\s])width:\s*(\d+)px/.exec(style)?.[1]), h = whole(/(?:^|[;\s])height:\s*(\d+)px/.exec(style)?.[1]);
    const at = /\)\s*(-?\d+)(?:px)?\s+(-?\d+)(?:px)?/.exec(style);
    const x = at ? -Number(at[1]) : 0, y = at ? -Number(at[2]) : 0;
    return w && h && h > 1 && at ? { picture, x, y, w, h: h - 1 } : picture;
  }
  function viewerOf(html) {
    const doc = parse(html ?? "");
    const src = attr(first(doc, "#img"), "src");
    if (!src) return fail("changed", "a page's viewer shows no picture");
    if (/\/509\.(?:gif|png|webp)$/.test(src)) return fail("quota", "the allowance of pictures is used up");
    const reload = /nl\('([^']+)'\)/.exec(attr(first(doc, "#loadfail"), "onclick") ?? "")?.[1];
    const original = attr(first(doc, 'a[href*="/fullimg/"]'), "href");
    return { src, ...reload ? { reload } : {}, ...original ? { original } : {} };
  }
  function pagesAsked({ from, to }) {
    const most = to === void 0 ? void 0 : Math.max(to, 10);
    const least = Math.min(from ?? 0, 1e3, ...most === void 0 ? [] : [most - 20, Math.floor(most * 0.8)]);
    return { ...least > 0 ? { from: least } : {}, ...most === void 0 ? {} : { to: most } };
  }
  var source_default = defineSource((h, site) => {
    const home = typeof site?.home === "string" ? site.home : fail("changed", "the site's home isn't given");
    const api = typeof site?.api === "string" ? site.api : fail("changed", "the site's API isn't given");
    const tops = typeof site?.tops === "string" ? site.tops : home;
    const host = new URL(home).hostname;
    const ask = async (body) => {
      const json = (await h.fetch(api, { method: "POST", json: body, as: "json" })).json;
      if (!isObj(json) || typeof json.error === "string") return fail("changed", `the API answered ${isObj(json) && typeof json.error === "string" ? json.error : "no object"}`);
      return json;
    };
    const entries = async (galleries) => {
      const out = [];
      for (let at = 0; at < galleries.length; at += MOST_A_REQUEST) {
        const chunk = galleries.slice(at, at + MOST_A_REQUEST);
        const got = await ask({ method: "gdata", gidlist: chunk.map(([gid, token]) => [Number(gid), token]), namespace: 1 });
        const byId = new Map((Array.isArray(got.gmetadata) ? got.gmetadata : []).filter(isObj).map((e) => [String(e.gid), e]));
        for (const [gid] of chunk) {
          const e = byId.get(gid);
          if (e && !e.error) out.push(e);
        }
      }
      return out;
    };
    const scored = (entry, said) => compact({ score: Number(entry.rating) || void 0, votes: said?.votes, favourites: said?.favourites });
    const card = (entry) => compact({ ...itemOf(entry, home), stats: scored(entry), extra: { token: String(entry.token) } });
    const linked = async (url) => {
      const html = (await h.fetch(url)).text ?? "";
      const doc = parse(html);
      const table = first(doc, ".itg");
      if (!table) {
        if (/No hits found|No unfiltered results/i.test(html)) return { galleries: [], next: null };
        return fail("changed", "a page of results has no list of galleries");
      }
      const seen = /* @__PURE__ */ new Set();
      const galleries = [];
      for (const a of all(table, "a[href]")) {
        const m = GALLERY.exec(attr(a, "href") ?? "");
        if (m && !seen.has(m[1])) {
          seen.add(m[1]);
          galleries.push([m[1], m[2]]);
        }
      }
      const way = new URL(url).searchParams.has("prev") ? "prev" : "next";
      const after = URL.parse(attr(first(doc, `#u${way}`), "href") ?? "", home)?.searchParams.get(way);
      return { galleries, next: after && /^[\d-]+$/.test(after) && galleries.length ? after : null };
    };
    const results = async (url) => {
      const { galleries, next } = await linked(url);
      return { items: (await entries(galleries)).map(card), next };
    };
    const paged = (url, next, way = "next") => {
      if (typeof next === "string" && /^[\d-]+$/.test(next)) url.searchParams.set(way, next);
      return url.href;
    };
    const words2 = (query, how) => {
      const quoted = (space, name) => `${space}:"${name.replace(/"/g, "")}$"`;
      const terms = [text(query) ?? ""];
      for (const t of how?.tags ?? []) {
        const space = SEARCHED[t.kind];
        const name = text(t.name);
        if (space && name) terms.push(quoted(space, name.toLowerCase()));
      }
      for (const p of how?.people ?? []) {
        const name = text(p.name);
        if (p.role === "art" && name) terms.push(quoted("artist", name.toLowerCase()));
      }
      const spoken = [.../* @__PURE__ */ new Set([...how?.language ? [how.language] : [], ...listIn(how, "language")])].flatMap((code) => LANGUAGES[code] ?? []);
      for (const name of spoken) terms.push(`${spoken.length > 1 ? "~" : ""}${quoted("language", name)}`);
      const uploader = text(how?.filters?.uploader);
      if (uploader) terms.push(`uploader:"${uploader.replace(/"/g, "")}"`);
      for (const one of listIn(how, "exclude")) {
        const [, space, name] = /^\s*-*(?:([a-z]+):)?(.*?)\s*$/.exec(one.toLowerCase().replace(/["$]/g, ""));
        if (name) terms.push(space ? `-${quoted(space, name)}` : `-"${name}$"`);
      }
      return terms.filter(Boolean).join(" ");
    };
    const tokenOf = async (gid, kept) => {
      if (!/^\d+$/.test(gid)) return fail("not-found", "a gallery's ref is its id");
      const k = isObj(kept) ? kept : {};
      if (typeof k.token === "string" && TOKEN.test(k.token)) return k.token;
      if (typeof k.ptoken === "string" && TOKEN.test(k.ptoken) && whole(k.page)) {
        const got = await ask({ method: "gtoken", pagelist: [[Number(gid), k.ptoken, whole(k.page)]] });
        const one = (Array.isArray(got.tokenlist) ? got.tokenlist : []).find((t) => isObj(t) && String(t.gid) === gid);
        if (typeof one?.token === "string" && TOKEN.test(one.token)) return one.token;
        return fail("not-found", `the API knows no gallery for that page: ${String(one?.error ?? "no answer")}`);
      }
      const found = (await linked(`${home}/?f_search=${encodeURIComponent(`gid:${gid}`)}`)).galleries.find(([id]) => id === gid);
      return found?.[1] ?? fail("not-found", "the site lists no such gallery");
    };
    const sheet = async (gid, token, p) => {
      const key2 = `sheet:${host}:${gid}:${p}`;
      const had = await h.cache.get(key2);
      if (isObj(had) && Array.isArray(had.links)) return had;
      const got = sheetOf((await h.fetch(`${home}/g/${gid}/${token}/${p ? `?p=${p}` : ""}`)).text, gid, home);
      if (!got.links.length) return fail(p ? "changed" : "not-found", "a gallery's page lists no pages");
      await h.cache.set(key2, got, KEPT_SECONDS);
      return got;
    };
    const viewer = (picture) => {
      const g = isObj(picture) ? asString(picture.g) : void 0, s = isObj(picture) ? picture.s : void 0, n = isObj(picture) ? whole(picture.n) : void 0;
      if (!g || !/^\d+$/.test(g) || typeof s !== "string" || !TOKEN.test(s) || !n) return fail("changed", "a page is { g, s, n }");
      return `${home}/s/${s}/${g}-${n}`;
    };
    return {
      list: async (kind, next) => {
        if (kind === "latest") return results(paged(new URL(`${home}/`), next));
        if (kind === "popular") return results(`${home}/popular`);
        if (TOPLISTS[kind]) {
          const p = typeof next === "number" && next > 0 ? next : 0;
          const part = await results(`${tops}/toplist.php?tl=${TOPLISTS[kind]}${p ? `&p=${p}` : ""}`);
          return { items: part.items, next: part.items.length && p + 1 < TOPLIST_PARTS ? p + 1 : null };
        }
        return fail("changed", `there is no list "${kind}"`);
      },
      search: async (query, next, how) => {
        const url = new URL(`${home}/`);
        const f = words2(query, how);
        if (f) url.searchParams.set("f_search", f);
        const kept = listIn(how, "category").filter((c) => c in BITS);
        if (kept.length) url.searchParams.set("f_cats", String(ALL_BITS - kept.reduce((sum, c) => sum + BITS[c], 0)));
        const stars = STARS[String(how?.filters?.stars ?? "")];
        if (stars) {
          url.searchParams.set("f_srdd", String(stars));
          url.searchParams.set("f_sr", "on");
        }
        const pages = rangeIn(how, "pages"), asked = pagesAsked(pages);
        if (asked.from) url.searchParams.set("f_spf", String(asked.from));
        if (asked.to) url.searchParams.set("f_spt", String(asked.to));
        const only = listIn(how, "only"), lifted = listIn(how, "lift");
        if (only.includes("expunged")) url.searchParams.set("f_sh", "on");
        if (only.includes("torrent")) url.searchParams.set("f_sto", "on");
        for (const [id, name] of Object.entries(LIFTED)) if (lifted.includes(id)) url.searchParams.set(name, "on");
        if ([...url.searchParams.keys()].some((name) => /^f_s[hptf]/.test(name))) url.searchParams.set("advsearch", "1");
        const oldest = how?.sort === "oldest", way = oldest ? "prev" : "next", days = daysIn(how, "posted");
        const start = oldest ? days.from : days.to;
        if (!next && (oldest || start)) url.searchParams.set(way, "1");
        if (!next && start) url.searchParams.set("seek", start);
        const part = await results(paged(url, next, way));
        const since = days.from ? Date.parse(days.from) / 1e3 : 0, until = days.to ? Date.parse(days.to) / 1e3 + 86400 : Infinity;
        const items = part.items.filter(({ posted, counts }) => (posted === void 0 || posted >= since && posted < until) && (counts?.pages === void 0 || counts.pages >= (pages.from ?? 0) && counts.pages <= (pages.to ?? Infinity)));
        const past = part.items.some(({ posted }) => posted !== void 0 && (oldest ? posted >= until : posted < since));
        return { items: oldest ? items.reverse() : items, next: past ? null : part.next };
      },
      item: async (ref, had) => {
        const token = await tokenOf(ref, had);
        const [entry] = await entries([[ref, token]]);
        if (!entry) return fail("not-found", "the API has no entry for the gallery");
        const { said } = await sheet(ref, token, 0);
        const { comment, newer, shapes } = said ?? {}, kept = compact({ ...entry, id: entry.gid, comment, newer, shapes });
        return compact({ ...itemOf(kept, home), thumbs: true, stats: scored(entry, said), extra: kept });
      },
      pages: async (ref, kept) => {
        const token = await tokenOf(ref, kept);
        const firstSheet = await sheet(ref, token, 0);
        const links = [...firstSheet.links];
        for (let p = 1; p < firstSheet.pages; p++) links.push(...(await sheet(ref, token, p)).links);
        if (links.some((l, i) => l.n !== i + 1)) return fail("changed", "a gallery's pages aren't numbered in order");
        const full = site?.originals === true && await h.setting("quality") === "original";
        return links.map((l) => ({ picture: { g: ref, s: l.s, n: l.n, ...full ? { full } : {} } }));
      },
      page: async (picture) => {
        const at = viewer(picture);
        const shown = viewerOf((await h.fetch(at)).text);
        if (isObj(picture) && picture.full === true && shown.original) return h.picture(shown.original);
        try {
          return await h.picture(shown.src);
        } catch (thrown) {
          if (thrown.code !== "unavailable" || !shown.reload) throw thrown;
          const again = viewerOf((await h.fetch(`${at}?nl=${encodeURIComponent(shown.reload)}`)).text);
          return h.picture(again.src);
        }
      },
      thumbs: async (ref, next, kept) => {
        const token = await tokenOf(ref, kept);
        const p = typeof next === "number" && next > 0 ? next : 0;
        const got = await sheet(ref, token, p);
        return {
          items: got.links.flatMap((l) => l.thumb !== void 0 ? [{ page: l.n, picture: l.thumb }] : []),
          next: p + 1 < got.pages ? p + 1 : null
        };
      },
      // What a kept gallery holds (thumbnails where it keeps the token they're asked with); nothing, where it holds
      // nothing this source can read.
      derive: (kept) => {
        if (!isObj(kept)) return null;
        const derived = derivedOf(kept, home);
        if (!Object.keys(derived).length) return null;
        return { ...derived, ...typeof kept.token === "string" && TOKEN.test(kept.token) ? { thumbs: true } : {}, extra: kept };
      },
      link: (ref, kept) => isObj(kept) && typeof kept.token === "string" && TOKEN.test(kept.token) && /^\d+$/.test(ref) ? `${home}/g/${ref}/${kept.token}/` : null,
      // A gallery's address, or one of its pages' (whose page token the API turns into the gallery's).
      reads: (address) => {
        const url = URL.parse(address);
        if (!url || url.hostname !== host && !url.hostname.endsWith(`.${host}`)) return null;
        const g = GALLERY.exec(url.pathname);
        if (g) return { ref: g[1], kept: { token: g[2] } };
        const s = VIEWER2.exec(url.pathname);
        return s ? { ref: s[2], kept: { ptoken: s[1], page: Number(s[3]) } } : null;
      }
    };
  });
  return __toCommonJS(entry_exports);
})();
