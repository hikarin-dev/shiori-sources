// The browser host's background (../browser.ts drives it): the headers each host's requests carry, the site's pages let
// be framed by its hidden page, and what left for the network since it was last asked.
let left = [], rule = 0, allowed = Infinity, shut = false, reading = false;
const spend = () => {
  if (--allowed === 0) chrome.declarativeNetRequest.updateSessionRules({ addRules: [{ id: ++rule, priority: 9, action: { type: 'block' }, condition: { regexFilter: '^(https?|wss?):' } }] }).then(() => { shut = true; });
};
chrome.webRequest.onBeforeRequest.addListener(({ url }) => {
  // (Once the network is shut, what a page still asks for never leaves.)
  if (shut || reading || !/^https?:/.test(url)) return;
  left.push(url);
  spend();
}, { urls: ['<all_urls>'] });
chrome.offscreen.createDocument({ url: 'sources-page.html', reasons: ['IFRAME_SCRIPTING'], justification: 'Asks the site, and opens its pages.' });

globalThis.host = {
  /** How many requests may still leave. The last of them shuts the network. */
  allow(count) { allowed = count; },
  /** A page is open to be read (`look`, `read`): it counts as one, whatever it loads. Said again, `false`, when it is closed. */
  reading(on) { reading = on; if (!on) spend(); },
  left() { const were = left; left = []; return were; },
  frames: (name) => chrome.declarativeNetRequest.updateSessionRules({ addRules: [{ id: ++rule, priority: 1,
    action: { type: 'modifyHeaders', responseHeaders: [{ header: 'x-frame-options', operation: 'remove' }] }, condition: { requestDomains: [name], resourceTypes: ['sub_frame'] } }] }),
  headers: (name, set) => chrome.declarativeNetRequest.updateSessionRules({ addRules: [{ id: ++rule, priority: 1,
    action: { type: 'modifyHeaders', requestHeaders: [...Object.entries(set).map(([header, value]) => ({ header, operation: 'set', value })), ...(set.origin ? [] : [{ header: 'origin', operation: 'remove' }])] },
    // (This extension's own requests alone: what a framed page asks leaves as the page sent it, or its check doesn't pass.)
    condition: { requestDomains: [name], initiatorDomains: [chrome.runtime.id], resourceTypes: ['xmlhttprequest', 'other'] } }] }),
};
