import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ActionController } from '../../src/main/ipc/action-controller.ts';
import { BlocklistService } from '../../src/main/services/blocklist-service.ts';
import { FocusService } from '../../src/main/services/focus-service.ts';
import { ScheduleService } from '../../src/main/services/schedule-service.ts';
import { SettingsService } from '../../src/main/services/settings-service.ts';
import { ok } from '../../src/shared/result.ts';
import { FakeAutostart, FakeClock, storeWith } from '../helpers/fakes.ts';

function setup() {
  const { store } = storeWith();
  const controller = new ActionController({
    focus: new FocusService(store, new FakeClock()),
    blocklist: new BlocklistService(store, []),
    schedules: new ScheduleService(store, () => 'id-1'),
    settings: new SettingsService(store, new FakeAutostart()),
    relaunchAsAdmin: async () => { throw new Error('boom'); },
  });
  return { controller, store };
}

test('unknown actions and garbage payloads are rejected before reaching a service', async () => {
  const { controller, store } = setup();
  assert.deepEqual(await controller.handle('dropDatabase', {}), { ok: false, error: 'invalid' });
  assert.deepEqual(await controller.handle(42, {}), { ok: false, error: 'invalid' });
  assert.deepEqual(await controller.handle('appAdd', { name: 7 }), { ok: false, error: 'invalid' });
  assert.deepEqual(await controller.handle('localeSet', { locale: 'fr' }), { ok: false, error: 'invalid' });
  assert.deepEqual(store.current.apps, []);
});

test('each action maps its schema failure to a specific error', async () => {
  const { controller } = setup();
  assert.deepEqual(await controller.handle('focusStart', { minutes: 0 }), { ok: false, error: 'invalidMinutes' });
  assert.deepEqual(await controller.handle('focusStart', { minutes: 601 }), { ok: false, error: 'invalidMinutes' });
  assert.deepEqual(await controller.handle('scheduleAdd', { days: [], start: '09:00', end: '10:00' }),
    { ok: false, error: 'invalidSchedule' });
  assert.deepEqual(await controller.handle('scheduleAdd', { days: [1], start: '09:00', end: '09:00' }),
    { ok: false, error: 'invalidSchedule' });
});

test('valid actions reach the service with the cleaned payload', async () => {
  const { controller, store } = setup();
  assert.deepEqual(await controller.handle('scheduleAdd', { days: [3, 1, 1], start: '22:00', end: '02:00' }), ok());
  assert.deepEqual(store.current.schedules[0]?.days, [1, 3]);
  assert.deepEqual(await controller.handle('focusStop', undefined), ok());
});

test('a service that throws becomes an "unknown" result', async () => {
  const { controller } = setup();
  assert.deepEqual(await controller.handle('relaunchAsAdmin', undefined),
    { ok: false, error: 'unknown', message: 'boom' });
});
