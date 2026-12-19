import { useEffect, useState, useSyncExternalStore } from 'react';
import { withViewTransition } from '../../motion/view-transition.js';

// Theme setting: System, Light or Dark. Stored on this device only. The
// resolved theme is written to <html data-theme>; index.html does the same
// before first paint so Electron and Capacitor never flash the wrong theme.
// Keep THEME_STORAGE_KEY in step with the inline script in apps/web/index.html.

export type ThemeSetting = 'system' | 'light' | 'dark';
export type ResolvedTheme = 'light' | 'dark';

export const THEME_STORAGE_KEY = 'lifeos.theme';
const DARK_QUERY = '(prefers-color-scheme: dark)';

export function isThemeSetting(value: unknown): value is ThemeSetting {
  return value === 'system' || value === 'light' || value === 'dark';
}

export function readThemeSetting(storage: Pick<Storage, 'getItem'> | undefined = safeStorage()): ThemeSetting {
  const stored = storage?.getItem(THEME_STORAGE_KEY);
  return isThemeSetting(stored) ? stored : 'system';
}

export function resolveTheme(setting: ThemeSetting, prefersDark: boolean): ResolvedTheme {
  if (setting === 'system') return prefersDark ? 'dark' : 'light';
  return setting;
}

function safeStorage(): Storage | undefined {
  try {
    return typeof localStorage === 'undefined' ? undefined : localStorage;
  } catch {
    return undefined;
  }
}

function prefersDark(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia(DARK_QUERY).matches;
}

export function applyTheme(resolved: ResolvedTheme): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  if (root.getAttribute('data-theme') === resolved) return;
  // A cross-fade between themes (D-motion); no transition on first paint or with reduced motion.
  if (!root.hasAttribute('data-theme')) root.setAttribute('data-theme', resolved);
  else withViewTransition(() => root.setAttribute('data-theme', resolved));
}

export interface ThemeState {
  setting: ThemeSetting;
  resolved: ResolvedTheme;
  setSetting: (next: ThemeSetting) => void;
}

// One shared store, so every theme control on screen shows the same choice.
const listeners = new Set<() => void>();
let currentSetting: ThemeSetting | null = null;

function getSetting(): ThemeSetting {
  if (currentSetting === null) currentSetting = readThemeSetting();
  return currentSetting;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function setThemeSetting(next: ThemeSetting): void {
  currentSetting = next;
  try {
    safeStorage()?.setItem(THEME_STORAGE_KEY, next);
  } catch {
    // Storage can be unavailable (private mode); the choice still applies now.
  }
  for (const listener of listeners) listener();
}

/** Read and change the theme. Follows the system setting live when on System. */
export function useTheme(): ThemeState {
  const setting = useSyncExternalStore(subscribe, getSetting, () => 'system' as const);
  const [systemDark, setSystemDark] = useState<boolean>(() => prefersDark());

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const query = window.matchMedia(DARK_QUERY);
    const onChange = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);

  const resolved = resolveTheme(setting, systemDark);
  useEffect(() => applyTheme(resolved), [resolved]);

  return { setting, resolved, setSetting: setThemeSetting };
}
