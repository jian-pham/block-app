'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { ConfigStore, sanitize, defaults } = require('../src/main/config-store');

test('sanitize drops malformed entries', () => {
  const cfg = sanitize({
    locale: 'fr',
    apps: ['Discord', 'explorer.exe', 42, 'discord.exe'],
    sites: ['https://www.youtube.com/watch', 'nope'],
    schedules: [{ id: 'a', days: [1], start: '09:00', end: '10:00' }, { id: 'b', days: [] }],
    manual: 'yes',
    session: { endsAt: 'soon' },
  });
  assert.equal(cfg.locale, 'vi');
  assert.deepEqual(cfg.apps, ['discord.exe']);
  assert.deepEqual(cfg.sites, ['youtube.com']);
  assert.deepEqual(cfg.schedules, [{ id: 'a', enabled: true, days: [1], start: '09:00', end: '10:00' }]);
  assert.equal(cfg.manual, false);
  assert.equal(cfg.session, null);
});

test('ConfigStore round-trips and sets aside a corrupt file', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'block-app-'));
  const file = path.join(dir, 'config.json');

  const store = new ConfigStore(file);
  assert.deepEqual(store.load(), defaults());
  store.data.sites.push('reddit.com');
  store.save();
  assert.deepEqual(new ConfigStore(file).load().sites, ['reddit.com']);

  fs.writeFileSync(file, '{ not json');
  assert.deepEqual(new ConfigStore(file).load(), defaults());
  assert.ok(fs.readdirSync(dir).some((f) => f.startsWith('config.json.corrupt-')));
});
