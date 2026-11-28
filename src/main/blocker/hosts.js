'use strict';

// Website blocking through the Windows hosts file. The app owns only the lines
// between its two markers and never touches anything else in the file.

const fs = require('node:fs/promises');
const path = require('node:path');
const { run } = require('../exec');

const MARK_START = '# >>> block-app start (managed automatically, do not edit)';
const MARK_END = '# <<< block-app end';

const HOSTS_PATH = path.join(
  process.env.SystemRoot || 'C:\\Windows', 'System32', 'drivers', 'etc', 'hosts',
);

function expandDomains(domains) {
  const out = new Set();
  for (const d of domains) {
    out.add(d);
    if (!d.startsWith('www.')) out.add(`www.${d}`);
  }
  return [...out];
}

/** Removes every complete marker block. An unmatched start marker is left alone. */
function stripBlock(text) {
  let lines = text.split(/\r?\n/);
  for (;;) {
    const start = lines.findIndex((l) => l.trim() === MARK_START);
    if (start === -1) break;
    const end = lines.findIndex((l, i) => i > start && l.trim() === MARK_END);
    if (end === -1) break;
    lines = [...lines.slice(0, start), ...lines.slice(end + 1)];
  }
  while (lines.length > 0 && lines[lines.length - 1].trim() === '') lines.pop();
  return lines;
}

/** Returns the full new hosts text for the given blocked domains. */
function renderHosts(original, domains) {
  const base = stripBlock(original);
  if (domains.length === 0) return `${base.join('\r\n')}\r\n`;

  const entries = expandDomains(domains).flatMap((h) => [`0.0.0.0 ${h}`, `:: ${h}`]);
  return `${[...base, '', MARK_START, ...entries, MARK_END].join('\r\n')}\r\n`;
}

function flushDns() {
  return run('ipconfig', ['/flushdns']).catch(() => {});
}

/** Writes the hosts file only if its content changes. Needs administrator rights. */
async function applyHosts(domains, hostsPath = HOSTS_PATH) {
  const original = await fs.readFile(hostsPath, 'utf8');
  const next = renderHosts(original, domains);
  if (next === original) return false;
  await fs.writeFile(hostsPath, next, 'utf8');
  await flushDns();
  return true;
}

module.exports = { renderHosts, expandDomains, applyHosts, MARK_START, MARK_END };
