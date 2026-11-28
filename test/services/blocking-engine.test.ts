import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BlockingEngine } from '../../src/main/services/blocking-engine.ts';
import { FocusService } from '../../src/main/services/focus-service.ts';
import { FakeAppBlocker, FakeClock, FakeSiteBlocker, storeWith } from '../helpers/fakes.ts';

function setup(initial = {}) {
  const clock = new FakeClock();
  const { store } = storeWith({ sites: ['facebook.com'], apps: ['discord.exe'], ...initial });
  const focus = new FocusService(store, clock);
  const sites = new FakeSiteBlocker();
  const apps = new FakeAppBlocker();
  const engine = new BlockingEngine({ store, focus, clock, sites, apps });
  return { clock, store, focus, sites, apps, engine };
}

test('nothing is blocked when no source asks for it', async () => {
  const { engine, sites, apps } = setup();
  await engine.refresh();
  assert.equal(engine.status.active, false);
  assert.deepEqual(sites.blocked, []);
  assert.equal(apps.kills.length, 0);
});

test('a focus session blocks sites and apps until it expires', async () => {
  const { engine, focus, clock, sites, apps, store } = setup();

  focus.startSession(25);
  await engine.refresh();
  assert.deepEqual(engine.status.reasons, ['session']);
  assert.deepEqual(sites.blocked, ['facebook.com']);
  assert.deepEqual(apps.kills.at(-1), ['discord.exe']);

  clock.advanceMinutes(25);
  await engine.refresh();
  assert.equal(engine.status.active, false);
  assert.deepEqual(sites.blocked, []);
  assert.equal(store.current.session, null, 'the expired session is cleared from the config');
});

test('the manual switch and a schedule both turn blocking on', async () => {
  const { engine, focus } = setup({
    schedules: [{ id: 's1', enabled: true, days: [1], start: '09:00', end: '12:00' }],
  });
  focus.setManual(true);
  await engine.refresh();
  assert.deepEqual(engine.status.reasons, ['manual', 'schedule']);
});

test('start and stop reset the site blocker; changes notify listeners once', async () => {
  const { engine, focus, sites } = setup();
  let changes = 0;
  engine.onChange(() => { changes += 1; });

  await engine.start();
  focus.startSession(5);
  await engine.refresh();
  await engine.refresh(); // nothing changed
  await engine.stop();

  assert.equal(sites.resets, 2);
  assert.equal(changes, 2); // initial status, then the session starting
});
