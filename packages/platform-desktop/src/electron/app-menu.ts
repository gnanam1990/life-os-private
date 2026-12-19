// The application menu as plain data: main.ts hands it to
// Menu.buildFromTemplate. Electron's default menu links to electronjs.org and
// offers reload and developer tools; this one does neither in a packaged app.

export interface MenuItemSpec {
  label?: string;
  role?: string;
  type?: 'separator';
  accelerator?: string;
  click?: () => void;
  submenu?: MenuItemSpec[];
}

export interface MenuActions {
  openSettings(): void;
  newConversation(): void;
  openToday(): void;
  openReceipt(): void;
  lock(): void;
}

const separator: MenuItemSpec = { type: 'separator' };

export function appMenuTemplate(platform: string, actions: MenuActions, options: { developer?: boolean } = {}): MenuItemSpec[] {
  const mac = platform === 'darwin';
  const settings: MenuItemSpec = { label: 'Settings…', accelerator: 'CmdOrCtrl+,', click: actions.openSettings };
  const lock: MenuItemSpec = { label: 'Lock Life OS', accelerator: 'CmdOrCtrl+Shift+L', click: actions.lock };

  const appMenu: MenuItemSpec = {
    label: 'Life OS',
    submenu: [
      { role: 'about', label: 'About Life OS' },
      separator,
      settings,
      lock,
      separator,
      { role: 'services' },
      separator,
      { role: 'hide', label: 'Hide Life OS' },
      { role: 'hideOthers' },
      { role: 'unhide' },
      separator,
      { role: 'quit', label: 'Quit Life OS' },
    ],
  };

  const file: MenuItemSpec = {
    label: 'File',
    submenu: mac
      ? [{ label: 'New conversation', accelerator: 'CmdOrCtrl+N', click: actions.newConversation }, separator, { role: 'close' }]
      : [{ label: 'New conversation', accelerator: 'CmdOrCtrl+N', click: actions.newConversation }, separator, settings, lock, separator, { role: 'quit' }],
  };

  const edit: MenuItemSpec = {
    label: 'Edit',
    submenu: [
      { role: 'undo' },
      { role: 'redo' },
      separator,
      { role: 'cut' },
      { role: 'copy' },
      { role: 'paste' },
      { role: 'pasteAndMatchStyle' },
      { role: 'delete' },
      { role: 'selectAll' },
    ],
  };

  const view: MenuItemSpec = {
    label: 'View',
    submenu: [
      { label: 'Today', accelerator: 'CmdOrCtrl+1', click: actions.openToday },
      { label: 'Receipt', accelerator: 'CmdOrCtrl+2', click: actions.openReceipt },
      separator,
      { role: 'resetZoom' },
      { role: 'zoomIn' },
      { role: 'zoomOut' },
      separator,
      { role: 'togglefullscreen' },
      ...(options.developer === true ? [separator, { role: 'reload' }, { role: 'toggleDevTools' }] : []),
    ],
  };

  const windowMenu: MenuItemSpec = { role: 'windowMenu' };

  return mac ? [appMenu, file, edit, view, windowMenu] : [file, edit, view, windowMenu];
}
