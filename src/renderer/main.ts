// Renderer entry point: builds the components once, then redraws them from
// every AppState the main process pushes.

import { createTranslator, type Translate } from '../shared/i18n/translate.ts';
import type { AppState, BlockAppApi } from '../shared/ipc-contract.ts';
import type { Component, UiContext } from './component.ts';
import { createBlockListCard } from './components/block-list-card.ts';
import { createFocusCard } from './components/focus-card.ts';
import { createManualCard } from './components/manual-card.ts';
import { createSchedulesCard } from './components/schedules-card.ts';
import { createSettingsCard } from './components/settings-card.ts';
import { createStatusCard } from './components/status-card.ts';
import { createWarnings } from './components/warnings.ts';

declare global {
  interface Window {
    /** Exposed by src/preload/preload.ts. */
    readonly blockApp: BlockAppApi;
  }
}

const api = window.blockApp;
let translate: Translate = createTranslator();
const ctx: UiContext = {
  t: (key, params) => translate(key, params),
  act: api.act,
};

const status = createStatusCard(ctx);
const components: Component[] = [
  status,
  createWarnings(ctx),
  createFocusCard(ctx),
  createManualCard(ctx),
  createBlockListCard(ctx, {
    titleKey: 'apps.title',
    placeholderKey: 'apps.placeholder',
    hintKey: 'apps.hint',
    items: (s) => s.config.apps,
    add: (name) => api.act('appAdd', { name }),
    remove: (name) => api.act('appRemove', { name }),
  }),
  createBlockListCard(ctx, {
    titleKey: 'sites.title',
    placeholderKey: 'sites.placeholder',
    hintKey: 'sites.hint',
    items: (s) => s.config.sites,
    add: (site) => api.act('siteAdd', { site }),
    remove: (site) => api.act('siteRemove', { site }),
  }),
  createSchedulesCard(ctx),
  createSettingsCard(ctx),
];

document.getElementById('app')!.append(...components.map((c) => c.element));

function render(state: AppState): void {
  translate = createTranslator(state.messages);
  document.documentElement.lang = state.config.locale;
  document.title = translate('app.title');
  for (const component of components) component.render(state);
}

api.onState(render);
void api.getState().then(render);
setInterval(() => status.tick(), 1000);
