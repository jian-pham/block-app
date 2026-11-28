import type { BlockStatus } from '../../shared/model.ts';
import { computeStatus } from '../domain/status.ts';
import type { AppBlocker } from '../ports/app-blocker.ts';
import type { Clock } from '../ports/clock.ts';
import type { SiteBlocker } from '../ports/site-blocker.ts';
import type { ConfigStore } from './config-store.ts';
import type { FocusService } from './focus-service.ts';

export interface BlockingEngineDeps {
  store: ConfigStore;
  focus: FocusService;
  apps: AppBlocker;
  sites: SiteBlocker;
  clock: Clock;
  tickMs?: number;
}

/**
 * The blocking loop. On every tick it works out whether blocking is on and
 * tells the blockers what to block. It knows nothing about Windows.
 */
export class BlockingEngine {
  readonly #deps: Required<BlockingEngineDeps>;
  readonly #listeners = new Set<() => void>();
  #status: BlockStatus;
  #timer: ReturnType<typeof setInterval> | undefined;
  #running = false;
  #pending = false;
  #lastSnapshot = '';

  constructor(deps: BlockingEngineDeps) {
    this.#deps = { tickMs: 2000, ...deps };
    this.#status = computeStatus(deps.store.current, deps.clock.now());
  }

  get status(): BlockStatus {
    return this.#status;
  }

  get siteBlockError(): string | null {
    return this.#deps.sites.lastError;
  }

  /** Called whenever the status or a blocker error changes. Returns an unsubscribe function. */
  onChange(listener: () => void): () => void {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  async start(): Promise<void> {
    await this.#deps.sites.reset();
    this.#timer = setInterval(() => void this.refresh(), this.#deps.tickMs);
    await this.refresh();
  }

  async stop(): Promise<void> {
    clearInterval(this.#timer);
    await this.#deps.sites.reset();
  }

  /** Runs a tick now. Calls made during a tick are merged into one more tick. */
  async refresh(): Promise<void> {
    if (this.#running) {
      this.#pending = true;
      return;
    }
    this.#running = true;
    try {
      do {
        this.#pending = false;
        await this.#tick();
      } while (this.#pending);
    } finally {
      this.#running = false;
    }
  }

  async #tick(): Promise<void> {
    const { store, focus, apps, sites, clock } = this.#deps;
    focus.expireSession();

    const config = store.current;
    this.#status = computeStatus(config, clock.now());
    await sites.sync(this.#status.active ? config.sites : []);

    if (this.#status.active && config.apps.length > 0) {
      try {
        await apps.killBlocked(config.apps);
      } catch (err) {
        console.error('[engine] app blocking failed:', err);
      }
    }

    const snapshot = JSON.stringify([this.#status, sites.lastError]);
    if (snapshot !== this.#lastSnapshot) {
      this.#lastSnapshot = snapshot;
      for (const listener of this.#listeners) listener();
    }
  }
}
