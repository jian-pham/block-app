import en from './en.json' with { type: 'json' };
import vi from './vi.json' with { type: 'json' };
import type { Locale } from '../model.ts';

/** en.json is the source of truth for keys. */
export type MessageKey = keyof typeof en;
export type Messages = Record<MessageKey, string>;

// Typing this as Record<Locale, Messages> makes a key missing from vi.json a type error.
export const MESSAGES: Record<Locale, Messages> = { en, vi };
