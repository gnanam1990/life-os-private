// Telemetry opt-out is set in-process so no launcher can forget it.
process.env['DO_NOT_TRACK'] = '1';

// Electron main process: single instance, tray-resident, key store backed
// database, notifications without amounts. Electron imports stay in this
// file so the testable logic in @lifeos/platform-desktop never loads it.

import { app, BrowserWindow, ipcMain, Notification, Tray, Menu, nativeImage, nativeTheme, screen, shell } from 'electron';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { composeDesktop } from './compose.js';
import {
  appMenuTemplate,
  BackgroundTrigger,
  buildNotificationPayload,
  macChromeCss,
  restoreBounds,
  splitInvokeParams,
  windowOptions,
  type WindowBounds,
} from '@lifeos/platform-desktop/electron';
import { PosixAutostart, secretStoreFor } from '@lifeos/platform-desktop/node';

const AUTOSTART_LABEL = 'ai.lifeos.app';

function showNotification(payload: { title: string; body: string }, onClick: () => void): void {
  const notification = new Notification({ title: payload.title, body: payload.body });
  notification.on('click', onClick);
  notification.show();
}

function trayImage(): Electron.NativeImage {
  if (process.platform === 'darwin') {
    // A template image: macOS tints it for a light or dark menu bar.
    const image = nativeImage.createFromPath(join(__dirname, '..', 'trayTemplate.png'));
    image.setTemplateImage(true);
    return image;
  }
  return nativeImage.createFromPath(join(__dirname, '..', 'tray-icon.png'));
}

function createTray(openToday: () => void): Tray {
  const tray = new Tray(trayImage());
  tray.setToolTip('Life OS');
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

// Window size and place survive a restart. The file holds four numbers only.
function windowStatePath(): string {
  return join(app.getPath('userData'), 'window-state.json');
}

function readWindowBounds(): WindowBounds | null {
  try {
    const saved: unknown = JSON.parse(readFileSync(windowStatePath(), 'utf8'));
    return restoreBounds(saved, screen.getAllDisplays().map((d) => d.workArea));
  } catch {
    return null;
  }
}

function saveWindowBounds(window: BrowserWindow): void {
  if (window.isDestroyed() || window.isFullScreen() || window.isMinimized()) return;
  try {
    const { x, y, width, height } = window.getNormalBounds();
    writeFileSync(windowStatePath(), JSON.stringify({ x, y, width, height }));
  } catch {
    // Not saving the window place is harmless.
  }
}

// The page is a local file: it never navigates away or opens a window. An
// https link the owner clicks opens in the default browser.
function lockDownNavigation(window: BrowserWindow): void {
  const contents = window.webContents;
  contents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) void shell.openExternal(url);
    return { action: 'deny' };
  });
  contents.on('will-navigate', (event, url) => {
    if (url.startsWith('file://') && url.split('#')[0] === contents.getURL().split('#')[0]) return;
    event.preventDefault();
    if (url.startsWith('https://')) void shell.openExternal(url);
  });
}

// macOS: the inset title bar puts the page under the traffic lights; the
// chrome sheet makes room for them and adds the drag regions.
function applyMacChrome(window: BrowserWindow): void {
  let key: string | null = null;
  const apply = async (): Promise<void> => {
    const contents = window.webContents;
    const previous = key;
    key = await contents.insertCSS(macChromeCss({ fullScreen: window.isFullScreen() }));
    if (previous !== null) await contents.removeInsertedCSS(previous);
  };
  window.webContents.on('dom-ready', () => {
    key = null;
    void apply();
  });
  window.on('enter-full-screen', () => void apply());
  window.on('leave-full-screen', () => void apply());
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
  let quitting = false;
  app.on('before-quit', () => {
    quitting = true;
  });
  const openToday = (): void => {
    if (window === null) {
      const created = new BrowserWindow(
        windowOptions(join(__dirname, 'preload.cjs'), {
          platform: process.platform,
          dark: nativeTheme.shouldUseDarkColors,
          bounds: readWindowBounds(),
        }),
      );
      window = created;
      lockDownNavigation(created);
      if (process.platform === 'darwin') applyMacChrome(created);
      // Shown once painted, so the window never flashes an empty frame.
      created.once('ready-to-show', () => {
        created.show();
        created.focus();
      });
      void created.loadFile(join(__dirname, '..', 'renderer', 'index.html'));
      let saveTimer: ReturnType<typeof setTimeout> | null = null;
      const saveSoon = (): void => {
        if (saveTimer !== null) clearTimeout(saveTimer);
        saveTimer = setTimeout(() => saveWindowBounds(created), 400);
      };
      created.on('resize', saveSoon);
      created.on('move', saveSoon);
      created.on('close', (event) => {
        saveWindowBounds(created);
        // macOS: the red button hides the window, as native apps do, so the
        // dock icon and the tray bring it back at once with its state.
        if (process.platform === 'darwin' && !quitting) {
          event.preventDefault();
          if (created.isFullScreen()) {
            created.once('leave-full-screen', () => created.hide());
            created.setFullScreen(false);
          } else {
            created.hide();
          }
        }
      });
      created.on('closed', () => {
        window = null; // closing the window keeps the app in the tray
      });
      return;
    }
    if (window.isMinimized()) window.restore();
    window.show();
    window.focus();
  };

  // Menu actions run in the page through its own routes and controls.
  const inPage = (script: string): void => {
    openToday();
    void window?.webContents.executeJavaScript(script, true).catch(() => undefined);
  };
  const go = (hash: string): void => inPage(`location.hash = ${JSON.stringify(hash)};`);
  const menuActions = {
    openSettings: () => go('#/settings'),
    newConversation: () => go('#/new'),
    openToday: () => go('#/today'),
    openReceipt: () => go('#/receipt'),
    lock: () => inPage(`document.querySelector('header button[aria-label="Lock"]')?.click();`),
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
      const { body, vaultId, requestId } = splitInvokeParams(params);
      composed ??= composeDesktop(join(app.getPath('userData'), 'lifeos'));
      const envelope = await composed.handle({
        method: httpMethod,
        path,
        body,
        query: {},
        context: {
          actorId: 'owner',
          vaultId,
          // A page-chosen request id makes a retried write replay instead of running twice.
          requestId: requestId ?? randomUUID(),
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

  // macOS: clicking the dock icon brings the window back.
  app.on('activate', () => openToday());
  app.on('second-instance', () => openToday());

  app.whenReady().then(() => {
    app.setAboutPanelOptions({
      applicationName: 'Life OS',
      applicationVersion: app.getVersion(),
      copyright: 'Local-first. Your data stays on this computer.',
    });
    Menu.setApplicationMenu(Menu.buildFromTemplate(appMenuTemplate(process.platform, menuActions, { developer: !app.isPackaged }) as Electron.MenuItemConstructorOptions[]));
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
