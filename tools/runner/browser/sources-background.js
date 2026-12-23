// The browser host's background (../browser.ts drives it): the headers each host's requests carry, the site's pages let
// be framed by its hidden page, and what left for the network since it was last asked.
let left = [], rule = 0;
chrome.webRequest.onBeforeRequest.addListener(({ url }) => { if (/^https?:/.test(url)) left.push(url); }, { urls: ['<all_urls>'] });
chrome.offscreen.createDocument({ url: 'sources-page.html', reasons: ['IFRAME_SCRIPTING'], justification: 'Asks the site, and opens its pages.' });

globalThis.host = {
  left() { const were = left; left = []; return were; },
  frames: (name) => chrome.declarativeNetRequest.updateSessionRules({ addRules: [{ id: ++rule, priority: 1,
    action: { type: 'modifyHeaders', responseHeaders: [{ header: 'x-frame-options', operation: 'remove' }] }, condition: { requestDomains: [name], resourceTypes: ['sub_frame'] } }] }),
  headers: (name, set) => chrome.declarativeNetRequest.updateSessionRules({ addRules: [{ id: ++rule, priority: 1,
    action: { type: 'modifyHeaders', requestHeaders: [...Object.entries(set).map(([header, value]) => ({ header, operation: 'set', value })), ...(set.origin ? [] : [{ header: 'origin', operation: 'remove' }])] },
    condition: { requestDomains: [name], resourceTypes: ['xmlhttprequest', 'other'] } }] }),
};
