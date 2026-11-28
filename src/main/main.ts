// Composition root: the only file that knows every concrete class. It builds
// the object graph (manual dependency injection) and handles the app lifecycle.

import path from 'node:path';
import { app } from 'electron';
import { MESSAGES } from '../shared/i18n/messages.ts';
import { createTranslator, type Translate } from '../shared/i18n/translate.ts';
import { fail, ok, type Result } from '../shared/result.ts';
import { DisabledSiteBlocker } from './infrastructure/disabled-site-blocker.ts';
import { JsonConfigRepository } from './infrastructure/json-config-repository.ts';
import { systemClock } from './infrastructure/system-clock.ts';
import { HostsSiteBlocker } from './infrastructure/windows/hosts-site-blocker.ts';
import { TaskSchedulerAutostart } from './infrastructure/windows/task-scheduler-autostart.ts';
import { TasklistAppBlocker } from './infrastructure/windows/tasklist-app-blocker.ts';
import { WindowsElevation } from './infrastructure/windows/windows-elevation.ts';
import { ActionController } from './ipc/action-controller.ts';
import { registerIpc } from './ipc/ipc-server.ts';
import { presentState } from './ipc/state-presenter.ts';
import { BlockingEngine } from './services/blocking-engine.ts';
import { BlocklistService } from './services/blocklist-service.ts';
import { ConfigStore } from './services/config-store.ts';
import { FocusService } from './services/focus-service.ts';
import { ScheduleService } from './services/schedule-service.ts';
import { SettingsService } from './services/settings-service.ts';
import { AppTray } from './ui/app-tray.ts';
import { MainWindow } from './ui/main-window.ts';

const FOCUS_PRESETS = [25, 50, 90] as const;

async function bootstrap(): Promise<BlockingEngine> {
  const exePath = process.execPath;

  // ---- Infrastructure (Windows implementations of the ports) ----
  const elevation = new WindowsElevation(exePath, app.isPackaged ? [] : [app.getAppPath()]);
  const elevated = await elevation.isElevated();
  const repository = new JsonConfigRepository(path.join(app.getPath('userData'), 'config.json'));
  const autostart = new TaskSchedulerAutostart(exePath, app.isPackaged);
  const siteBlocker = elevated ? new HostsSiteBlocker() : new DisabledSiteBlocker();

  // ---- Services ----
  const store = new ConfigStore(repository);
  const focus = new FocusService(store, systemClock);
  const blocklist = new BlocklistService(store, [path.basename(exePath).toLowerCase()]);
  const schedules = new ScheduleService(store);
  const settings = new SettingsService(store, autostart);
  await settings.init();
  const engine = new BlockingEngine({
    store, focus, clock: systemClock, apps: new TasklistAppBlocker(), sites: siteBlocker,
  });

  // ---- App lifecycle used by an action ----
  const relaunchAsAdmin = async (): Promise<Result> => {
    // Release the lock first so the elevated copy does not exit as a duplicate.
    app.releaseSingleInstanceLock();
    try {
      await elevation.launchElevatedCopy();
    } catch {
      app.requestSingleInstanceLock();
      return fail('elevationCancelled');
    }
    setTimeout(() => app.quit(), 100);
    return ok();
  };

  // ---- Controller and UI ----
  const controller = new ActionController({ focus, blocklist, schedules, settings, relaunchAsAdmin });
  const t = (): Translate => createTranslator(MESSAGES[store.current.locale], MESSAGES.en);
  const getState = () => presentState({ store, engine, settings, elevated, focusPresets: FOCUS_PRESETS });
  const mainWindow = new MainWindow(() => t()('app.title'));

  const afterAction = async (result: Result): Promise<void> => {
    if (result.ok) await engine.refresh();
    broadcast();
  };
  const tray = new AppTray({
    t,
    status: () => engine.status,
    manual: () => store.current.manual,
    focusPresets: FOCUS_PRESETS,
    openWindow: () => mainWindow.open(),
    run: (name, payload) => void controller.handle(name, payload).then(afterAction),
    quit: () => app.quit(),
  });
  function broadcast(): void {
    tray.update();
    mainWindow.send(getState());
  }

  registerIpc(controller, getState, afterAction);
  engine.onChange(broadcast);
  app.on('second-instance', () => mainWindow.open());

  await engine.start();
  if (!process.argv.includes('--hidden')) mainWindow.open();
  return engine;
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  let engine: BlockingEngine | null = null;
  let quitting = false;

  void app.whenReady().then(async () => {
    engine = await bootstrap();
  });

  // Keep running in the tray when the window closes.
  app.on('window-all-closed', () => {});

  // Remove every block before exiting so the hosts file is never left dirty.
  app.on('before-quit', (event) => {
    if (quitting || !engine) return;
    event.preventDefault();
    quitting = true;
    void engine.stop().finally(() => app.quit());
  });
}
