import { fail, ok, type Result } from '../../shared/result.ts';
import { normalizeApp, normalizeSite } from '../domain/normalize.ts';
import type { ConfigStore } from './config-store.ts';

type ListName = 'apps' | 'sites';

/** The lists of blocked apps and websites. */
export class BlocklistService {
  readonly #store: ConfigStore;
  readonly #protectedApps: readonly string[];

  /** @param protectedApps extra app names that must never be blocked, such as this app's own exe */
  constructor(store: ConfigStore, protectedApps: readonly string[]) {
    this.#store = store;
    this.#protectedApps = protectedApps;
  }

  addApp(input: string): Result {
    return this.#add('apps', normalizeApp(input, this.#protectedApps));
  }

  removeApp(name: string): Result {
    return this.#remove('apps', name);
  }

  addSite(input: string): Result {
    return this.#add('sites', normalizeSite(input));
  }

  removeSite(site: string): Result {
    return this.#remove('sites', site);
  }

  #add(list: ListName, normalized: Result<string>): Result {
    if (!normalized.ok) return normalized;
    const value = normalized.value;
    if (this.#store.current[list].includes(value)) return fail('duplicate');
    this.#store.update((c) => { c[list].push(value); });
    return ok();
  }

  #remove(list: ListName, value: string): Result {
    this.#store.update((c) => { c[list] = c[list].filter((v) => v !== value); });
    return ok();
  }
}
