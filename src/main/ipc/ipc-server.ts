import { ipcMain } from 'electron';
import { IPC, type AppState } from '../../shared/ipc-contract.ts';
import type { Result } from '../../shared/result.ts';
import type { ActionController } from './action-controller.ts';

/** Registers the IPC "routes". */
export function registerIpc(
  controller: ActionController,
  getState: () => AppState,
  afterAction: (result: Result) => Promise<void>,
): void {
  ipcMain.handle(IPC.getState, () => getState());
  ipcMain.handle(IPC.action, async (_event, name: unknown, payload: unknown) => {
    const result = await controller.handle(name, payload);
    await afterAction(result);
    return result;
  });
}
