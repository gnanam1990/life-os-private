// Telemetry opt-out is set in-process so no launcher can forget it.
process.env['DO_NOT_TRACK'] = '1';

// Electron main process: single instance, tray-resident, key store backed
// database, notifications without amounts. Electron imports stay in this
// file so the testable logic in @lifeos/platform-desktop never loads it.

import { app, BrowserWindow, ipcMain, Notification, Tray, Menu } from 'electron';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { composeDesktop } from './compose.js';
import { BackgroundTrigger, buildNotificationPayload, windowOptions } from '@lifeos/platform-desktop/electron';
import { PosixAutostart, secretStoreFor } from '@lifeos/platform-desktop/node';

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

  let composed: ReturnType<typeof composeDesktop> | null = null;
  ipcMain.handle('lifeos:invoke', async (_event, method: unknown, params: unknown) => {
    // The page reaches the composed app-core over this bridge; no network
    // port is opened and the page never sees a credential. Renderer input is
    // untrusted: validate before anything is dereferenced.
    try {
      if (typeof method !== 'string') return { ok: false, error: 'MAIN_PROCESS_ERROR' };
      const space = method.indexOf(' ');
      if (space <= 0) return { ok: false, error: 'MAIN_PROCESS_ERROR' };
      const httpMethod = method.slice(0, space);
      const path = method.slice(space + 1);
      if (!/^(GET|POST|PUT|PATCH|DELETE)$/.test(httpMethod) || !path.startsWith('/v1/')) {
        return { ok: false, error: 'MAIN_PROCESS_ERROR' };
      }
      const vaultParam =
        params !== null && typeof params === 'object' && typeof (params as { vaultId?: unknown }).vaultId === 'string'
          ? (params as { vaultId: string }).vaultId
          : undefined;
      composed ??= composeDesktop(join(app.getPath('userData'), 'lifeos'));
      const envelope = await composed.handle({
        method: httpMethod,
        path,
        body: params,
        query: {},
        context: {
          actorId: 'owner',
          vaultId: vaultParam !== undefined && /^vault_[0-9A-HJKMNP-TV-Z]{26}$/.test(vaultParam) ? vaultParam : '',
          // A page-chosen request id makes a retried write replay instead of running twice.
          requestId:
            params !== null && typeof params === 'object' && typeof (params as { requestId?: unknown }).requestId === 'string' &&
            /^[A-Za-z0-9:_-]{8,128}$/.test((params as { requestId: string }).requestId)
              ? (params as { requestId: string }).requestId
              : randomUUID(),
        },
      });
      return { ok: true, value: envelope };
    } catch {
      return { ok: false, error: 'MAIN_PROCESS_ERROR' };
    }
  });

  // Thread event streams (Transport.subscribe on desktop): the page opens a stream with an id it
  // chose; frames come back on `lifeos:event` to that page only. Closing the window or the page
  // asking to unsubscribe ends the stream.
  const streams = new Map<string, { close(): void }>();
  ipcMain.handle('lifeos:subscribe', async (event, streamId: unknown, path: unknown, cursor: unknown, vaultId: unknown) => {
    try {
      if (typeof streamId !== 'string' || !/^[A-Za-z0-9-]{1,64}$/.test(streamId) || streams.has(streamId)) return { ok: false, error: 'MAIN_PROCESS_ERROR' };
      const match = typeof path === 'string' ? /^\/v1\/threads\/(thr_[0-9A-HJKMNP-TV-Z]{26})\/events$/.exec(path) : null;
      if (match === null) return { ok: false, error: 'NOT_FOUND' };
      const vault = typeof vaultId === 'string' && /^vault_[0-9A-HJKMNP-TV-Z]{26}$/.test(vaultId) ? vaultId : '';
      const from = typeof cursor === 'string' && /^\d{1,18}$/.test(cursor) ? cursor : null;
      composed ??= composeDesktop(join(app.getPath('userData'), 'lifeos'));
      const sender = event.sender;
      const opened = await composed.subscribe({ vaultId: vault, actorId: 'owner' }, match[1] as string, from, (frame) => {
        if (!sender.isDestroyed()) sender.send('lifeos:event', streamId, frame);
      });
      if (!opened.ok) return { ok: false, error: opened.error };
      streams.set(streamId, opened.handle);
      sender.once('destroyed', () => {
        streams.get(streamId)?.close();
        streams.delete(streamId);
      });
      return { ok: true, value: null };
    } catch {
      return { ok: false, error: 'MAIN_PROCESS_ERROR' };
    }
  });
  ipcMain.handle('lifeos:unsubscribe', (_event, streamId: unknown) => {
    if (typeof streamId !== 'string') return { ok: false, error: 'MAIN_PROCESS_ERROR' };
    streams.get(streamId)?.close();
    streams.delete(streamId);
    return { ok: true, value: null };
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
