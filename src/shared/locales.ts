// Kept free of zod so the renderer can import it without bundling zod.
export const LOCALES = ['vi', 'en'] as const;
export type Locale = (typeof LOCALES)[number];
