import fs from 'node:fs';
import type { Config } from '../../shared/model.ts';
import { defaultConfig, sanitizeConfig } from '../domain/config.ts';
import type { ConfigRepository } from '../ports/config-repository.ts';

/** Stores the config as a JSON file (in the user's AppData folder). */
export class JsonConfigRepository implements ConfigRepository {
  readonly #filePath: string;

  constructor(filePath: string) {
    this.#filePath = filePath;
  }

  load(): Config {
    let text: string;
    try {
      text = fs.readFileSync(this.#filePath, 'utf8');
    } catch {
      return defaultConfig(); // first run
    }
    try {
      return sanitizeConfig(JSON.parse(text));
    } catch {
      // Not JSON at all: keep the broken file for inspection instead of overwriting it.
      fs.renameSync(this.#filePath, `${this.#filePath}.corrupt-${Date.now()}`);
      return defaultConfig();
    }
  }

  /** Writes to a temp file first so a crash mid-write cannot leave half a file. */
  save(config: Readonly<Config>): void {
    const tmp = `${this.#filePath}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(config, null, 2), 'utf8');
    fs.renameSync(tmp, this.#filePath);
  }
}
