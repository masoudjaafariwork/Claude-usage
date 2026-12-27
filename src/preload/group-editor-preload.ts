import { contextBridge, ipcRenderer } from 'electron';
import type { GroupEditorApi } from '../shared/types';

const api: GroupEditorApi = {
  onOpen: (listener) => { ipcRenderer.once('group-editor:open', (_event, name) => listener(name)); },
  onError: (listener) => { ipcRenderer.on('group-editor:error', (_event, message) => listener(message)); },
  submit: (name) => ipcRenderer.send('group-editor:submit', name),
  cancel: () => ipcRenderer.send('group-editor:cancel'),
};

contextBridge.exposeInMainWorld('groupEditor', api);
