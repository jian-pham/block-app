// The one place the app starts Windows command-line tools.

import { execFile } from 'node:child_process';

/** Runs a program without a console window. Resolves with stdout; rejects on a non-zero exit. */
export function run(command: string, args: readonly string[]): Promise<string> {
  return new Promise((resolve, reject) => {
    execFile(command, args, { windowsHide: true, maxBuffer: 16 * 1024 * 1024 }, (err, stdout) => {
      if (err) reject(err);
      else resolve(stdout);
    });
  });
}

export function runPowerShell(script: string): Promise<string> {
  return run('powershell', ['-NoProfile', '-NonInteractive', '-Command', script]);
}

/** Quotes a value as a PowerShell single-quoted literal. */
export function psQuote(value: string): string {
  return `'${value.replace(/'/g, "''")}'`;
}

export function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}
