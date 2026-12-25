"use strict";
var __page = (() => {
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
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // packages/mangafire.to/page.ts
  var page_exports = {};
  __export(page_exports, {
    api: () => api
  });
  var KEY = "interceptors";
  var clients = [];
  var hooked = false;
  var isSteps = (v) => !!v && typeof v.use === "function";
  if (!Object.getOwnPropertyDescriptor(Object.prototype, KEY)) {
    try {
      Object.defineProperty(Object.prototype, KEY, {
        configurable: true,
        enumerable: false,
        get() {
          return void 0;
        },
        set(value) {
          Object.defineProperty(this, KEY, { value, writable: true, enumerable: true, configurable: true });
          if (value && isSteps(value.request) && isSteps(value.response)) clients.push(this);
        }
      });
      hooked = true;
    } catch {
    }
  }
  function release() {
    if (!hooked) return;
    hooked = false;
    const d = Object.getOwnPropertyDescriptor(Object.prototype, KEY);
    if (d && d.configurable && !("value" in d)) delete Object.prototype[KEY];
  }
  var steps = (s) => Array.isArray(s?.handlers) ? s.handlers.filter(Boolean).length : 0;
  function apiClient() {
    const usable = clients.filter((c) => typeof c.request === "function" && c.defaults && c.defaults.baseURL);
    const score = (c) => (/\/api\b/.test(String(c.defaults.baseURL)) ? 4 : 0) + Math.min(2, steps(c[KEY]?.request)) + Math.min(1, steps(c[KEY]?.response));
    return usable.sort((a, b) => score(b) - score(a))[0] ?? null;
  }
  var PATH = /^\/(?:titles|titles\/[A-Za-z0-9]+(?:\/(?:chapters|volumes))?|(?:chapters|volumes)\/[A-Za-z0-9]+|tags)$/;
  var NAME = /^[a-z][a-z0-9_]{0,31}$/i;
  var plain = (v) => (typeof v === "string" || typeof v === "number" && Number.isFinite(v) || typeof v === "boolean") && String(v).length <= 256;
  function cleaned(value) {
    const asked = value ?? {};
    const path = String(asked.path ?? "");
    if (!PATH.test(path)) throw new Error(`the page reads no API path "${path.slice(0, 80)}"`);
    const entries = Object.entries(asked.params && typeof asked.params === "object" ? asked.params : {});
    if (entries.length > 24) throw new Error("too many parameters");
    const params = {};
    for (const [key, v] of entries) {
      if (!NAME.test(key)) throw new Error("a parameter's name isn't plain");
      if (plain(v)) params[key] = v;
      else if (Array.isArray(v) && v.length <= 64 && v.every(plain)) params[key] = [...v];
      else if (v && typeof v === "object" && !Array.isArray(v)) {
        const inner = Object.entries(v);
        if (inner.length > 8 || !inner.every(([k, x]) => NAME.test(k) && plain(x))) throw new Error("a parameter's value isn't plain");
        params[key] = Object.fromEntries(inner);
      } else throw new Error("a parameter's value isn't plain");
    }
    return { path, params };
  }
  var answerOf = (a) => ({
    status: Number(a?.status) || 0,
    type: String(a?.headers?.["content-type"] ?? ""),
    data: a?.data ?? null
  });
  async function api(route, value) {
    if (route !== "get") throw new Error(`the page serves no route "${route}"`);
    const { path, params } = cleaned(value);
    release();
    const client = apiClient();
    if (!client) {
      const title = String(document.title || "").slice(0, 80);
      throw Object.assign(new Error(`the site's API client wasn't found in its page (${clients.length} clients seen; the page at ${location.pathname} is titled "${title}")`), { code: "changed" });
    }
    try {
      return answerOf(await client.request({ method: "get", url: path, params }));
    } catch (thrown) {
      const failed = thrown;
      if (failed?.response) return answerOf(failed.response);
      throw Object.assign(new Error(`the site's client failed: ${String(failed?.message ?? thrown).slice(0, 200)}`), { code: "unavailable" });
    }
  }
  return __toCommonJS(page_exports);
})();
