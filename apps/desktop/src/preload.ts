// Context bridge: the only surface the page can reach. No Node APIs.

import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron';

// Same key as THEME_SETTING_KEY in @lifeos/platform-desktop (kept literal: the sandboxed preload imports only electron).
const THEME_SETTING_KEY = 'lifeos.theme';

contextBridge.exposeInMainWorld('lifeosBridge', {
  // The local model setup card (Connections and first run): status, the owner's one click, progress.
  models: {
    status: () => ipcRenderer.invoke('lifeos:models-status'),
    setup: () => ipcRenderer.invoke('lifeos:models-setup'),
    onProgress: (onProgress: (progress: unknown) => void) => {
      const listener = (_event: IpcRendererEvent, progress: unknown): void => onProgress(progress);
      ipcRenderer.on('lifeos:models-progress', listener);
      return () => {
        ipcRenderer.removeListener('lifeos:models-progress', listener);
      };
    },
  },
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

// macOS: report the page's theme setting (System, Light or Dark) so the window
// appearance, and the sidebar material behind the page, follows it. The setting
// lives in localStorage; it is read again whenever the page might have changed
// it (theme applied, click, key). Only a changed, valid value is sent.
if (process.platform === 'darwin') {
  let last: string | null = null;
  const report = (): void => {
    let setting: string | null = null;
    try {
      setting = window.localStorage.getItem(THEME_SETTING_KEY) ?? 'system';
    } catch {
      return;
    }
    if (setting === last || (setting !== 'system' && setting !== 'light' && setting !== 'dark')) return;
    last = setting;
    ipcRenderer.send('lifeos:theme-setting', setting);
  };
  const soon = (): void => {
    setTimeout(report, 0);
  };
  window.addEventListener('DOMContentLoaded', () => {
    report();
    new MutationObserver(report).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  });
  window.addEventListener('click', soon, true);
  window.addEventListener('keyup', soon, true);
}
