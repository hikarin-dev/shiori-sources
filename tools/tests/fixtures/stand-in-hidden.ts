// fixtures/stand-in-hidden.ts — the stand-in (stand-in.ts), and a sign-in window that is never shown: it closes itself
// once its page has loaded, as the owner closes it after signing in. Only the tools' own tests hand it in.
import { BrowserWindow as ElectronWindow, type BrowserWindowConstructorOptions } from 'electron';

export { early, resolve, session } from './stand-in.ts';

export class BrowserWindow extends ElectronWindow {
  constructor(options: BrowserWindowConstructorOptions = {}) {
    super({ ...options, show: false });
    this.webContents.once('did-finish-load', () => setTimeout(() => { if (!this.isDestroyed()) this.close(); }, 300));
  }
}
