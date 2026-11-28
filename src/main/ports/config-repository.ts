import type { Config } from '../../shared/model.ts';

/** Where the config lives between runs. */
export interface ConfigRepository {
  /** Returns a usable config; falls back to defaults when nothing valid is stored. */
  load(): Config;
  save(config: Readonly<Config>): void;
}
