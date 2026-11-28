'use strict';

const { isScheduleActive } = require('./schedule');

/**
 * Decides whether blocking is on right now. Blocking is on when any source
 * asks for it: the manual switch, a running focus session, or a schedule.
 * @param {object} config
 * @param {number} now epoch milliseconds
 */
function computeStatus(config, now) {
  const reasons = [];
  if (config.manual) reasons.push('manual');

  const sessionActive = Boolean(config.session && config.session.endsAt > now);
  if (sessionActive) reasons.push('session');

  const date = new Date(now);
  if (config.schedules.some((s) => isScheduleActive(s, date))) reasons.push('schedule');

  return {
    active: reasons.length > 0,
    reasons,
    sessionEndsAt: sessionActive ? config.session.endsAt : null,
  };
}

module.exports = { computeStatus };
