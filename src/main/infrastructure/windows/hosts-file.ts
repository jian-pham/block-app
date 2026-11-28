// The Windows hosts file. The app owns only the lines between its two
// markers and never touches anything else in the file.

import fs from 'node:fs/promises';
import path from 'node:path';
import { run } from '../exec.ts';

export const MARK_START = '# >>> block-app start (managed automatically, do not edit)';
export const MARK_END = '# <<< block-app end';

export const HOSTS_PATH = path.join(
  process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'drivers', 'etc', 'hosts',
);

/** Adds the www. variant of every domain. */
export function expandDomains(domains: readonly string[]): string[] {
  const out = new Set<string>();
  for (const d of domains) {
    out.add(d);
    if (!d.startsWith('www.')) out.add(`www.${d}`);
  }
  return [...out];
}

/** Removes every complete marker block. An unmatched start marker is left alone. */
function stripBlock(text: string): string[] {
  let lines = text.split(/\r?\n/);
  for (;;) {
    const start = lines.findIndex((l) => l.trim() === MARK_START);
    if (start === -1) break;
    const end = lines.findIndex((l, i) => i > start && l.trim() === MARK_END);
    if (end === -1) break;
    lines = [...lines.slice(0, start), ...lines.slice(end + 1)];
  }
  while (lines.length > 0 && lines.at(-1)!.trim() === '') lines.pop();
  return lines;
}

/** Returns the full new hosts text with the given domains blocked. */
export function renderHosts(original: string, domains: readonly string[]): string {
  const base = stripBlock(original);
  if (domains.length === 0) return `${base.join('\r\n')}\r\n`;

  const entries = expandDomains(domains).flatMap((h) => [`0.0.0.0 ${h}`, `:: ${h}`]);
  return `${[...base, '', MARK_START, ...entries, MARK_END].join('\r\n')}\r\n`;
}

/**
 * Writes the hosts file if its content changes, then flushes the DNS cache.
 * Needs administrator rights. Returns whether the file changed.
 */
export async function applyHosts(domains: readonly string[], hostsPath = HOSTS_PATH): Promise<boolean> {
  const original = await fs.readFile(hostsPath, 'utf8');
  const next = renderHosts(original, domains);
  if (next === original) return false;
  await fs.writeFile(hostsPath, next, 'utf8');
  await run('ipconfig', ['/flushdns']).catch(() => {});
  return true;
}
