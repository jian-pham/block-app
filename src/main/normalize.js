'use strict';

// Pure input normalisation for the block lists. No Electron imports, so it
// can be unit tested with plain Node.

const DOMAIN_RE = /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;
const EXE_RE = /^[a-z0-9 _.()+-]+\.exe$/;

// Killing any of these would break Windows or lock the user out of fixing it.
const PROTECTED_PROCESSES = new Set([
  'system', 'smss.exe', 'csrss.exe', 'wininit.exe', 'winlogon.exe',
  'services.exe', 'lsass.exe', 'svchost.exe', 'explorer.exe', 'dwm.exe',
  'taskmgr.exe', 'conhost.exe', 'fontdrvhost.exe', 'sihost.exe',
  'ctfmon.exe', 'runtimebroker.exe', 'searchhost.exe', 'startmenuexperiencehost.exe',
]);

/**
 * Turns "https://www.Facebook.com/groups?x=1" into "facebook.com".
 * @returns {{ok: true, value: string} | {ok: false, error: 'invalid'}}
 */
function normalizeSite(input) {
  let s = String(input ?? '').trim().toLowerCase();
  s = s.replace(/^[a-z][a-z0-9+.-]*:\/\//, '');
  s = s.split(/[/?#]/)[0];
  s = s.replace(/:\d+$/, '').replace(/\.$/, '').replace(/^www\./, '');
  return DOMAIN_RE.test(s) ? { ok: true, value: s } : { ok: false, error: 'invalid' };
}

/**
 * Turns "C:\\Apps\\Discord.exe" or "discord" into "discord.exe".
 * @param {string} input
 * @param {string[]} extraProtected names that must never be blocked (e.g. this app's own exe)
 * @returns {{ok: true, value: string} | {ok: false, error: 'invalid' | 'protected'}}
 */
function normalizeApp(input, extraProtected = []) {
  let s = String(input ?? '').trim().toLowerCase().replace(/^"|"$/g, '');
  s = s.split(/[\\/]/).pop();
  if (s && !s.endsWith('.exe')) s += '.exe';
  if (!EXE_RE.test(s)) return { ok: false, error: 'invalid' };
  if (PROTECTED_PROCESSES.has(s) || extraProtected.includes(s)) {
    return { ok: false, error: 'protected' };
  }
  return { ok: true, value: s };
}

module.exports = { normalizeSite, normalizeApp };
