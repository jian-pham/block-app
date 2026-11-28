// The API between the main process ("backend") and the renderer ("frontend").
// Like an HTTP API contract: channel names, request and response types.

import type { z } from 'zod';
import type { ActionName, ActionSchemas } from './action-schemas.ts';
import type { Messages } from './i18n/messages.ts';
import type { BlockStatus, Config } from './model.ts';
import type { Result } from './result.ts';

export type { ActionName } from './action-schemas.ts';

export const IPC = {
  getState: 'state:get',
  action: 'action',
  stateChanged: 'state:changed',
} as const;

/** Everything the UI needs to draw itself. Pushed again after every change. */
export interface AppState {
  config: Config;
  status: BlockStatus;
  elevated: boolean;
  siteBlockError: string | null;
  autostart: { available: boolean; enabled: boolean };
  focusPresets: readonly number[];
  messages: Messages;
}

export type ActionPayload<K extends ActionName> = z.input<ActionSchemas[K]>;

/** Actions without a payload take no second argument. */
export type ActionArgs<K extends ActionName> =
  ActionPayload<K> extends undefined ? [] : [payload: ActionPayload<K>];

/** What preload exposes to the renderer as `window.blockApp`. */
export interface BlockAppApi {
  getState(): Promise<AppState>;
  act<K extends ActionName>(name: K, ...args: ActionArgs<K>): Promise<Result>;
  onState(listener: (state: AppState) => void): () => void;
}
