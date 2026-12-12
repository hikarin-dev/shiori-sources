// tools/runner/page.ts — the tools' page in the development start's runner. It loads the installed sources' host as the
// site was built with it (assets/installed-sources.js) and runs a case's call through it: the host's own frame, gate,
// budget and pace, its requests through the main process's sender and its site pages there. Each case closes the
// source after its call, so the next opens in a fresh frame as in replay, at the pace the host kept; its site pages
// stay open across the run's cases, as they stay across a source's calls in the app (main.ts). What reached the
// site is recorded by the main process (recorder.ts); this page hands back the call's answer, or its failure.
import { asSourceError, type Json, type Source } from '../host.ts';
import { invoke, seen } from '../replay/calls.ts';

interface Host { use<T>(id: string, run: (source: Source) => Promise<T>): Promise<T> }
interface Built {
  Installed: new (o: { surface: unknown; port: unknown }) => Host;
  portsOn(target: Window): unknown;
}

const ready = (async () => {
  // (By its address, as the app's runner page loads it: never bundled here.)
  const built = await import(new URL('/assets/installed-sources.js', location.href).href) as Built;
  const surface = (globalThis as unknown as { shioriDesktop: { sources: unknown } }).shioriDesktop.sources;
  return new built.Installed({ surface, port: built.portsOn(window) });
})();

(globalThis as unknown as { shioriDevelop: unknown }).shioriDevelop = {
  ready: () => ready.then(() => true),
  async run(id: string, c: { call: string; args: Json[] }): Promise<{ value: Json } | { error: { code: string; message: string; status?: number } }> {
    const host = await ready;
    try {
      return { value: await host.use(id, async (source) => { try { return await seen(await invoke(source, c.call, c.args, false)); } finally { source.close(); } }) };
    } catch (thrown) {
      const error = asSourceError(thrown);
      return { error: { code: error.code, message: error.message, ...(error.status !== undefined ? { status: error.status } : {}) } };
    }
  },
};
