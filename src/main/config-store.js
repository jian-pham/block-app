'use strict';

// Local JSON config. There is no server: everything lives in the user's
// AppData folder.

const fs = require('node:fs');
const { normalizeSite, normalizeApp } = require('./normalize');
const { validateSchedule } = require('./schedule');

const SUPPORTED_LOCALES = ['vi', 'en'];

function defaults() {
  return {
    version: 1,
    locale: 'vi',
    apps: [],
    sites: [],
    schedules: [],
    manual: false,
    session: null,
  };
}

/** Drops anything malformed so a hand-edited file cannot crash the app. */
function sanitize(raw) {
  const cfg = defaults();
  if (!raw || typeof raw !== 'object') return cfg;

  if (SUPPORTED_LOCALES.includes(raw.locale)) cfg.locale = raw.locale;
  cfg.manual = raw.manual === true;

  const uniq = (arr, fn) => [...new Set((Array.isArray(arr) ? arr : [])
    .filter((x) => typeof x === 'string')
    .map((x) => fn(x)).filter((r) => r.ok).map((r) => r.value))];
  cfg.apps = uniq(raw.apps, (x) => normalizeApp(x));
  cfg.sites = uniq(raw.sites, normalizeSite);

  cfg.schedules = (Array.isArray(raw.schedules) ? raw.schedules : [])
    .map((s) => {
      const v = validateSchedule(s);
      return v && typeof s.id === 'string' ? { id: s.id, enabled: s.enabled !== false, ...v } : null;
    })
    .filter(Boolean);

  if (raw.session && Number.isFinite(raw.session.endsAt)) {
    cfg.session = { endsAt: raw.session.endsAt };
  }
  return cfg;
}

class ConfigStore {
  constructor(filePath) {
    this.filePath = filePath;
    this.data = defaults();
  }

  load() {
    try {
      this.data = sanitize(JSON.parse(fs.readFileSync(this.filePath, 'utf8')));
    } catch (err) {
      if (err.code !== 'ENOENT') {
        // Keep the broken file for inspection instead of silently overwriting it.
        try { fs.renameSync(this.filePath, `${this.filePath}.corrupt-${Date.now()}`); } catch { /* ignore */ }
      }
      this.data = defaults();
    }
    return this.data;
  }

  save() {
    const tmp = `${this.filePath}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(this.data, null, 2), 'utf8');
    fs.renameSync(tmp, this.filePath);
  }
}

module.exports = { ConfigStore, sanitize, defaults, SUPPORTED_LOCALES };
