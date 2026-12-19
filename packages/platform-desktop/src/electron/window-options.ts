// BrowserWindow preferences: the page never reaches Node APIs.
// On macOS the window also gets the unified inset title bar, a desktop
// size, and the theme page colour before first paint. Windows and Linux
// keep the plain options.

export type PageTheme = 'light' | 'dark';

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
  titleBarStyle?: 'hiddenInset';
  trafficLightPosition?: { x: number; y: number };
}

export interface WindowPlatform {
  platform: string;
  dark: boolean;
}

// The traffic lights sit centred in the shell's 56px top band and over the 80px rail.
export const MAC_TRAFFIC_LIGHT_POSITION = { x: 16, y: 20 } as const;

const MAC_WIDTH = 1280;
const MAC_HEIGHT = 820;
// Above Tailwind's md breakpoint (768px), so the rail, not the phone layout, shows.
const MAC_MIN_WIDTH = 900;
const MAC_MIN_HEIGHT = 600;

// Keep in step with --lo-page in apps/web/src/styles/tokens.css (a test checks it).
const PAGE_BACKGROUND: Record<PageTheme, string> = { light: '#f5f5f5', dark: '#171717' };

export function pageBackground(theme: PageTheme): string {
  return PAGE_BACKGROUND[theme];
}

/** The page reports its resolved theme; anything but 'light' or 'dark' is ignored. */
export function parseThemeReport(value: unknown): PageTheme | null {
  return value === 'light' || value === 'dark' ? value : null;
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
    backgroundColor: pageBackground(host.dark ? 'dark' : 'light'),
    titleBarStyle: 'hiddenInset',
    trafficLightPosition: { ...MAC_TRAFFIC_LIGHT_POSITION },
  };
}
