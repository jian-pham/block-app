'use strict';

// Start with Windows. The app needs administrator rights for the hosts file,
// and Windows refuses to auto-start elevated apps from the Run registry key,
// so a Task Scheduler task with "highest privileges" is used instead.

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { run } = require('./exec');

const TASK_NAME = 'BlockApp-Autostart';

function xmlEscape(s) {
  return String(s).replace(/[<>&'"]/g, (c) => ({
    '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;',
  }[c]));
}

// XML instead of plain schtasks flags: schtasks defaults to "AC power only"
// and a 72-hour run limit, which would silently stop the app on laptops.
function taskXml(exePath) {
  const user = xmlEscape(`${process.env.USERDOMAIN}\\${process.env.USERNAME}`);
  return `<?xml version="1.0" encoding="UTF-16"?>
<Task version="1.2" xmlns="http://schemas.microsoft.com/windows/2004/02/mit/task">
  <Triggers>
    <LogonTrigger><Enabled>true</Enabled><UserId>${user}</UserId></LogonTrigger>
  </Triggers>
  <Principals>
    <Principal id="Author">
      <UserId>${user}</UserId>
      <LogonType>InteractiveToken</LogonType>
      <RunLevel>HighestAvailable</RunLevel>
    </Principal>
  </Principals>
  <Settings>
    <MultipleInstancesPolicy>IgnoreNew</MultipleInstancesPolicy>
    <DisallowStartIfOnBatteries>false</DisallowStartIfOnBatteries>
    <StopIfGoingOnBatteries>false</StopIfGoingOnBatteries>
    <ExecutionTimeLimit>PT0S</ExecutionTimeLimit>
    <Enabled>true</Enabled>
  </Settings>
  <Actions Context="Author">
    <Exec><Command>${xmlEscape(exePath)}</Command><Arguments>--hidden</Arguments></Exec>
  </Actions>
</Task>`;
}

async function isAutostartEnabled() {
  try {
    await run('schtasks', ['/query', '/tn', TASK_NAME]);
    return true;
  } catch {
    return false;
  }
}

async function setAutostart(enabled, exePath) {
  if (!enabled) {
    if (await isAutostartEnabled()) await run('schtasks', ['/delete', '/tn', TASK_NAME, '/f']);
    return;
  }
  const xmlPath = path.join(os.tmpdir(), `${TASK_NAME}.xml`);
  fs.writeFileSync(xmlPath, `﻿${taskXml(exePath)}`, 'utf16le');
  try {
    await run('schtasks', ['/create', '/tn', TASK_NAME, '/xml', xmlPath, '/f']);
  } finally {
    fs.rmSync(xmlPath, { force: true });
  }
}

module.exports = { isAutostartEnabled, setAutostart };
