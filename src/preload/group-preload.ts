// A group frame's page (Phase 14) gets this small, typed API — nothing else from Electron or Node.
import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron';
import type { GroupFrameApi, GroupFrameState } from '../shared/types';

const api: GroupFrameApi = {
  onState: (listener) => {
    const handler = (_event: IpcRendererEvent, state: GroupFrameState) => listener(state);
    ipcRenderer.on('group:state', handler);
    return () => ipcRenderer.removeListener('group:state', handler);
  },
  onHover: (listener) => {
    const handler = (_event: IpcRendererEvent, hovered: boolean) => listener(hovered);
    ipcRenderer.on('group:hover', handler);
    return () => ipcRenderer.removeListener('group:hover', handler);
  },
  showMenu: () => ipcRenderer.send('group:menu'),
};

contextBridge.exposeInMainWorld('groupFrame', api);
