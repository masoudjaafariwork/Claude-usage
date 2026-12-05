// The tray card's page (D108) gets this small, typed API — nothing else from Electron or Node.
import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron';
import type { TrayCardApi, TrayCardState } from '../shared/types';

const api: TrayCardApi = {
  onState: (listener) => {
    const handler = (_event: IpcRendererEvent, state: TrayCardState) => listener(state);
    ipcRenderer.on('tray-card:state', handler);
    return () => ipcRenderer.removeListener('tray-card:state', handler);
  },
  resize: (width, height) => ipcRenderer.send('tray-card:resize', width, height),
};

contextBridge.exposeInMainWorld('trayCard', api);
