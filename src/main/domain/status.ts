import type { BlockReason, BlockStatus, Config } from '../../shared/model.ts';
import { isScheduleActive } from './schedule.ts';

/**
 * Blocking is on when any source asks for it: the manual switch, a running
 * focus session, or a schedule.
 */
export function computeStatus(config: Readonly<Config>, now: number): BlockStatus {
  const reasons: BlockReason[] = [];
  if (config.manual) reasons.push('manual');

  const sessionEndsAt = config.session && config.session.endsAt > now ? config.session.endsAt : null;
  if (sessionEndsAt !== null) reasons.push('session');

  const date = new Date(now);
  if (config.schedules.some((s) => isScheduleActive(s, date))) reasons.push('schedule');

  return { active: reasons.length > 0, reasons, sessionEndsAt };
}
