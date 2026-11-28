import type { Elevation } from '../../ports/elevation.ts';
import { psQuote, run, runPowerShell } from '../exec.ts';

export class WindowsElevation implements Elevation {
  readonly #exePath: string;
  readonly #args: readonly string[];

  /** @param args the command-line arguments the elevated copy is started with */
  constructor(exePath: string, args: readonly string[]) {
    this.#exePath = exePath;
    this.#args = args;
  }

  /** `net session` only succeeds in an elevated process. */
  async isElevated(): Promise<boolean> {
    try {
      await run('net', ['session']);
      return true;
    } catch {
      return false;
    }
  }

  /** Start-Process -Verb RunAs shows the UAC prompt and fails if the user declines. */
  async launchElevatedCopy(): Promise<void> {
    const argList = this.#args.map((a) => `"${a}"`).join(' ');
    let command = `Start-Process -FilePath ${psQuote(this.#exePath)} -Verb RunAs -ErrorAction Stop`;
    if (argList) command += ` -ArgumentList ${psQuote(argList)}`;
    await runPowerShell(command);
  }
}
