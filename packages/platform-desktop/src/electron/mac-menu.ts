// The macOS menu bar as plain data, so it can be tested without Electron.
// main.ts hands the result to Menu.buildFromTemplate on darwin only.

export interface MenuItemSpec {
  label?: string;
  role?: string;
  type?: 'separator';
  accelerator?: string;
  click?: () => void;
  submenu?: MenuItemSpec[];
}

export interface MacMenuHandlers {
  appName: string;
  openSettings: () => void;
  newConversation: () => void;
  // Reload and developer tools appear only when running from source.
  isDev: boolean;
}

const SEPARATOR: MenuItemSpec = { type: 'separator' };

function appMenu(handlers: MacMenuHandlers): MenuItemSpec {
  return {
    label: handlers.appName,
    submenu: [
      { role: 'about', label: `About ${handlers.appName}` },
      SEPARATOR,
      { label: 'Settings…', accelerator: 'CommandOrControl+,', click: handlers.openSettings },
      SEPARATOR,
      { role: 'services' },
      SEPARATOR,
      { role: 'hide', label: `Hide ${handlers.appName}` },
      { role: 'hideOthers' },
      { role: 'unhide' },
      SEPARATOR,
      { role: 'quit', label: `Quit ${handlers.appName}` },
    ],
  };
}

function viewMenu(isDev: boolean): MenuItemSpec {
  const devItems: MenuItemSpec[] = isDev ? [{ role: 'reload' }, { role: 'toggleDevTools' }, SEPARATOR] : [];
  return {
    label: 'View',
    submenu: [...devItems, { role: 'resetZoom' }, { role: 'zoomIn' }, { role: 'zoomOut' }, SEPARATOR, { role: 'togglefullscreen' }],
  };
}

export function macAppMenuTemplate(handlers: MacMenuHandlers): MenuItemSpec[] {
  return [
    appMenu(handlers),
    {
      label: 'File',
      submenu: [{ label: 'New Conversation', accelerator: 'CommandOrControl+N', click: handlers.newConversation }, SEPARATOR, { role: 'close' }],
    },
    {
      label: 'Edit',
      submenu: [
        { role: 'undo' },
        { role: 'redo' },
        SEPARATOR,
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'pasteAndMatchStyle' },
        { role: 'delete' },
        { role: 'selectAll' },
      ],
    },
    viewMenu(handlers.isDev),
    { role: 'windowMenu' },
  ];
}
