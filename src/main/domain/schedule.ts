import type { Schedule } from '../../shared/model.ts';

const toMinutes = (hhmm: string): number => {
  const [h = 0, m = 0] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

/** Whether a (valid) schedule covers the given moment. See scheduleSchema for the midnight rule. */
export function isScheduleActive(schedule: Schedule, date: Date): boolean {
  if (!schedule.enabled) return false;
  const start = toMinutes(schedule.start);
  const end = toMinutes(schedule.end);
  const minutes = date.getHours() * 60 + date.getMinutes();
  const today = date.getDay();
  const yesterday = (today + 6) % 7;

  if (start < end) {
    return schedule.days.includes(today) && minutes >= start && minutes < end;
  }
  return (schedule.days.includes(today) && minutes >= start)
    || (schedule.days.includes(yesterday) && minutes < end);
}
