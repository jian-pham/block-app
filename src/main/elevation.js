'use strict';

// Administrator rights: needed for the hosts file, closing other apps'
// connections and the firewall rule.

const { run, runPowerShell, psQuote } = require('./exec');

/** `net session` only succeeds in an elevated process. */
async function isElevated() {
  try {
    await run('net', ['session']);
    return true;
  } catch {
    return false;
  }
}

/** Starts an elevated copy through the UAC prompt. Rejects if the user declines. */
function launchElevated(exePath, args) {
  const argList = args.map((a) => `"${a}"`).join(' ');
  let command = `Start-Process -FilePath ${psQuote(exePath)} -Verb RunAs -ErrorAction Stop`;
  if (argList) command += ` -ArgumentList ${psQuote(argList)}`;
  return runPowerShell(command);
}

module.exports = { isElevated, launchElevated };
