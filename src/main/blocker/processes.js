'use strict';

// App blocking: list running processes with tasklist and kill the blocked ones.
// tasklist/taskkill ship with Windows, so no native module is needed.

const { run } = require('../exec');

/** Parses `tasklist /fo csv /nh` output into [{name, pid}]. */
function parseTasklistCsv(stdout) {
  const result = [];
  for (const line of stdout.split(/\r?\n/)) {
    const m = /^"([^"]*)","(\d+)"/.exec(line);
    if (m) result.push({ name: m[1].toLowerCase(), pid: Number(m[2]) });
  }
  return result;
}

/** Kills every running process whose image name is in appNames. */
async function killBlocked(appNames) {
  if (appNames.length === 0) return;
  const blocked = new Set(appNames);
  const targets = parseTasklistCsv(await run('tasklist', ['/fo', 'csv', '/nh']))
    .filter((p) => blocked.has(p.name) && p.pid !== process.pid);
  if (targets.length === 0) return;

  try {
    await run('taskkill', [...targets.flatMap((p) => ['/pid', String(p.pid)]), '/f']);
  } catch {
    // Some processes may already have exited or be protected; the next tick retries.
  }
}

module.exports = { parseTasklistCsv, killBlocked };
