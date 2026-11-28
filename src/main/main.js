'use strict';

const path = require('node:path');
const crypto = require('node:crypto');
const { app, BrowserWindow, Tray, Menu, ipcMain } = require('electron');

const { ConfigStore, SUPPORTED_LOCALES } = require('./config-store');
const { Engine } = require('./engine');
const { normalizeApp, normalizeSite } = require('./normalize');
const { validateSchedule } = require('./schedule');
const { isAutostartEnabled, setAutostart } = require('./autostart');
const { isElevated, launchElevated } = require('./elevation');
const { trayIcon } = require('./tray-icon');
const { MESSAGES, translator } = require('../shared/i18n');

const FOCUS_PRESETS = [25, 50, 90];
const OWN_EXE = path.basename(process.execPath).toLowerCase();

let store;
let engine;
let tray;
let win = null;
let elevated = false;
let autostartEnabled = false;
let quitting = false;

const t = (key, params) => translator(store.data.locale)(key, params);

function getState() {
  return {
    config: store.data,
    status: engine.status,
    elevated,
    hostsError: engine.hostsError,
    autostart: { available: app.isPackaged, enabled: autostartEnabled },
    focusPresets: FOCUS_PRESETS,
    messages: MESSAGES[store.data.locale],
  };
}

function broadcast() {
  updateTray();
  if (win && !win.isDestroyed()) win.webContents.send('state:changed', getState());
}

// ---- Window -------------------------------------------------------------

function openWindow() {
  if (win && !win.isDestroyed()) {
    if (win.isMinimized()) win.restore();
    win.show();
    win.focus();
    return;
  }
  win = new BrowserWindow({
    width: 480,
    height: 760,
    minWidth: 420,
    show: false,
    autoHideMenuBar: true,
    title: t('app.title'),
    webPreferences: {
      preload: path.join(__dirname, '..', 'preload', 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  win.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));
  win.once('ready-to-show', () => win.show());
  // Closing destroys the window to free its memory; blocking keeps running in the tray.
  win.on('closed', () => { win = null; });
}

// ---- Tray ---------------------------------------------------------------

function updateTray() {
  if (!tray) return;
  const { active, sessionEndsAt } = engine.status;
  tray.setImage(trayIcon(active ? 'blocking' : 'idle'));
  tray.setToolTip(t(active ? 'tray.tooltipBlocking' : 'tray.tooltipIdle'));
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: t('tray.open'), click: openWindow },
    { type: 'separator' },
    ...(sessionEndsAt
      ? [{ label: t('tray.stop'), click: () => act('focusStop') }]
      : FOCUS_PRESETS.map((n) => ({
        label: t('tray.focus', { n }), click: () => act('focusStart', { minutes: n }),
      }))),
    {
      label: t(store.data.manual ? 'tray.manualOff' : 'tray.manualOn'),
      click: () => act('manualSet', { on: !store.data.manual }),
    },
    { type: 'separator' },
    { label: t('tray.quit'), click: () => app.quit() },
  ]));
}

// ---- Actions (the only way the UI changes state) ------------------------

const fail = (error, message) => ({ ok: false, error, message });

function addUnique(list, result) {
  if (!result.ok) return result;
  if (list.includes(result.value)) return fail('duplicate');
  list.push(result.value);
  return { ok: true };
}

const ACTIONS = {
  focusStart({ minutes }) {
    const n = Number(minutes);
    if (!Number.isInteger(n) || n < 1 || n > 600) return fail('invalidMinutes');
    store.data.session = { endsAt: Date.now() + n * 60_000 };
    return { ok: true };
  },
  focusStop() {
    store.data.session = null;
    return { ok: true };
  },
  manualSet({ on }) {
    store.data.manual = on === true;
    return { ok: true };
  },
  appAdd({ name }) {
    return addUnique(store.data.apps, normalizeApp(name, [OWN_EXE]));
  },
  appRemove({ name }) {
    store.data.apps = store.data.apps.filter((a) => a !== name);
    return { ok: true };
  },
  siteAdd({ site }) {
    return addUnique(store.data.sites, normalizeSite(site));
  },
  siteRemove({ site }) {
    store.data.sites = store.data.sites.filter((s) => s !== site);
    return { ok: true };
  },
  scheduleAdd(input) {
    const v = validateSchedule(input);
    if (!v) return fail('invalidSchedule');
    store.data.schedules.push({ id: crypto.randomUUID(), enabled: true, ...v });
    return { ok: true };
  },
  scheduleRemove({ id }) {
    store.data.schedules = store.data.schedules.filter((s) => s.id !== id);
    return { ok: true };
  },
  scheduleToggle({ id }) {
    const s = store.data.schedules.find((x) => x.id === id);
    if (s) s.enabled = !s.enabled;
    return { ok: true };
  },
  localeSet({ locale }) {
    if (!SUPPORTED_LOCALES.includes(locale)) return fail('invalid');
    store.data.locale = locale;
    return { ok: true };
  },
  async relaunchAsAdmin() {
    // Release the lock first so the elevated copy does not exit as a duplicate.
    app.releaseSingleInstanceLock();
    try {
      await launchElevated(process.execPath, app.isPackaged ? [] : [app.getAppPath()]);
    } catch {
      app.requestSingleInstanceLock();
      return fail('elevationCancelled');
    }
    setTimeout(() => app.quit(), 100);
    return { ok: true };
  },
  async autostartSet({ enabled }) {
    if (!app.isPackaged) return fail('autostartDevOnly');
    await setAutostart(enabled === true, process.execPath);
    autostartEnabled = await isAutostartEnabled();
    return { ok: true };
  },
};

async function act(name, payload = {}) {
  const handler = Object.hasOwn(ACTIONS, name) ? ACTIONS[name] : null;
  if (!handler) return fail('invalid');
  let result;
  try {
    result = await handler(payload ?? {});
  } catch (err) {
    return fail('unknown', err.message);
  }
  if (result.ok) {
    store.save();
    await engine.refresh();
  }
  broadcast();
  return result;
}

// ---- Lifecycle ----------------------------------------------------------

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', openWindow);

  app.whenReady().then(async () => {
    store = new ConfigStore(path.join(app.getPath('userData'), 'config.json'));
    store.load();
    elevated = await isElevated();
    autostartEnabled = app.isPackaged && await isAutostartEnabled();

    engine = new Engine({ store, elevated });
    engine.on('change', broadcast);

    ipcMain.handle('state:get', () => getState());
    ipcMain.handle('action', (_e, name, payload) => act(name, payload));

    tray = new Tray(trayIcon('idle'));
    tray.on('click', openWindow);
    await engine.start();
    updateTray();

    if (!process.argv.includes('--hidden')) openWindow();
  });

  // Keep running in the tray when the window closes.
  app.on('window-all-closed', () => {});

  // Remove website blocks before exiting so the hosts file is never left dirty.
  app.on('before-quit', (event) => {
    if (quitting || !engine) return;
    event.preventDefault();
    quitting = true;
    engine.shutdown().finally(() => app.quit());
  });
}
