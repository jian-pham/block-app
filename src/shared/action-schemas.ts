// Every action the UI can send to the main process, with the zod schema of
// its payload. The main process validates each payload against this table;
// the renderer gets the payload types from it, so both sides share one source.

import { z } from 'zod';
import { localeSchema, scheduleInputSchema } from './model.ts';
import type { ErrorCode } from './result.ts';

export const FOCUS_MAX_MINUTES = 600;

const none = z.undefined();

export const actionSchemas = {
  focusStart: z.object({ minutes: z.int().min(1).max(FOCUS_MAX_MINUTES) }),
  focusStop: none,
  manualSet: z.object({ on: z.boolean() }),
  appAdd: z.object({ name: z.string() }),
  appRemove: z.object({ name: z.string() }),
  siteAdd: z.object({ site: z.string() }),
  siteRemove: z.object({ site: z.string() }),
  scheduleAdd: scheduleInputSchema,
  scheduleRemove: z.object({ id: z.string() }),
  scheduleToggle: z.object({ id: z.string() }),
  localeSet: z.object({ locale: localeSchema }),
  autostartSet: z.object({ enabled: z.boolean() }),
  relaunchAsAdmin: none,
} as const;

export type ActionSchemas = typeof actionSchemas;
export type ActionName = keyof ActionSchemas;

/** The error shown when an action's payload fails validation. */
export const invalidPayloadError: Partial<Record<ActionName, ErrorCode>> = {
  focusStart: 'invalidMinutes',
  scheduleAdd: 'invalidSchedule',
};
