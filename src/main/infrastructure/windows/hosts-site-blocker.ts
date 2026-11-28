import type { SiteBlocker } from '../../ports/site-blocker.ts';
import { errorMessage } from '../exec.ts';
import { ConnectionCutoff, resolveIps } from './connection-cutoff.ts';
import { applyHosts } from './hosts-file.ts';

/**
 * Blocks websites through the hosts file, and cuts the browser's existing
 * connections when a new block starts. Needs administrator rights.
 */
export class HostsSiteBlocker implements SiteBlocker {
  readonly #cutoff = new ConnectionCutoff();
  #appliedKey: string | null = null; // the domain list currently in the hosts file
  #lastError: string | null = null;

  get lastError(): string | null {
    return this.#lastError;
  }

  async sync(domains: readonly string[]): Promise<void> {
    const key = JSON.stringify(domains);
    if (key === this.#appliedKey) {
      await this.#cutoff.tick();
      return;
    }

    // Collect IPs first: applyHosts flushes the DNS cache, which holds the
    // exact addresses the browser is connected to.
    const ips = domains.length > 0 ? await resolveIps(domains) : [];
    try {
      await applyHosts(domains);
    } catch (err) {
      this.#lastError = errorMessage(err);
      return;
    }
    this.#appliedKey = key;
    this.#lastError = null;

    if (domains.length > 0) await this.#cutoff.start(ips);
    else await this.#cutoff.stop();
  }

  async reset(): Promise<void> {
    try {
      await applyHosts([]);
      this.#appliedKey = JSON.stringify([]);
    } catch (err) {
      this.#lastError = errorMessage(err);
    }
    await this.#cutoff.reset();
  }
}
