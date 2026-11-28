import type { AppBlocker } from '../../ports/app-blocker.ts';
import { run } from '../exec.ts';

export interface ProcessInfo {
  name: string;
  pid: number;
}

/** Parses `tasklist /fo csv /nh` output. */
export function parseTasklistCsv(stdout: string): ProcessInfo[] {
  const result: ProcessInfo[] = [];
  for (const line of stdout.split(/\r?\n/)) {
    const m = /^"([^"]*)","(\d+)"/.exec(line);
    if (m) result.push({ name: m[1]!.toLowerCase(), pid: Number(m[2]) });
  }
  return result;
}

/** Lists processes with tasklist and kills blocked ones with taskkill; both ship with Windows. */
export class TasklistAppBlocker implements AppBlocker {
  async killBlocked(appNames: readonly string[]): Promise<void> {
    if (appNames.length === 0) return;
    const blocked = new Set(appNames);
    const targets = parseTasklistCsv(await run('tasklist', ['/fo', 'csv', '/nh']))
      .filter((p) => blocked.has(p.name) && p.pid !== process.pid);
    if (targets.length === 0) return;

    try {
      await run('taskkill', [...targets.flatMap((p) => ['/pid', String(p.pid)]), '/f']);
    } catch {
      // Some processes may already have exited or be protected; the next tick retries.
    }
  }
}
