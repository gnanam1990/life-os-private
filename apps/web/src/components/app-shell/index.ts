// The app frame: sidebar / rail / tab bar, top bar controls, page header.
// See app-shell.tsx for usage and docs/CUSTOMISE.md for adding a nav item.

export { AppShell } from './app-shell.js';
export type { AppShellProps } from './app-shell.js';
export type { ShellNavItem, ShellAction } from './nav.js';
export { TopBarControls } from './top-bar.js';
export type { TopBarControlsProps, PrivateDisplayControl, ApprovalsControl } from './top-bar.js';
export { PageHeader, Section, Banner } from './page-parts.js';
export type { PageHeaderProps, BannerKind } from './page-parts.js';
export { ThemeMenu } from './theme-control.js';
export { ThemeSegmented } from './theme-segmented.js';
export { useTheme, readThemeSetting, resolveTheme, setThemeSetting, THEME_STORAGE_KEY } from './theme.js';
export type { ThemeSetting, ResolvedTheme } from './theme.js';
