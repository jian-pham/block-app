import { MESSAGES } from '../../shared/i18n/messages.ts';
import type { AppState } from '../../shared/ipc-contract.ts';
import type { BlockingEngine } from '../services/blocking-engine.ts';
import type { ConfigStore } from '../services/config-store.ts';
import type { SettingsService } from '../services/settings-service.ts';

export interface StatePresenterDeps {
  store: ConfigStore;
  engine: BlockingEngine;
  settings: SettingsService;
  elevated: boolean;
  focusPresets: readonly number[];
}

/** Builds the DTO the UI draws from (like a response body). */
export function presentState({ store, engine, settings, elevated, focusPresets }: StatePresenterDeps): AppState {
  return {
    config: store.current,
    status: engine.status,
    elevated,
    siteBlockError: engine.siteBlockError,
    autostart: settings.autostart,
    focusPresets,
    messages: MESSAGES[store.current.locale],
  };
}
