// Context bridge: the only surface the page can reach. No Node APIs.

import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('lifeosBridge', {
  invoke: (method: string, params: unknown) => ipcRenderer.invoke('lifeos:invoke', method, params),
});
