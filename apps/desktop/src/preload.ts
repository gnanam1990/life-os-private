// Context bridge: the only surface the page can reach. No Node APIs.

import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron';

contextBridge.exposeInMainWorld('lifeosBridge', {
  invoke: (method: string, params: unknown) => ipcRenderer.invoke('lifeos:invoke', method, params),
  // Thread event stream: frames for this stream id arrive through `onFrame` until `unsubscribe`.
  subscribe: async (streamId: string, path: string, cursor: string | null, vaultId: string, onFrame: (frame: unknown) => void) => {
    const listener = (_event: IpcRendererEvent, id: unknown, frame: unknown): void => {
      if (id === streamId) onFrame(frame);
    };
    ipcRenderer.on('lifeos:event', listener);
    const result = (await ipcRenderer.invoke('lifeos:subscribe', streamId, path, cursor, vaultId)) as { ok: boolean; error?: string };
    if (!result.ok) ipcRenderer.removeListener('lifeos:event', listener);
    return {
      ...result,
      unsubscribe: () => {
        ipcRenderer.removeListener('lifeos:event', listener);
        void ipcRenderer.invoke('lifeos:unsubscribe', streamId);
      },
    };
  },
});

// macOS: report the page's resolved theme (html[data-theme]) so the window
// colour behind the page follows it. Only 'light' or 'dark' is ever sent.
if (process.platform === 'darwin') {
  const report = (): void => {
    const theme = document.documentElement.getAttribute('data-theme');
    if (theme === 'light' || theme === 'dark') ipcRenderer.send('lifeos:theme', theme);
  };
  window.addEventListener('DOMContentLoaded', () => {
    report();
    new MutationObserver(report).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  });
}
