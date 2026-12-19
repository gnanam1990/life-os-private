// BrowserWindow options: the page never reaches Node APIs. Pure data, so the
// shape is tested without Electron.

export interface WindowBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface WindowOptions {
  title: string;
  width: number;
  height: number;
  x?: number;
  y?: number;
  minWidth: number;
  minHeight: number;
  show: boolean;
  backgroundColor: string;
  titleBarStyle?: 'hiddenInset';
  trafficLightPosition?: { x: number; y: number };
  webPreferences: {
    contextIsolation: true;
    nodeIntegration: false;
    sandbox: true;
    preload: string;
    spellcheck: boolean;
  };
}

export interface WindowContext {
  platform: string;
  // The system appearance; the page sets its own theme before first paint.
  dark: boolean;
  bounds?: WindowBounds | null;
}

// Page colours from apps/web/src/styles/tokens.css (--color-page, light and dark).
export const PAGE_LIGHT = '#f5f5f5';
export const PAGE_DARK = '#171717';

// The navigation rail is 80px and shows from 768px; below 960px the content
// column gets narrower than the forms are drawn for.
export const MIN_WIDTH = 960;
export const MIN_HEIGHT = 600;
const DEFAULT_WIDTH = 1280;
const DEFAULT_HEIGHT = 820;

export function windowOptions(preloadPath = 'preload.cjs', context: WindowContext = { platform: 'other', dark: false }): WindowOptions {
  const options: WindowOptions = {
    title: 'Life OS',
    width: context.bounds?.width ?? DEFAULT_WIDTH,
    height: context.bounds?.height ?? DEFAULT_HEIGHT,
    minWidth: MIN_WIDTH,
    minHeight: MIN_HEIGHT,
    // Shown on ready-to-show, painted in the page colour: no white flash.
    show: false,
    backgroundColor: context.dark ? PAGE_DARK : PAGE_LIGHT,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      preload: preloadPath,
      spellcheck: true,
    },
  };
  if (context.bounds) {
    options.x = context.bounds.x;
    options.y = context.bounds.y;
  }
  if (context.platform === 'darwin') {
    // The content runs under the title bar; the traffic lights sit in the
    // 56px top bar row, centred on it (12px lights at y 20 → centre 26–28).
    options.titleBarStyle = 'hiddenInset';
    options.trafficLightPosition = { x: 20, y: 20 };
  }
  return options;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

// Saved bounds come from a file on disk: check them, keep them on a display
// that still exists, and fit them to it.
export function restoreBounds(saved: unknown, displays: readonly WindowBounds[]): WindowBounds | null {
  if (saved === null || typeof saved !== 'object') return null;
  const { x, y, width, height } = saved as Record<string, unknown>;
  if (!isFiniteNumber(x) || !isFiniteNumber(y) || !isFiniteNumber(width) || !isFiniteNumber(height)) return null;
  const display = displays.find((d) => x >= d.x && x < d.x + d.width && y >= d.y && y < d.y + d.height);
  if (display === undefined) return null;
  const w = Math.round(Math.min(Math.max(width, MIN_WIDTH), display.width));
  const h = Math.round(Math.min(Math.max(height, MIN_HEIGHT), display.height));
  const nx = Math.round(Math.min(x, display.x + display.width - w));
  const ny = Math.round(Math.min(y, display.y + display.height - h));
  return { x: nx, y: ny, width: w, height: h };
}
