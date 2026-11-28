import { randomUUID } from 'node:crypto';
import type { z } from 'zod';
import type { scheduleInputSchema } from '../../shared/model.ts';
import { ok, type Result } from '../../shared/result.ts';
import type { ConfigStore } from './config-store.ts';

/** A schedule as it comes out of validation (days de-duplicated and sorted). */
export type ValidScheduleInput = z.output<typeof scheduleInputSchema>;

/** Weekly schedules that turn blocking on automatically. */
export class ScheduleService {
  readonly #store: ConfigStore;
  readonly #newId: () => string;

  constructor(store: ConfigStore, newId: () => string = randomUUID) {
    this.#store = store;
    this.#newId = newId;
  }

  add(input: ValidScheduleInput): Result {
    const schedule = { id: this.#newId(), enabled: true, ...input };
    this.#store.update((c) => { c.schedules.push(schedule); });
    return ok();
  }

  remove(id: string): Result {
    this.#store.update((c) => { c.schedules = c.schedules.filter((s) => s.id !== id); });
    return ok();
  }

  toggle(id: string): Result {
    this.#store.update((c) => {
      const schedule = c.schedules.find((s) => s.id === id);
      if (schedule) schedule.enabled = !schedule.enabled;
    });
    return ok();
  }
}
