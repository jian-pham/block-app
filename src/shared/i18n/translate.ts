import type { MessageKey } from './messages.ts';

export type Params = Readonly<Record<string, string | number>>;
export type Translate = (key: MessageKey, params?: Params) => string;

/** Replaces `{name}` placeholders. Unknown placeholders are left as they are. */
export function format(template: string, params: Params = {}): string {
  return template.replace(/\{(\w+)\}/g, (match, name: string) => {
    const value = params[name];
    return value === undefined ? match : String(value);
  });
}

/** Looks a key up in each dictionary in order, then falls back to the key itself. */
export function createTranslator(...dictionaries: Partial<Record<MessageKey, string>>[]): Translate {
  return (key, params) => {
    const template = dictionaries.find((d) => d[key] !== undefined)?.[key] ?? key;
    return format(template, params);
  };
}
