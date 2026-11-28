// Start with Windows. The app needs administrator rights, and Windows refuses
// to auto-start elevated apps from the Run registry key, so a Task Scheduler
// task with "highest privileges" is used instead.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { Autostart } from '../../ports/autostart.ts';
import { run } from '../exec.ts';

const TASK_NAME = 'BlockApp-Autostart';

const XML_ESCAPES: Record<string, string> = {
  '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;',
};
const xmlEscape = (s: string): string => s.replace(/[<>&'"]/g, (c) => XML_ESCAPES[c]!);

// XML instead of plain schtasks flags: schtasks defaults to "AC power only"
// and a 72-hour run limit, which would silently stop the app on laptops.
function taskXml(exePath: string): string {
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

export class TaskSchedulerAutostart implements Autostart {
  readonly available: boolean;
  readonly #exePath: string;

  /** @param available false in development, where the exe is Electron itself */
  constructor(exePath: string, available: boolean) {
    this.#exePath = exePath;
    this.available = available;
  }

  async isEnabled(): Promise<boolean> {
    try {
      await run('schtasks', ['/query', '/tn', TASK_NAME]);
      return true;
    } catch {
      return false;
    }
  }

  async setEnabled(enabled: boolean): Promise<void> {
    if (!enabled) {
      if (await this.isEnabled()) await run('schtasks', ['/delete', '/tn', TASK_NAME, '/f']);
      return;
    }
    const xmlPath = path.join(os.tmpdir(), `${TASK_NAME}.xml`);
    fs.writeFileSync(xmlPath, `﻿${taskXml(this.#exePath)}`, 'utf16le');
    try {
      await run('schtasks', ['/create', '/tn', TASK_NAME, '/xml', xmlPath, '/f']);
    } finally {
      fs.rmSync(xmlPath, { force: true });
    }
  }
}
