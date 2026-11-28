// The data model, written once as zod schemas. The TypeScript types are
// inferred from the schemas, so shape and validation can never disagree.
//
// The renderer imports only the types (erased at build time), so zod is not
// bundled into the UI.

import { z } from 'zod';
import { LOCALES } from './locales.ts';

export type { Locale } from './locales.ts';
export const localeSchema = z.enum(LOCALES);

/** 0 = Sunday ... 6 = Saturday, as Date#getDay(). */
export const weekdaySchema = z.int().min(0).max(6);

/** "HH:MM", 24-hour clock. */
export const timeSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);

const scheduleFields = z.object({
  days: z.array(weekdaySchema).min(1)
    .transform((days) => [...new Set(days)].sort((a, b) => a - b)),
  start: timeSchema,
  end: timeSchema,
});

const startDiffersFromEnd = (s: { start: string; end: string }): boolean => s.start !== s.end;

/** What the user enters to create a schedule. */
export const scheduleInputSchema = scheduleFields.refine(startDiffersFromEnd);
export type ScheduleInput = z.input<typeof scheduleInputSchema>;

/**
 * A weekly schedule. When `end` is earlier than `start` it spans midnight and
 * belongs to the day it starts on (Mon 22:00-02:00 blocks until Tue 02:00).
 */
export const scheduleSchema = scheduleFields
  .extend({ id: z.string().min(1), enabled: z.boolean().default(true) })
  .refine(startDiffersFromEnd);
export type Schedule = z.infer<typeof scheduleSchema>;

export const focusSessionSchema = z.object({ endsAt: z.number().finite() });
export type FocusSession = z.infer<typeof focusSessionSchema>;

/** An array that drops invalid items one by one instead of failing as a whole. */
function lenientArray<T extends z.ZodType>(item: T) {
  return z.array(z.unknown()).catch([]).transform((items) => items.flatMap((value) => {
    const parsed = item.safeParse(value);
    return parsed.success ? [parsed.data as z.output<T>] : [];
  }));
}

/**
 * The persisted config. Every field falls back to its default instead of
 * failing, and invalid list items are dropped one by one, so a hand-edited
 * file can never stop the app from starting.
 */
export const configSchema = z.object({
  version: z.literal(1).catch(1),
  locale: localeSchema.catch('vi'),
  apps: lenientArray(z.string()),
  sites: lenientArray(z.string()),
  schedules: lenientArray(scheduleSchema),
  manual: z.boolean().catch(false),
  session: focusSessionSchema.nullable().catch(null),
});
export type Config = z.output<typeof configSchema>;

export type BlockReason = 'manual' | 'session' | 'schedule';

export interface BlockStatus {
  active: boolean;
  reasons: BlockReason[];
  sessionEndsAt: number | null;
}
