// BrowserWindow preferences: the page never reaches Node APIs.

export interface WindowOptions {
  webPreferences: {
    contextIsolation: true;
    nodeIntegration: false;
    sandbox: true;
    preload: string;
  };
}

export function windowOptions(preloadPath = 'preload.cjs'): WindowOptions {
  return {
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      preload: preloadPath,
    },
  };
}
