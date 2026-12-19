// macOS integration for the desktop shell: product name, menu bar, dock,
// window chrome, window appearance from the theme setting and the text context menu.
// main.ts calls these on darwin only; Windows and Linux are unchanged.

import { app, BrowserWindow, ipcMain, Menu, nativeImage, nativeTheme, type MenuItemConstructorOptions } from 'electron';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { MAC_CHROME_CSS, MAC_FULLSCREEN_CSS, macAppMenuTemplate, parseThemeSetting } from '@lifeos/platform-desktop/electron';

export const PRODUCT_NAME = 'Life OS';
const RESOURCES = join(__dirname, '..', 'resources', 'mac');
// Fixed routes the menu bar opens. Never built from page input.
const SETTINGS_HASH = '#/settings';
const NEW_CONVERSATION_HASH = '#/new';

/** Before app ready: the menu bar, About panel and user data folder use the product name. */
export function nameMacApp(): void {
  app.setName(PRODUCT_NAME);
  // Electron fixes the user data path before setName runs. Run from source it would be
  // ~/Library/Application Support/Electron; use the folder the packaged app uses.
  app.setPath('userData', join(app.getPath('appData'), PRODUCT_NAME));
  app.setAboutPanelOptions({ applicationName: PRODUCT_NAME });
}

/**
 * The tray icon is a template image, so macOS tints it for a light or dark menu bar.
 * The icon artwork is owned by the brand work and lands in resources/mac; until it does,
 * the shared tray icon is used so the tray is never empty.
 */
export function macTrayIcon(fallback: string): Electron.NativeImage {
  const template = join(RESOURCES, 'trayTemplate.png');
  if (!existsSync(template)) return nativeImage.createFromPath(fallback);
  const icon = nativeImage.createFromPath(template);
  icon.setTemplateImage(true);
  return icon;
}

function goTo(window: BrowserWindow, hash: typeof SETTINGS_HASH | typeof NEW_CONVERSATION_HASH): void {
  const set = (): void => {
    void window.webContents.executeJavaScript(`window.location.hash = ${JSON.stringify(hash)};`);
  };
  if (window.webContents.isLoading()) window.webContents.once('did-finish-load', set);
  else set();
}

/** After app ready: menu bar, dock icon when running from source, and reopening from the dock. */
export function setupMacApp(openWindow: () => BrowserWindow): void {
  const template = macAppMenuTemplate({
    appName: PRODUCT_NAME,
    openSettings: () => goTo(openWindow(), SETTINGS_HASH),
    newConversation: () => goTo(openWindow(), NEW_CONVERSATION_HASH),
    isDev: !app.isPackaged,
  });
  Menu.setApplicationMenu(Menu.buildFromTemplate(template as MenuItemConstructorOptions[]));
  // A packaged app takes its icon from the bundle; from source the dock would show Electron's.
  const devIcon = join(RESOURCES, 'icon.png');
  if (!app.isPackaged && existsSync(devIcon)) app.dock?.setIcon(devIcon);
  // Clicking the dock icon with no window open brings Today back.
  app.on('activate', () => {
    openWindow();
  });
  // The page reports its theme setting (System, Light or Dark). The window's appearance,
  // and so the sidebar material, follows it: a dark page never sits on a light sidebar.
  // System hands the choice back to macOS, which the page then follows too.
  ipcMain.on('lifeos:theme-setting', (_event, value: unknown) => {
    const setting = parseThemeSetting(value);
    if (setting !== null && nativeTheme.themeSource !== setting) nativeTheme.themeSource = setting;
  });
}

function contextMenuFor(window: BrowserWindow, params: Electron.ContextMenuParams): MenuItemConstructorOptions[] {
  const suggestions: MenuItemConstructorOptions[] = params.dictionarySuggestions.slice(0, 5).map((word) => ({
    label: word,
    click: () => window.webContents.replaceMisspelling(word),
  }));
  if (suggestions.length > 0) suggestions.push({ type: 'separator' });
  if (params.isEditable) {
    return [...suggestions, { role: 'cut' }, { role: 'copy' }, { role: 'paste' }, { type: 'separator' }, { role: 'selectAll' }];
  }
  return params.selectionText.trim().length > 0 ? [{ role: 'copy' }] : [];
}

/** Per window: inset title bar and material styles, the full-screen variant and the text context menu. */
export function dressMacWindow(window: BrowserWindow): void {
  let fullScreenKey: Promise<string> | null = null;
  const showFullScreen = (on: boolean): void => {
    if (on && fullScreenKey === null) {
      fullScreenKey = window.webContents.insertCSS(MAC_FULLSCREEN_CSS);
    } else if (!on && fullScreenKey !== null) {
      const key = fullScreenKey;
      fullScreenKey = null;
      void key.then((k) => window.webContents.removeInsertedCSS(k));
    }
  };
  window.webContents.on('dom-ready', () => {
    void window.webContents.insertCSS(MAC_CHROME_CSS);
    // A reload drops inserted sheets; put the full-screen one back if still in full screen.
    fullScreenKey = null;
    showFullScreen(window.isFullScreen());
  });
  window.on('enter-full-screen', () => showFullScreen(true));
  window.on('leave-full-screen', () => showFullScreen(false));
  window.webContents.on('context-menu', (_event, params) => {
    const items = contextMenuFor(window, params);
    if (items.length > 0) Menu.buildFromTemplate(items).popup({ window });
  });
}
