import type { SiteBlocker } from '../ports/site-blocker.ts';

/**
 * Used when the app runs without administrator rights: website blocking is
 * impossible, and the UI already says so, so this blocker does nothing.
 */
export class DisabledSiteBlocker implements SiteBlocker {
  readonly lastError = null;

  async sync(): Promise<void> {}

  async reset(): Promise<void> {}
}
