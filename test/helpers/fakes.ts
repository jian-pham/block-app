// In-memory stand-ins for the ports, so services can be tested without
// Windows, administrator rights or real time passing.

import type { Config } from '../../src/shared/model.ts';
import { defaultConfig } from '../../src/main/domain/config.ts';
import type { AppBlocker } from '../../src/main/ports/app-blocker.ts';
import type { Autostart } from '../../src/main/ports/autostart.ts';
import type { Clock } from '../../src/main/ports/clock.ts';
import type { ConfigRepository } from '../../src/main/ports/config-repository.ts';
import type { SiteBlocker } from '../../src/main/ports/site-blocker.ts';
import { ConfigStore } from '../../src/main/services/config-store.ts';

export class FakeClock implements Clock {
  time: number;
  constructor(time = new Date(2026, 10, 30, 10, 0).getTime()) { // a Monday, 10:00
    this.time = time;
  }
  now(): number {
    return this.time;
  }
  advanceMinutes(minutes: number): void {
    this.time += minutes * 60_000;
  }
}

export class MemoryConfigRepository implements ConfigRepository {
  saves = 0;
  #config: Config;
  constructor(initial: Partial<Config> = {}) {
    this.#config = { ...defaultConfig(), ...initial };
  }
  load(): Config {
    return structuredClone(this.#config);
  }
  save(config: Readonly<Config>): void {
    this.saves += 1;
    this.#config = structuredClone(config);
  }
}

export class FakeSiteBlocker implements SiteBlocker {
  lastError: string | null = null;
  readonly synced: string[][] = [];
  resets = 0;
  get blocked(): readonly string[] | undefined {
    return this.synced.at(-1);
  }
  async sync(domains: readonly string[]): Promise<void> {
    this.synced.push([...domains]);
  }
  async reset(): Promise<void> {
    this.resets += 1;
  }
}

export class FakeAppBlocker implements AppBlocker {
  readonly kills: string[][] = [];
  async killBlocked(appNames: readonly string[]): Promise<void> {
    this.kills.push([...appNames]);
  }
}

export class FakeAutostart implements Autostart {
  readonly available: boolean;
  enabled = false;
  constructor(available = true) {
    this.available = available;
  }
  async isEnabled(): Promise<boolean> {
    return this.enabled;
  }
  async setEnabled(enabled: boolean): Promise<void> {
    this.enabled = enabled;
  }
}

export function storeWith(initial: Partial<Config> = {}): { store: ConfigStore; repository: MemoryConfigRepository } {
  const repository = new MemoryConfigRepository(initial);
  return { store: new ConfigStore(repository), repository };
}
