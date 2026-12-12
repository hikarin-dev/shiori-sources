// fixtures/key-hidden.ts — the stand-in (stand-in.ts), and the window a key is entered in kept hidden: once its page has
// loaded, a made-up key is typed into its field and Keep pressed, as the owner would. Only the tools' own tests hand
// it in.
import { BrowserWindow as ElectronWindow, type BrowserWindowConstructorOptions } from 'electron';
import { MADE_UP_KEY } from './paged.ts';

export { early, resolve, session } from './stand-in.ts';

export class BrowserWindow extends ElectronWindow {
  constructor(options: BrowserWindowConstructorOptions = {}) {
    super({ ...options, show: false });
    this.webContents.once('did-finish-load', () => {
      void this.webContents.executeJavaScript(`document.getElementById('key').value = ${JSON.stringify(MADE_UP_KEY)}; document.querySelector('form').requestSubmit();`);
    });
  }
}
