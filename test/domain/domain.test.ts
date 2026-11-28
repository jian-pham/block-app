import assert from 'node:assert/strict';
import { test } from 'node:test';
import { defaultConfig, sanitizeConfig } from '../../src/main/domain/config.ts';
import { normalizeApp, normalizeSite } from '../../src/main/domain/normalize.ts';
import { isScheduleActive } from '../../src/main/domain/schedule.ts';
import { computeStatus } from '../../src/main/domain/status.ts';
import type { Schedule } from '../../src/shared/model.ts';

// 2026-11-30 is a Monday.
const at = (dayOffset: number, hh: number, mm: number) => new Date(2026, 10, 30 + dayOffset, hh, mm);
const weekdays: Schedule = { id: 'w', enabled: true, days: [1, 2, 3, 4, 5], start: '09:00', end: '12:00' };

test('normalizeSite strips protocol, www, path, port and case', () => {
  assert.deepEqual(normalizeSite('https://www.Facebook.com/groups?x=1'), { ok: true, value: 'facebook.com' });
  assert.deepEqual(normalizeSite('youtube.com:443/shorts'), { ok: true, value: 'youtube.com' });
  assert.deepEqual(normalizeSite('  m.facebook.com  '), { ok: true, value: 'm.facebook.com' });
  for (const bad of ['', 'facebook', 'http://', 'a b.com', '-bad.com', 'localhost']) {
    assert.equal(normalizeSite(bad).ok, false, bad);
  }
});

test('normalizeApp accepts names and paths, refuses system processes', () => {
  assert.deepEqual(normalizeApp('Discord'), { ok: true, value: 'discord.exe' });
  assert.deepEqual(normalizeApp('"C:\\Program Files\\Steam\\steam.exe"'), { ok: true, value: 'steam.exe' });
  assert.deepEqual(normalizeApp('svchost'), { ok: false, error: 'protected' });
  assert.deepEqual(normalizeApp('x.exe', ['x.exe']), { ok: false, error: 'protected' });
  assert.deepEqual(normalizeApp(''), { ok: false, error: 'invalid' });
});

test('daytime schedule is active only inside its window on its days', () => {
  assert.equal(isScheduleActive(weekdays, at(0, 8, 59)), false);
  assert.equal(isScheduleActive(weekdays, at(0, 9, 0)), true);
  assert.equal(isScheduleActive(weekdays, at(0, 12, 0)), false);
  assert.equal(isScheduleActive(weekdays, at(5, 10, 0)), false); // Saturday
  assert.equal(isScheduleActive({ ...weekdays, enabled: false }, at(0, 10, 0)), false);
});

test('overnight schedule belongs to the day it starts on', () => {
  const night: Schedule = { id: 'n', enabled: true, days: [1], start: '22:00', end: '02:00' };
  assert.equal(isScheduleActive(night, at(0, 23, 0)), true); // Mon 23:00
  assert.equal(isScheduleActive(night, at(1, 1, 30)), true); // Tue 01:30
  assert.equal(isScheduleActive(night, at(1, 2, 0)), false);
  assert.equal(isScheduleActive(night, at(0, 1, 30)), false); // belongs to Sunday
});

test('computeStatus combines manual, session and schedule', () => {
  const now = at(0, 10, 0).getTime();
  const base = defaultConfig();
  assert.deepEqual(computeStatus(base, now), { active: false, reasons: [], sessionEndsAt: null });
  assert.deepEqual(
    computeStatus({ ...base, manual: true, session: { endsAt: now + 1 }, schedules: [weekdays] }, now),
    { active: true, reasons: ['manual', 'session', 'schedule'], sessionEndsAt: now + 1 },
  );
  assert.equal(computeStatus({ ...base, session: { endsAt: now } }, now).active, false);
});

test('sanitizeConfig keeps what is valid and defaults the rest', () => {
  const config = sanitizeConfig({
    locale: 'fr',
    apps: ['Discord', 'explorer.exe', 42, 'discord.exe'],
    sites: ['https://www.youtube.com/watch', 'nope'],
    schedules: [{ id: 'a', days: [1], start: '09:00', end: '10:00' }, { id: 'b', days: [] }],
    manual: 'yes',
    session: { endsAt: 'soon' },
  });
  assert.equal(config.locale, 'vi');
  assert.deepEqual(config.apps, ['discord.exe']); // 42 and the system process are dropped, the duplicate merged
  assert.deepEqual(config.sites, ['youtube.com']);
  assert.deepEqual(config.schedules, [{ id: 'a', enabled: true, days: [1], start: '09:00', end: '10:00' }]);
  assert.equal(config.manual, false);
  assert.equal(config.session, null);
  assert.deepEqual(sanitizeConfig(null), defaultConfig());
});
