// The "controller": the only entry point for actions coming from the UI or
// the tray. It validates the payload with zod, then calls one service.

import type { z } from 'zod';
import {
  actionSchemas, invalidPayloadError, type ActionName, type ActionSchemas,
} from '../../shared/action-schemas.ts';
import { fail, type Result } from '../../shared/result.ts';
import type { BlocklistService } from '../services/blocklist-service.ts';
import type { FocusService } from '../services/focus-service.ts';
import type { ScheduleService } from '../services/schedule-service.ts';
import type { SettingsService } from '../services/settings-service.ts';

export interface ActionControllerDeps {
  focus: FocusService;
  blocklist: BlocklistService;
  schedules: ScheduleService;
  settings: SettingsService;
  /** App-lifecycle concern, so it is passed in by the composition root. */
  relaunchAsAdmin: () => Promise<Result>;
}

/** One handler per action, receiving the already-validated payload. */
type Handlers = {
  [K in ActionName]: (payload: z.output<ActionSchemas[K]>) => Result | Promise<Result>;
};

const isActionName = (name: unknown): name is ActionName =>
  typeof name === 'string' && Object.hasOwn(actionSchemas, name);

export class ActionController {
  readonly #handlers: Handlers;

  constructor({ focus, blocklist, schedules, settings, relaunchAsAdmin }: ActionControllerDeps) {
    this.#handlers = {
      focusStart: ({ minutes }) => focus.startSession(minutes),
      focusStop: () => focus.stopSession(),
      manualSet: ({ on }) => focus.setManual(on),
      appAdd: ({ name }) => blocklist.addApp(name),
      appRemove: ({ name }) => blocklist.removeApp(name),
      siteAdd: ({ site }) => blocklist.addSite(site),
      siteRemove: ({ site }) => blocklist.removeSite(site),
      scheduleAdd: (input) => schedules.add(input),
      scheduleRemove: ({ id }) => schedules.remove(id),
      scheduleToggle: ({ id }) => schedules.toggle(id),
      localeSet: ({ locale }) => settings.setLocale(locale),
      autostartSet: ({ enabled }) => settings.setAutostart(enabled),
      relaunchAsAdmin: () => relaunchAsAdmin(),
    };
  }

  /** Never throws: every outcome, including bad input and crashes, is a Result. */
  async handle(name: unknown, payload: unknown): Promise<Result> {
    if (!isActionName(name)) return fail('invalid');
    const parsed = actionSchemas[name].safeParse(payload);
    if (!parsed.success) return fail(invalidPayloadError[name] ?? 'invalid');
    try {
      // The schema and the handler share the key `name`, so the payload type matches.
      const handler = this.#handlers[name] as (p: unknown) => Result | Promise<Result>;
      return await handler(parsed.data);
    } catch (err) {
      return fail('unknown', err instanceof Error ? err.message : String(err));
    }
  }
}
