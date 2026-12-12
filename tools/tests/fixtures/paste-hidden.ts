// fixtures/paste-hidden.ts — the stand-in (stand-in.ts), and the window a sign-in's cookies are pasted in kept hidden:
// once its page has loaded, the made-up cookies are typed into its fields by the names they're labelled with and Keep
// pressed, as the owner would; once it says they're kept, it is closed. Only the tools' own tests hand it in.
import { BrowserWindow as ElectronWindow, type BrowserWindowConstructorOptions } from 'electron';
import { MADE_UP_COOKIES } from './paged.ts';

export { early, resolve, session } from './stand-in.ts';

export class BrowserWindow extends ElectronWindow {
  constructor(options: BrowserWindowConstructorOptions = {}) {
    super({ ...options, show: false });
    this.webContents.once('did-finish-load', () => {
      void this.webContents.executeJavaScript(`(() => {
        const values = ${JSON.stringify(MADE_UP_COOKIES)};
        for (const input of document.querySelectorAll('#fields input')) input.value = values[document.querySelector('label[for="' + input.id + '"]').textContent] ?? '';
        document.getElementById('paste').requestSubmit();
      })()`);
      const kept = setInterval(() => {
        if (this.isDestroyed()) { clearInterval(kept); return; }
        void this.webContents.executeJavaScript('document.getElementById("kept").hidden').then((hidden) => {
          if (hidden || this.isDestroyed()) return;
          clearInterval(kept);
          this.close();
        }, () => {});
      }, 100);
    });
  }
}
