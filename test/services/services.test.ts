import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BlocklistService } from '../../src/main/services/blocklist-service.ts';
import { ScheduleService } from '../../src/main/services/schedule-service.ts';
import { SettingsService } from '../../src/main/services/settings-service.ts';
import { FakeAutostart, storeWith } from '../helpers/fakes.ts';

test('BlocklistService normalizes, rejects duplicates and protected apps, and persists', () => {
  const { store, repository } = storeWith();
  const blocklist = new BlocklistService(store, ['block app.exe']);

  assert.deepEqual(blocklist.addSite('https://www.Facebook.com/x'), { ok: true, value: undefined });
  assert.deepEqual(blocklist.addSite('facebook.com'), { ok: false, error: 'duplicate' });
  assert.deepEqual(blocklist.addApp('explorer'), { ok: false, error: 'protected' });
  assert.deepEqual(blocklist.addApp('Block App.exe'), { ok: false, error: 'protected' });
  assert.equal(blocklist.addApp('Discord').ok, true);

  assert.deepEqual(store.current.sites, ['facebook.com']);
  assert.deepEqual(store.current.apps, ['discord.exe']);
  assert.equal(repository.saves, 2, 'only successful changes are saved');

  blocklist.removeSite('facebook.com');
  assert.deepEqual(store.current.sites, []);
});

test('ScheduleService adds with a new id, toggles and removes', () => {
  const { store } = storeWith();
  const schedules = new ScheduleService(store, () => 'id-1');

  schedules.add({ days: [1, 2], start: '09:00', end: '12:00' });
  assert.deepEqual(store.current.schedules, [
    { id: 'id-1', enabled: true, days: [1, 2], start: '09:00', end: '12:00' },
  ]);
  schedules.toggle('id-1');
  assert.equal(store.current.schedules[0]?.enabled, false);
  schedules.remove('id-1');
  assert.deepEqual(store.current.schedules, []);
});

test('SettingsService refuses autostart where it is unavailable', async () => {
  const { store } = storeWith();
  const dev = new SettingsService(store, new FakeAutostart(false));
  assert.deepEqual(await dev.setAutostart(true), { ok: false, error: 'autostartDevOnly' });

  const installed = new SettingsService(store, new FakeAutostart(true));
  await installed.init();
  assert.equal((await installed.setAutostart(true)).ok, true);
  assert.deepEqual(installed.autostart, { available: true, enabled: true });
});
