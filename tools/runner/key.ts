// tools/runner/key.ts — the owner's key, for a source whose sign-in is a key (`auth.kind: 'key'`): typed or pasted into
// a small window of the development start (`sign-in`), and kept encrypted in the runner's profile by Shiori Desktop's
// own store (desktop/source-library/keys.ts), from where main.ts hands it to the cases that run signed in, and to no
// other. The window shows this folder's key.html, a password field labelled by the setting's name; its preload
// (key-preload.cjs) hands what was typed to this process once, over the window's own channel, and the field is
// emptied. The key is never shown, printed, logged, or written in plain text.
import { ipcMain, type BrowserWindow, type IpcMainEvent } from 'electron';
import { join } from 'node:path';
import type { SourceKeys } from '../../../desktop/source-library/keys.ts';
import type { Manifest } from '../host.ts';

/** The window's one message: the key typed into it. */
export const ENTERED = 'shiori-develop:key';

/** Opens the window for `manifest`'s key; resolves once it is closed, saying whether a key was kept. */
export function enterKey(o: { BrowserWindow: typeof BrowserWindow; keys: SourceKeys; manifest: Manifest }): Promise<{ kept: boolean; failed?: string }> {
  const { manifest } = o;
  const setting = manifest.auth?.key?.setting;
  const named = manifest.settings?.find((s) => s.id === setting && s.kind === 'secret');
  if (!setting || !named) return Promise.resolve({ kept: false, failed: 'the manifest\'s `auth.key` names no secret setting' });
  const title = `${manifest.name}: ${named.name}`;
  const win = new o.BrowserWindow({
    width: 440, height: 250, title, resizable: false, minimizable: false, maximizable: false, autoHideMenuBar: true,
    webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, spellcheck: false, devTools: false, preload: join(import.meta.dirname, 'key-preload.cjs') },
  });
  win.removeMenu();
  const contents = win.webContents;
  // Its own page alone: it goes nowhere, opens nothing, and keeps the window's title.
  contents.on('will-navigate', (event) => event.preventDefault());
  contents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.on('page-title-updated', (event) => event.preventDefault());
  return new Promise((resolve) => {
    const said: { kept: boolean; failed?: string } = { kept: false };
    let keeping = Promise.resolve();
    const entered = (event: IpcMainEvent, key: unknown) => {
      if (event.sender !== contents || typeof key !== 'string' || !key.trim()) return;
      ipcMain.off(ENTERED, entered);
      keeping = o.keys.set(manifest.id, setting, key.trim()).then(() => { said.kept = true; }, (e: Error) => { said.failed = e.message; })
        .finally(() => { if (!win.isDestroyed()) win.close(); });
    };
    ipcMain.on(ENTERED, entered);
    // (Closed while the key is being kept, it answers once it is.)
    win.on('closed', () => { ipcMain.off(ENTERED, entered); void keeping.then(() => resolve(said)); });
    contents.loadFile(join(import.meta.dirname, 'key.html'), { query: { label: named.name, title } }).catch(() => {});
  });
}
