// Electron main process: single instance, tray-resident, key store backed
// database, notifications without amounts. Electron imports stay in this
// file so the testable logic in @lifeos/platform-desktop never loads it.

import { app, BrowserWindow, ipcMain, Notification, Tray, Menu } from 'electron';
import { join } from 'node:path';
import { BackgroundTrigger, buildNotificationPayload, windowOptions } from '@lifeos/platform-desktop/electron';
import { KeyProvider, PosixAutostart, secretStoreFor } from '@lifeos/platform-desktop/node';

const AUTOSTART_LABEL = 'ai.lifeos.app';

function showNotification(payload: { title: string; body: string }, onClick: () => void): void {
  const notification = new Notification({ title: payload.title, body: payload.body });
  notification.on('click', onClick);
  notification.show();
}

function createTray(openToday: () => void): Tray {
  const tray = new Tray(join(__dirname, '..', 'tray-icon.png'));
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: 'Open Today', click: openToday },
      { label: 'Quit Life OS', click: () => app.exit(0) },
    ]),
  );
  return tray;
}

function autostartProgram(): string {
  return process.execPath;
}

function syncAutostart(): void {
  if (process.platform === 'win32') {
    app.setLoginItemSettings({ openAtLogin: process.env['SERVICE_AUTOSTART'] === '1' });
    return;
  }
  const autostart = new PosixAutostart(process.platform);
  if (process.env['SERVICE_AUTOSTART'] === '1') {
    autostart.install(AUTOSTART_LABEL, autostartProgram());
  } else {
    autostart.remove(AUTOSTART_LABEL);
  }
}

function main(): void {
  const gotLock = app.requestSingleInstanceLock();
  if (!gotLock) {
    app.exit(0);
    return;
  }

  const store = secretStoreFor(process.platform);
  if (store === null) {
    // Linux without a secret service: the app asks the owner for a
    // passphrase at first run instead of storing a key in plain text.
    process.stderr.write('lifeos: no operating-system secret service found; passphrase mode required\n');
  }
  const keyProvider = store === null ? null : new KeyProvider(store);

  let window: BrowserWindow | null = null;
  const openToday = (): void => {
    if (window === null) {
      window = new BrowserWindow(windowOptions(join(__dirname, 'preload.cjs')));
      window.loadFile(join(__dirname, '..', 'renderer', 'index.html'));
      window.on('closed', () => {
        window = null; // closing the window keeps the app in the tray
      });
    }
    window.show();
    window.focus();
  };

  ipcMain.handle('lifeos:invoke', (_event, method: string, params: unknown) => {
    // The app-core host is composed in M16; the bridge is wired here so the
    // page can already reach the main process without Node integration.
    void method;
    void params;
    void keyProvider;
    return { ok: false, error: 'MAIN_PROCESS_ERROR' };
  });

  // Closing every window keeps the tray process alive: background checks
  // and notifications must keep running.
  app.on('window-all-closed', () => {});

  app.whenReady().then(() => {
    const trigger = new BackgroundTrigger(() => {
      showNotification(buildNotificationPayload({ kind: 'watch-updated' }), openToday);
    });
    trigger.start();
    createTray(openToday);
    syncAutostart();
    openToday();
  });
}

main();
