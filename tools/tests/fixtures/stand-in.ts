// fixtures/stand-in.ts — what the tools' own tests hand the development start (runner/shapes.ts Prepare), so it reaches
// the stand-in site (paged.ts) as it would the real one: the site's names lead to it on loopback, its certificate is
// trusted on the sources' session alone, and the sender is told the names resolve to an address set aside for
// documentation, so it lets them through. Nothing of the app's is changed for it.
import type { App, Session } from 'electron';

const rules = ['example.org', '*.example.org', '*.example.net'].map((name) => `MAP ${name} 127.0.0.1:${process.env.SOURCES_TEST_SITE_PORT}`).join(', ');
export function early(app: App): void {
  app.commandLine.appendSwitch('host-resolver-rules', rules);
}
/** The browser host's own way there. */
export const browserArgs = [`--host-resolver-rules=${rules}`, '--ignore-certificate-errors'];

export function session(sources: Session): void {
  sources.setCertificateVerifyProc((_request, answer) => answer(0));
}

export const resolve = async (): Promise<string[]> => ['192.0.2.10'];
