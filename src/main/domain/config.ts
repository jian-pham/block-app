import { configSchema, type Config } from '../../shared/model.ts';
import { normalizeApp, normalizeSite } from './normalize.ts';
import type { Result } from '../../shared/result.ts';

export function defaultConfig(): Config {
  return configSchema.parse({});
}

/** Keeps the valid, normalized, de-duplicated entries of a list. */
function cleanList(items: readonly string[], normalize: (s: string) => Result<string>): string[] {
  return [...new Set(items.flatMap((item) => {
    const r = normalize(item);
    return r.ok ? [r.value] : [];
  }))];
}

/** Reads any JSON value as a usable config. Never throws. */
export function sanitizeConfig(raw: unknown): Config {
  const config = configSchema.parse(raw ?? {});
  return {
    ...config,
    apps: cleanList(config.apps, (a) => normalizeApp(a)),
    sites: cleanList(config.sites, normalizeSite),
  };
}
