// BrowserWindow preferences: the page never reaches Node APIs.
// On macOS the window also gets the unified inset title bar, a desktop
// size and the system sidebar material behind the page. Windows and Linux
// keep the plain options.

export type ThemeSetting = 'system' | 'light' | 'dark';

export interface WindowOptions {
  webPreferences: {
    contextIsolation: true;
    nodeIntegration: false;
    sandbox: true;
    preload: string;
  };
  width?: number;
  height?: number;
  minWidth?: number;
  minHeight?: number;
  show?: boolean;
  backgroundColor?: string;
  vibrancy?: 'sidebar';
  visualEffectState?: 'followWindow';
  titleBarStyle?: 'hiddenInset';
  trafficLightPosition?: { x: number; y: number };
}

export interface WindowPlatform {
  platform: string;
}

// The traffic lights sit centred in the shell's 56px top band and over the 80px rail.
export const MAC_TRAFFIC_LIGHT_POSITION = { x: 16, y: 20 } as const;

const MAC_WIDTH = 1280;
const MAC_HEIGHT = 820;
// Above Tailwind's md breakpoint (768px), so the rail, not the phone layout, shows.
const MAC_MIN_WIDTH = 900;
const MAC_MIN_HEIGHT = 600;

// Fully transparent: the page paints its own content panel, and the sidebar
// material shows wherever it leaves the window uncovered.
const MAC_CLEAR = '#00000000';

// Same key as THEME_STORAGE_KEY in apps/web/src/components/app-shell/theme.ts (a test checks it).
export const THEME_SETTING_KEY = 'lifeos.theme';

/** The page reports its theme setting; anything but System, Light or Dark is ignored. */
export function parseThemeSetting(value: unknown): ThemeSetting | null {
  return value === 'system' || value === 'light' || value === 'dark' ? value : null;
}

export function windowOptions(preloadPath = 'preload.cjs', host?: WindowPlatform): WindowOptions {
  const base: WindowOptions = {
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      preload: preloadPath,
    },
  };
  if (host?.platform !== 'darwin') return base;
  return {
    ...base,
    width: MAC_WIDTH,
    height: MAC_HEIGHT,
    minWidth: MAC_MIN_WIDTH,
    minHeight: MAC_MIN_HEIGHT,
    show: false,
    backgroundColor: MAC_CLEAR,
    vibrancy: 'sidebar',
    visualEffectState: 'followWindow',
    titleBarStyle: 'hiddenInset',
    trafficLightPosition: { ...MAC_TRAFFIC_LIGHT_POSITION },
  };
}
