'use strict';

// Recurring weekly schedules. Days use JavaScript's Date#getDay(): 0 = Sunday.
// A schedule whose end is earlier than its start spans midnight, and belongs
// to the day it starts on (Mon 22:00-02:00 blocks until Tue 02:00).

function parseTime(hhmm) {
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(String(hhmm));
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

/** @returns {{days: number[], start: string, end: string} | null} */
function validateSchedule(input) {
  if (!input || !Array.isArray(input.days)) return null;
  const days = [...new Set(input.days.map(Number))]
    .filter((d) => Number.isInteger(d) && d >= 0 && d <= 6)
    .sort((a, b) => a - b);
  const start = parseTime(input.start);
  const end = parseTime(input.end);
  if (days.length === 0 || start === null || end === null || start === end) return null;
  return { days, start: input.start, end: input.end };
}

function isScheduleActive(schedule, date) {
  if (!schedule.enabled) return false;
  const start = parseTime(schedule.start);
  const end = parseTime(schedule.end);
  if (start === null || end === null || start === end) return false;

  const minutes = date.getHours() * 60 + date.getMinutes();
  const today = date.getDay();
  const yesterday = (today + 6) % 7;

  if (start < end) {
    return schedule.days.includes(today) && minutes >= start && minutes < end;
  }
  return (schedule.days.includes(today) && minutes >= start)
    || (schedule.days.includes(yesterday) && minutes < end);
}

module.exports = { validateSchedule, isScheduleActive };
