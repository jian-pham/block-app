import path from 'node:path';
import { BrowserWindow } from 'electron';
import { IPC, type AppState } from '../../shared/ipc-contract.ts';

/**
 * The settings window. Closing it destroys it to free its memory; blocking
 * keeps running in the tray, and the window is rebuilt when reopened.
 */
export class MainWindow {
  readonly #title: () => string;
  #window: BrowserWindow | null = null;

  constructor(title: () => string) {
    this.#title = title;
  }

  open(): void {
    const existing = this.#window;
    if (existing && !existing.isDestroyed()) {
      if (existing.isMinimized()) existing.restore();
      existing.show();
      existing.focus();
      return;
    }

    // __dirname is out/ once bundled; see scripts/build.ts.
    const window = new BrowserWindow({
      width: 480,
      height: 760,
      minWidth: 420,
      show: false,
      autoHideMenuBar: true,
      title: this.#title(),
      webPreferences: {
        preload: path.join(__dirname, 'preload.cjs'),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
      },
    });
    void window.loadFile(path.join(__dirname, 'renderer', 'index.html'));
    window.once('ready-to-show', () => window.show());
    window.on('closed', () => { this.#window = null; });
    this.#window = window;
  }

  send(state: AppState): void {
    if (this.#window && !this.#window.isDestroyed()) {
      this.#window.webContents.send(IPC.stateChanged, state);
    }
  }
}
