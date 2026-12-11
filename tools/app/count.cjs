// tools/app/count.cjs — preloaded into the real app's main process (Electron's `-r`) by run.ts, before the app
// repository's own hidden-window preload (which sends everything that isn't on this computer to a proxy that isn't
// there). It lets the hosts one source declares past that proxy and nothing else, counts every request that leaves
// for the network as the development start counts them (where its headers are about to be sent, so an answer from the
// HTTP cache isn't one), a line each in the file it is given, and cancels whatever would pass the number it is given.
const { app, session } = require('electron');
const { appendFileSync } = require('node:fs');

const allow = process.env.SHIORI_LIVE_ALLOW, file = process.env.SHIORI_LIVE_COUNT, most = Number(process.env.SHIORI_LIVE_MOST);
if (!allow || !file || !Number.isInteger(most) || most < 1) {
  process.stdout.write('[live] refused: not told which hosts to let through, where to count, or how many\n');
  process.exit(1);
}
app.commandLine.appendSwitch('proxy-bypass-list', allow);

let count = 0;
const local = (host) => host === 'localhost' || host === '127.0.0.1' || host === '[::1]';
function counted(ses) {
  ses.webRequest.onBeforeSendHeaders((details, answer) => {
    let url;
    try { url = new URL(details.url); } catch { answer({}); return; }
    if (!/^(?:https?|wss?):$/.test(url.protocol) || local(url.hostname)) { answer({}); return; }
    if (count >= most) { appendFileSync(file, `${JSON.stringify({ stopped: url.host })}\n`); answer({ cancel: true }); return; }
    count++;
    appendFileSync(file, `${JSON.stringify({ at: Date.now(), host: url.host, path: url.pathname })}\n`);
    answer({});
  });
}
app.on('session-created', counted);
app.whenReady().then(() => counted(session.defaultSession));
