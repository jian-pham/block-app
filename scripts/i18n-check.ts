// Fails when en.json and vi.json do not have identical key sets.
// (The type checker already rejects keys missing from vi.json; this also
// catches keys that exist only in vi.json.)

import en from '../src/shared/i18n/en.json' with { type: 'json' };
import vi from '../src/shared/i18n/vi.json' with { type: 'json' };

const enKeys = new Set(Object.keys(en));
const viKeys = new Set(Object.keys(vi));
const missingInVi = [...enKeys].filter((k) => !viKeys.has(k));
const extraInVi = [...viKeys].filter((k) => !enKeys.has(k));

if (missingInVi.length > 0 || extraInVi.length > 0) {
  if (missingInVi.length > 0) console.error('Missing in vi.json:', missingInVi.join(', '));
  if (extraInVi.length > 0) console.error('Not in en.json:', extraInVi.join(', '));
  process.exit(1);
}
console.log(`i18n OK: ${enKeys.size} keys`);
