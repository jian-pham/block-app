import { Menu, Tray, type MenuItemConstructorOptions } from 'electron';
import type { Translate } from '../../shared/i18n/translate.ts';
import type { ActionName } from '../../shared/ipc-contract.ts';
import type { BlockStatus } from '../../shared/model.ts';
import { trayIcon } from './tray-icon.ts';

export interface AppTrayDeps {
  t: () => Translate;
  status: () => BlockStatus;
  manual: () => boolean;
  focusPresets: readonly number[];
  openWindow: () => void;
  /** Runs an action through the same controller the window uses. */
  run: (name: ActionName, payload?: unknown) => void;
  quit: () => void;
}

/** The tray icon and its right-click menu. */
export class AppTray {
  readonly #deps: AppTrayDeps;
  readonly #tray: Tray;

  constructor(deps: AppTrayDeps) {
    this.#deps = deps;
    this.#tray = new Tray(trayIcon('idle'));
    this.#tray.on('click', deps.openWindow);
    this.update();
  }

  update(): void {
    const { t, status, manual, focusPresets, openWindow, run, quit } = this.#deps;
    const tr = t();
    const { active, sessionEndsAt } = status();

    const focusItems: MenuItemConstructorOptions[] = sessionEndsAt
      ? [{ label: tr('tray.stop'), click: () => run('focusStop') }]
      : focusPresets.map((n) => ({
        label: tr('tray.focus', { n }),
        click: () => run('focusStart', { minutes: n }),
      }));

    this.#tray.setImage(trayIcon(active ? 'blocking' : 'idle'));
    this.#tray.setToolTip(tr(active ? 'tray.tooltipBlocking' : 'tray.tooltipIdle'));
    this.#tray.setContextMenu(Menu.buildFromTemplate([
      { label: tr('tray.open'), click: openWindow },
      { type: 'separator' },
      ...focusItems,
      {
        label: tr(manual() ? 'tray.manualOff' : 'tray.manualOn'),
        click: () => run('manualSet', { on: !manual() }),
      },
      { type: 'separator' },
      { label: tr('tray.quit'), click: quit },
    ]));
  }
}
