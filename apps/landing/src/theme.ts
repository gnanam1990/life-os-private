// Theme choice for the landing page. The visitor's system setting wins until
// they press the theme button; the choice is then kept in localStorage.

export type Theme = 'light' | 'dark';

export const THEME_KEY = 'lifeos.landing.theme';

export function readStoredTheme(value: string | null): Theme | null {
  return value === 'light' || value === 'dark' ? value : null;
}

export function resolveTheme(stored: string | null, systemDark: boolean): Theme {
  return readStoredTheme(stored) ?? (systemDark ? 'dark' : 'light');
}

export function nextTheme(current: Theme): Theme {
  return current === 'dark' ? 'light' : 'dark';
}

/**
 * Media query for the dark <source> of every themed screenshot. With no stored
 * choice the browser picks by system setting, so the first download already
 * matches; after a choice the query is pinned on or off. `scope` limits a
 * source to a viewport range, for screenshots chosen by screen size.
 */
export function darkSourceMedia(stored: Theme | null, scope?: string): string {
  if (stored === 'light') return 'not all';
  if (stored === 'dark') return scope ?? 'all';
  return scope ? `${scope} and (prefers-color-scheme: dark)` : '(prefers-color-scheme: dark)';
}
