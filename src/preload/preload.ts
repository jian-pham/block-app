// The "API client": exposes exactly the BlockAppApi contract to the
// renderer as window.blockApp, and nothing else from Electron or Node.

import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron';
import { IPC, type AppState, type BlockAppApi } from '../shared/ipc-contract.ts';

const api: BlockAppApi = {
  getState: () => ipcRenderer.invoke(IPC.getState),
  act: (name, ...args) => ipcRenderer.invoke(IPC.action, name, args[0]),
  onState: (listener) => {
    const handler = (_event: IpcRendererEvent, state: AppState) => listener(state);
    ipcRenderer.on(IPC.stateChanged, handler);
    return () => { ipcRenderer.removeListener(IPC.stateChanged, handler); };
  },
};

contextBridge.exposeInMainWorld('blockApp', api);
