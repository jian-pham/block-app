'use strict';

const MESSAGES = {
  en: require('./messages/en.json'),
  vi: require('./messages/vi.json'),
};

function format(template, params = {}) {
  return template.replace(/\{(\w+)\}/g, (m, k) => (k in params ? String(params[k]) : m));
}

/** Returns a translate function; falls back to English, then to the key itself. */
function translator(locale) {
  const dict = MESSAGES[locale] || MESSAGES.en;
  return (key, params) => format(dict[key] ?? MESSAGES.en[key] ?? key, params);
}

module.exports = { MESSAGES, translator };
