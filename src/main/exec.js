'use strict';

// The one place the app starts Windows command-line tools.

const { execFile } = require('node:child_process');

/** Runs a program without a console window; resolves with stdout, rejects on a non-zero exit. */
function run(cmd, args) {
  return new Promise((resolve, reject) => {
    execFile(cmd, args, { windowsHide: true, maxBuffer: 16 * 1024 * 1024 }, (err, stdout) => {
      if (err) reject(err); else resolve(stdout);
    });
  });
}

function runPowerShell(script) {
  return run('powershell', ['-NoProfile', '-NonInteractive', '-Command', script]);
}

/** Quotes a value as a PowerShell single-quoted literal. */
function psQuote(value) {
  return `'${String(value).replace(/'/g, "''")}'`;
}

module.exports = { run, runPowerShell, psQuote };
