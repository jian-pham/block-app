import { ok, type Result } from '../../shared/result.ts';
import type { Clock } from '../ports/clock.ts';
import type { ConfigStore } from './config-store.ts';

/** The two ways the user turns blocking on by hand: a timed session and the manual switch. */
export class FocusService {
  readonly #store: ConfigStore;
  readonly #clock: Clock;

  constructor(store: ConfigStore, clock: Clock) {
    this.#store = store;
    this.#clock = clock;
  }

  /** @param minutes already validated at the IPC boundary */
  startSession(minutes: number): Result {
    const endsAt = this.#clock.now() + minutes * 60_000;
    this.#store.update((c) => { c.session = { endsAt }; });
    return ok();
  }

  stopSession(): Result {
    this.#store.update((c) => { c.session = null; });
    return ok();
  }

  setManual(on: boolean): Result {
    this.#store.update((c) => { c.manual = on; });
    return ok();
  }

  /** Clears a session whose time is up. */
  expireSession(): void {
    const session = this.#store.current.session;
    if (session && session.endsAt <= this.#clock.now()) this.stopSession();
  }
}
