import type { Config } from '../../shared/model.ts';
import type { ConfigRepository } from '../ports/config-repository.ts';

/**
 * The single in-memory copy of the config. Services change it only through
 * `update`, which also persists it.
 */
export class ConfigStore {
  readonly #repository: ConfigRepository;
  #config: Config;

  constructor(repository: ConfigRepository) {
    this.#repository = repository;
    this.#config = repository.load();
  }

  get current(): Readonly<Config> {
    return this.#config;
  }

  update(mutate: (config: Config) => void): void {
    mutate(this.#config);
    this.#repository.save(this.#config);
  }
}
