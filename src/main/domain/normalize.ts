// Turns what the user typed into the canonical form stored in the block lists.

import { fail, ok, type Result } from '../../shared/result.ts';

const DOMAIN_RE = /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;
const EXE_RE = /^[a-z0-9 _.()+-]+\.exe$/;

// Killing any of these would break Windows or lock the user out of fixing it.
const PROTECTED_PROCESSES: ReadonlySet<string> = new Set([
  'system', 'smss.exe', 'csrss.exe', 'wininit.exe', 'winlogon.exe',
  'services.exe', 'lsass.exe', 'svchost.exe', 'explorer.exe', 'dwm.exe',
  'taskmgr.exe', 'conhost.exe', 'fontdrvhost.exe', 'sihost.exe',
  'ctfmon.exe', 'runtimebroker.exe', 'searchhost.exe', 'startmenuexperiencehost.exe',
]);

/** "https://www.Facebook.com/groups?x=1" -> "facebook.com" */
export function normalizeSite(input: string): Result<string> {
  const host = input.trim().toLowerCase()
    .replace(/^[a-z][a-z0-9+.-]*:\/\//, '')
    .split(/[/?#]/)[0]!
    .replace(/:\d+$/, '')
    .replace(/\.$/, '')
    .replace(/^www\./, '');
  return DOMAIN_RE.test(host) ? ok(host) : fail('invalid');
}

/** "C:\\Apps\\Discord.exe" or "discord" -> "discord.exe" */
export function normalizeApp(input: string, extraProtected: readonly string[] = []): Result<string> {
  let name = input.trim().toLowerCase().replace(/^"|"$/g, '');
  name = name.split(/[\\/]/).pop() ?? '';
  if (name && !name.endsWith('.exe')) name += '.exe';
  if (!EXE_RE.test(name)) return fail('invalid');
  if (PROTECTED_PROCESSES.has(name) || extraProtected.includes(name)) return fail('protected');
  return ok(name);
}
