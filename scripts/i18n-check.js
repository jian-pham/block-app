'use strict';

// Fails when en.json and vi.json do not have identical key sets.

const { MESSAGES } = require('../src/shared/i18n');

const en = new Set(Object.keys(MESSAGES.en));
const vi = new Set(Object.keys(MESSAGES.vi));
const missingInVi = [...en].filter((k) => !vi.has(k));
const extraInVi = [...vi].filter((k) => !en.has(k));

if (missingInVi.length || extraInVi.length) {
  if (missingInVi.length) console.error('Missing in vi.json:', missingInVi.join(', '));
  if (extraInVi.length) console.error('Not in en.json:', extraInVi.join(', '));
  process.exit(1);
}
console.log(`i18n OK: ${en.size} keys`);
