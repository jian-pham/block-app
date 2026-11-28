/** Stops websites from loading. */
export interface SiteBlocker {
  /**
   * Called on every tick with the domains that must be blocked right now
   * (empty when blocking is off). Must be cheap when nothing changed.
   * Must not throw: failures are reported through `lastError`.
   */
  sync(domains: readonly string[]): Promise<void>;

  /** Removes every block, including leftovers from a crash. Called on start and on quit. */
  reset(): Promise<void>;

  /** The last failure, shown to the user; null when the last sync worked. */
  readonly lastError: string | null;
}
