'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { isScheduleActive, validateSchedule } = require('../src/main/schedule');
const { computeStatus } = require('../src/main/status');

// 2026-11-30 is a Monday.
const at = (day, hh, mm) => new Date(2026, 10, 30 + day, hh, mm);
const weekdays = { enabled: true, days: [1, 2, 3, 4, 5], start: '09:00', end: '12:00' };

test('daytime schedule is active only inside its window on its days', () => {
  assert.equal(isScheduleActive(weekdays, at(0, 8, 59)), false);
  assert.equal(isScheduleActive(weekdays, at(0, 9, 0)), true);
  assert.equal(isScheduleActive(weekdays, at(0, 11, 59)), true);
  assert.equal(isScheduleActive(weekdays, at(0, 12, 0)), false);
  assert.equal(isScheduleActive(weekdays, at(5, 10, 0)), false); // Saturday
});

test('overnight schedule belongs to the day it starts on', () => {
  const night = { enabled: true, days: [1], start: '22:00', end: '02:00' };
  assert.equal(isScheduleActive(night, at(0, 23, 0)), true); // Mon 23:00
  assert.equal(isScheduleActive(night, at(1, 1, 30)), true); // Tue 01:30
  assert.equal(isScheduleActive(night, at(1, 2, 0)), false);
  assert.equal(isScheduleActive(night, at(0, 1, 30)), false); // Mon 01:30 belongs to Sunday
});

test('disabled schedules never block', () => {
  assert.equal(isScheduleActive({ ...weekdays, enabled: false }, at(0, 10, 0)), false);
});

test('validateSchedule rejects empty days and equal times', () => {
  assert.equal(validateSchedule({ days: [], start: '09:00', end: '10:00' }), null);
  assert.equal(validateSchedule({ days: [1], start: '09:00', end: '09:00' }), null);
  assert.equal(validateSchedule({ days: [1], start: '9:00', end: '10:00' }), null);
  assert.deepEqual(validateSchedule({ days: [3, 1, 1, 9], start: '09:00', end: '10:00' }),
    { days: [1, 3], start: '09:00', end: '10:00' });
});

test('computeStatus combines manual, session and schedule', () => {
  const now = at(0, 10, 0).getTime();
  const base = { manual: false, session: null, schedules: [] };
  assert.deepEqual(computeStatus(base, now), { active: false, reasons: [], sessionEndsAt: null });

  const all = { manual: true, session: { endsAt: now + 60_000 }, schedules: [weekdays] };
  assert.deepEqual(computeStatus(all, now),
    { active: true, reasons: ['manual', 'session', 'schedule'], sessionEndsAt: now + 60_000 });

  const expired = { ...base, session: { endsAt: now - 1 } };
  assert.equal(computeStatus(expired, now).active, false);
});
