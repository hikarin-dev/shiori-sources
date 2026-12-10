// tools/replay/run.ts — one headless browser for a run. The tester's page is served from this machine alone,
// and the browser is started so that no name but this machine's resolves: in replay nothing can reach a site.
import { existsSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import puppeteer from 'puppeteer-core';
import { pageScript } from '../build.ts';
import type { Sent } from '../sender.ts';
import type { Input, Output } from './shapes.ts';

export function chromePath(): string {
  const found = [process.env.CHROME_PATH, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find((p) => p && existsSync(p));
  if (!found) throw new Error('Chrome not found (set CHROME_PATH)');
  return found;
}

export type Run = (input: Input, send?: (request: never) => Promise<Sent>) => Promise<Output & { said: string[] }>;

/** Runs `work` with a browser open, and closes it after. */
export async function withBrowser<T>(work: (run: Run) => Promise<T>): Promise<T> {
  const html = `<!doctype html><meta charset="utf-8"><title>tester</title><body><script>${(await pageScript()).replace(/<\/script/gi, '<\\/script')}</script>`;
  const server = createServer((_request, response) => { response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); response.end(html); });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`;
  const browser = await puppeteer.launch({
    executablePath: chromePath(), headless: true,
    args: ['--no-first-run', '--no-default-browser-check', '--disable-extensions', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'],
  });
  try {
    return await work(async (input, send) => {
      const page = await browser.newPage();
      const said: string[] = [];
      page.on('console', (message) => { if (message.type() === 'error' || message.type() === 'warn') said.push(message.text()); });
      page.on('pageerror', (error) => said.push(String(error)));
      try {
        if (send) await page.exposeFunction('shioriSend', send);
        await page.goto(address);
        const output = await page.evaluate((given) => (globalThis as unknown as { shioriTester: { run(i: unknown): Promise<unknown> } }).shioriTester.run(given), input as never) as Output;
        return { ...output, said };
      } finally { await page.close(); }
    });
  } finally {
    await browser.close();
    server.close();
  }
}
