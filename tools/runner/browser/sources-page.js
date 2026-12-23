// The browser host's hidden page (../browser.ts drives it): it asks the site with the browser's own `fetch`, and frames
// the site's pages.
const base64 = (bytes) => { let text = ''; for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(text); };
const frames = new Map();
globalThis.host = {
  async send({ method, url, headers, body, session, cache }) {
    const r = await fetch(url, { method, headers, ...(body !== undefined ? { body } : {}), credentials: session ? 'include' : 'omit', cache: cache ? 'default' : 'no-store', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(60_000) });
    return { status: r.status, url: r.url, headers: Object.fromEntries(r.headers), body: base64(new Uint8Array(await r.arrayBuffer())) };
  },
  /** Opens `url` in a frame of its own, laid out as a window is but shown nowhere. `loads` says how often it has loaded. */
  open(id, url) {
    const frame = document.createElement('iframe'), is = { frame, loads: 0 };
    frame.style.cssText = 'width:1280px;height:1600px;border:0';
    frame.addEventListener('load', () => { is.loads++; });
    frame.src = url;
    frames.set(id, is);
    document.body.append(frame);
  },
  loads: (id) => frames.get(id)?.loads ?? 0,
  close(id) { frames.get(id)?.frame.remove(); frames.delete(id); },
};
