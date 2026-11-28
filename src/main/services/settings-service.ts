import type { Locale } from '../../shared/model.ts';
import { fail, ok, type Result } from '../../shared/result.ts';
import type { Autostart } from '../ports/autostart.ts';
import type { ConfigStore } from './config-store.ts';

export class SettingsService {
  readonly #store: ConfigStore;
  readonly #autostart: Autostart;
  #autostartEnabled = false;

  constructor(store: ConfigStore, autostart: Autostart) {
    this.#store = store;
    this.#autostart = autostart;
  }

  /** Reads the current autostart state once at startup. */
  async init(): Promise<void> {
    if (this.#autostart.available) this.#autostartEnabled = await this.#autostart.isEnabled();
  }

  get autostart(): { available: boolean; enabled: boolean } {
    return { available: this.#autostart.available, enabled: this.#autostartEnabled };
  }

  setLocale(locale: Locale): Result {
    this.#store.update((c) => { c.locale = locale; });
    return ok();
  }

  async setAutostart(enabled: boolean): Promise<Result> {
    if (!this.#autostart.available) return fail('autostartDevOnly');
    await this.#autostart.setEnabled(enabled);
    this.#autostartEnabled = await this.#autostart.isEnabled();
    return ok();
  }
}
