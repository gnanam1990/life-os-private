// Telemetry opt-out is set in-process so no launcher can forget it.
process.env['DO_NOT_TRACK'] = '1';

// Electron main process: single instance, tray-resident, key store backed
// database, notifications without amounts. Electron imports stay in this
// file so the testable logic in @lifeos/platform-desktop never loads it.

import { app, BrowserWindow, ipcMain, Notification, Tray, Menu, safeStorage, screen, shell, type WebContents } from 'electron';
import { join } from 'node:path';
import { randomBytes, randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { planOcrWorker, superviseOcrWorker } from './ocr-worker.js';
import { initialWindowSize } from './window-size.js';
import { composeDesktop } from './compose.js';
import { desktopModelConfig, ollamaAnswers } from './model-config.js';
import { coreRequestFromIpc } from './ipc-request.js';
import { modelSetupController } from './model-setup/controller.js';
import type { SetupProgress } from './model-setup/setup.js';
import { BackgroundTrigger, buildNotificationPayload, windowOptions } from '@lifeos/platform-desktop/electron';
import { EncryptedFileSecretStore, PosixAutostart, secretStoreFor, type SecretStore } from '@lifeos/platform-desktop/node';
import { dressMacWindow, macTrayIcon, nameMacApp, setupMacApp } from './mac.js';

const AUTOSTART_LABEL = 'ai.lifeos.app';
const IS_MAC = process.platform === 'darwin';
const PROGRESS_INTERVAL_MS = 250;

function showNotification(payload: { title: string; body: string }, onClick: () => void): void {
  const notification = new Notification({ title: payload.title, body: payload.body });
  notification.on('click', onClick);
  notification.show();
}

function createTray(openToday: () => void): Tray {
  const trayIcon = join(__dirname, '..', 'tray-icon.png');
  const tray = new Tray(IS_MAC ? macTrayIcon(trayIcon) : trayIcon);
  tray.setToolTip('Life OS');
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: 'Open Today', click: openToday },
      { label: 'Quit Life OS', click: () => app.exit(0) },
    ]),
  );
  return tray;
}

// The operating system's key store. macOS: the Keychain. Windows (DPAPI) and Linux (secret
// service): Electron's safeStorage encrypts each value for this user into a file beside the
// vaults. null means no key store, and the core then refuses to open a vault.
function keyStore(): SecretStore | null {
  if (IS_MAC) return secretStoreFor(process.platform);
  // Linux with no keyring falls back to a hard-coded password ('basic_text'): that is plain text.
  const weak = process.platform === 'linux' && safeStorage.getSelectedStorageBackend() === 'basic_text';
  if (!safeStorage.isEncryptionAvailable() || weak) {
    process.stderr.write('lifeos: no operating-system key store available; vaults stay closed\n');
    return null;
  }
  return new EncryptedFileSecretStore(join(app.getPath('userData'), 'key-store.json'), {
    encrypt: (plain) => safeStorage.encryptString(plain),
    decrypt: (data) => safeStorage.decryptString(data),
  });
}

// The page is a local file: it never navigates away or opens a window. An https link the
// owner clicks opens in the default browser.
function lockDownNavigation(contents: WebContents): void {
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

  if (IS_MAC) nameMacApp();

  let window: BrowserWindow | null = null;
  const openWindow = (): BrowserWindow => {
    if (window !== null) {
      window.show();
      window.focus();
      return window;
    }
    const created = new BrowserWindow({
      ...windowOptions(join(__dirname, 'preload.cjs'), { platform: process.platform }),
      // A desktop size on every platform, clamped to the screen (Electron's default is 800x600).
      ...initialWindowSize(screen.getPrimaryDisplay().workAreaSize),
    });
    window = created;
    if (IS_MAC) {
      dressMacWindow(created);
      // macOS opens hidden and appears once the first frame is painted, so it never flashes.
      created.once('ready-to-show', () => {
        created.show();
        created.focus();
      });
    }
    created.loadFile(join(__dirname, '..', 'renderer', 'index.html'));
    created.on('closed', () => {
      window = null; // closing the window keeps the app in the tray
    });
    if (!IS_MAC) {
      created.show();
      created.focus();
    }
    return created;
  };
  const openToday = (): void => {
    openWindow();
  };

  // The invoice reader runs beside the app on 127.0.0.1:8791 with a token made for this run,
  // set before the app is composed so the OCR client carries the same token.
  const ocrPlan = planOcrWorker({
    env: process.env,
    platform: process.platform,
    resourcesPath: app.isPackaged ? process.resourcesPath : null,
    appPath: app.getAppPath(),
    userData: app.getPath('userData'),
    exists: existsSync,
  });
  if (ocrPlan.kind === 'ready') {
    const token = randomBytes(32).toString('hex');
    process.env['LIFEOS_OCR_TOKEN'] = token;
    const reader = superviseOcrWorker(ocrPlan, { spawn, token, env: process.env, log: (line) => process.stderr.write(`${line}\n`) });
    app.on('will-quit', () => reader.stop());
  } else {
    process.stderr.write(`[ocr] ${ocrPlan.fix}\n`);
  }

  let composed: ReturnType<typeof composeDesktop> | null = null;
  // Local first: ask once whether Ollama answers on this device before the app is composed.
  let ollama = ollamaAnswers();
  const compose = async (): Promise<ReturnType<typeof composeDesktop>> => {
    const answers = await ollama;
    composed ??= composeDesktop(join(app.getPath('userData'), 'lifeos'), keyStore(), desktopModelConfig(process.env, answers));
    return composed;
  };
  ipcMain.handle('lifeos:invoke', async (_event, method: unknown, params: unknown) => {
    // The page reaches the composed app-core over this bridge; no network
    // port is opened and the page never sees a credential. Renderer input is
    // untrusted: validate before anything is dereferenced.
    try {
      const request = coreRequestFromIpc(method, params, randomUUID);
      if (request === null) return { ok: false, error: 'MAIN_PROCESS_ERROR' };
      const envelope = await (await compose()).handle(request);
      return { ok: true, value: envelope };
    } catch {
      return { ok: false, error: 'MAIN_PROCESS_ERROR' };
    }
  });

  // Local models: the setup card asks for the status and, on the owner's click only, runs the
  // setup (download from the release, check, create in Ollama). Progress goes to every window.
  let lastProgress = 0;
  const sendProgress = (progress: SetupProgress): void => {
    const now = Date.now();
    if (now - lastProgress < PROGRESS_INTERVAL_MS && progress.done !== 0 && progress.done !== progress.total) return;
    lastProgress = now;
    for (const win of BrowserWindow.getAllWindows()) win.webContents.send('lifeos:models-progress', progress);
  };
  const models = modelSetupController({ dataDir: join(app.getPath('userData'), 'lifeos'), fetch: (url, init) => fetch(url, init), onProgress: sendProgress });
  ipcMain.handle('lifeos:models-status', async () => {
    try {
      return { ok: true, value: await models.status() };
    } catch {
      return { ok: false, error: 'MAIN_PROCESS_ERROR' };
    }
  });
  ipcMain.handle('lifeos:models-setup', async () => {
    const result = await models.start();
    // Ollama answered the setup, so the new models are used at once. An app composed before
    // Ollama was running is composed again on the next request.
    if (result.ok && !(await ollama)) {
      ollama = Promise.resolve(true);
      const old = composed;
      composed = null;
      await old?.dispose().catch(() => undefined);
    }
    return result;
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
      const core = await compose();
      const sender = event.sender;
      const opened = await core.subscribe({ vaultId: vault, actorId: 'owner' }, match[1] as string, from, (frame) => {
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
  // Launching the app again brings the running window forward.
  app.on('second-instance', () => openToday());
  app.on('web-contents-created', (_event, contents) => lockDownNavigation(contents));

  app.whenReady().then(() => {
    const trigger = new BackgroundTrigger(() => {
      showNotification(buildNotificationPayload({ kind: 'watch-updated' }), openToday);
    });
    trigger.start();
    if (IS_MAC) setupMacApp(openWindow);
    createTray(openToday);
    syncAutostart();
    openToday();
  });
}

main();
