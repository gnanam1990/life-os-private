import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  MAC_CHROME_CSS,
  MAC_FULLSCREEN_CSS,
  MAC_TRAFFIC_LIGHT_POSITION,
  macAppMenuTemplate,
  parseThemeSetting,
  THEME_SETTING_KEY,
  windowOptions,
} from '../electron/index.js';

const repo = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..');

describe('macOS window options', () => {
  it('uses the unified inset title bar with the traffic lights inside the top band', () => {
    const options = windowOptions('preload.cjs', { platform: 'darwin' });
    expect(options.titleBarStyle).toBe('hiddenInset');
    expect(options.trafficLightPosition).toEqual(MAC_TRAFFIC_LIGHT_POSITION);
  });

  it('opens at a desktop size with a minimum that keeps the navigation rail on screen', () => {
    const options = windowOptions('preload.cjs', { platform: 'darwin' });
    expect(options.width).toBeGreaterThanOrEqual(1200);
    expect(options.height).toBeGreaterThanOrEqual(780);
    // The rail appears from 768px (Tailwind md); below it the shell switches to the phone layout.
    expect(options.minWidth).toBeGreaterThanOrEqual(768);
    expect(options.minHeight).toBeGreaterThanOrEqual(560);
  });

  it('backs the window with the macOS sidebar material, dimmed with the window like Finder', () => {
    const options = windowOptions('preload.cjs', { platform: 'darwin' });
    expect(options.vibrancy).toBe('sidebar');
    expect(options.visualEffectState).toBe('followWindow');
    // Fully transparent, so the material shows wherever the page leaves it uncovered.
    expect(options.backgroundColor).toBe('#00000000');
    // Shown only after the first paint.
    expect(options.show).toBe(false);
  });

  it('keeps the page sandboxed on macOS', () => {
    const { webPreferences } = windowOptions('preload.cjs', { platform: 'darwin' });
    expect(webPreferences).toEqual({ contextIsolation: true, nodeIntegration: false, sandbox: true, preload: 'preload.cjs' });
  });

  it('leaves Windows and Linux windows exactly as before', () => {
    for (const platform of ['win32', 'linux']) {
      expect(windowOptions('p.cjs', { platform })).toEqual(windowOptions('p.cjs'));
    }
    expect(Object.keys(windowOptions('p.cjs'))).toEqual(['webPreferences']);
  });
});

describe('theme setting reported by the page', () => {
  it('accepts only System, Light or Dark', () => {
    expect(parseThemeSetting('system')).toBe('system');
    expect(parseThemeSetting('light')).toBe('light');
    expect(parseThemeSetting('dark')).toBe('dark');
    for (const bad of ['', 'DARK', 'auto', null, undefined, 1, { theme: 'dark' }]) {
      expect(parseThemeSetting(bad)).toBeNull();
    }
  });

  it('uses the storage key and values of the web theme setting', () => {
    const theme = readFileSync(join(repo, 'apps', 'web', 'src', 'components', 'app-shell', 'theme.ts'), 'utf8');
    expect(theme).toContain(`THEME_STORAGE_KEY = '${THEME_SETTING_KEY}'`);
    expect(theme).toContain("export type ThemeSetting = 'system' | 'light' | 'dark';");
  });
});

describe('macOS menu bar', () => {
  const template = macAppMenuTemplate({ appName: 'Life OS', openSettings: () => {}, newConversation: () => {}, isDev: false });
  const flat = template.flatMap((menu) => [menu, ...(menu.submenu ?? [])]);

  it('starts with the app menu named after the product, ending in Quit', () => {
    expect(template[0]?.label).toBe('Life OS');
    expect(template[0]?.submenu?.at(-1)?.role).toBe('quit');
    expect(flat.some((item) => item.role === 'about')).toBe(true);
    expect(flat.some((item) => item.role === 'hide')).toBe(true);
  });

  it('opens Settings with Command-comma and a new conversation with Command-N', () => {
    const calls: string[] = [];
    const wired = macAppMenuTemplate({
      appName: 'Life OS',
      openSettings: () => calls.push('settings'),
      newConversation: () => calls.push('new'),
      isDev: false,
    }).flatMap((menu) => menu.submenu ?? []);
    wired.find((item) => item.accelerator === 'CommandOrControl+,')?.click?.();
    wired.find((item) => item.accelerator === 'CommandOrControl+N')?.click?.();
    expect(calls).toEqual(['settings', 'new']);
  });

  it('has the standard Edit commands so copy, paste and undo work in text fields', () => {
    const edit = template.find((menu) => menu.role === 'editMenu' || menu.label === 'Edit');
    const roles = (edit?.submenu ?? []).map((item) => item.role);
    expect(roles).toEqual(expect.arrayContaining(['undo', 'redo', 'cut', 'copy', 'paste', 'selectAll']));
  });

  it('has a Window menu and offers developer tools only in a development build', () => {
    expect(template.some((menu) => menu.role === 'windowMenu')).toBe(true);
    expect(flat.some((item) => item.role === 'toggleDevTools')).toBe(false);
    const dev = macAppMenuTemplate({ appName: 'Life OS', openSettings: () => {}, newConversation: () => {}, isDev: true });
    expect(dev.flatMap((menu) => menu.submenu ?? []).some((item) => item.role === 'toggleDevTools')).toBe(true);
  });
});

describe('macOS window chrome stylesheet', () => {
  it('makes the top bar a drag region while its controls stay clickable', () => {
    const rules = [...MAC_CHROME_CSS.matchAll(/([^{}]+)\{([^}]*)\}/g)].map((m) => ({ selectors: m[1] ?? '', body: m[2] ?? '' }));
    const drag = rules.find((rule) => /-webkit-app-region:\s*drag/.test(rule.body));
    const noDrag = rules.find((rule) => /-webkit-app-region:\s*no-drag/.test(rule.body));
    expect(drag?.selectors).toContain('[data-testid="chat-shell"] header');
    expect(noDrag?.selectors).toContain('[data-testid="chat-shell"] header :is(button');
  });

  it('clears the traffic lights in the rail, the sidebar and the left drawer', () => {
    expect(MAC_CHROME_CSS).toContain('nav[aria-label="Rail"]');
    expect(MAC_CHROME_CSS).toContain('aside[aria-label="Sidebar"]');
    expect(MAC_CHROME_CSS).toContain('[data-vaul-drawer-direction="left"]');
  });

  it('lets the material show through the sidebar and rail, and only once the shell is on screen', () => {
    const rules = [...MAC_CHROME_CSS.matchAll(/([^{}]+)\{([^}]*)\}/g)].map((m) => ({ selectors: m[1] ?? '', body: m[2] ?? '' }));
    const clear = rules.filter((rule) => /background(-color)?:\s*transparent/.test(rule.body)).map((rule) => rule.selectors).join(',');
    expect(clear).toContain('aside[aria-label="Sidebar"]');
    expect(clear).toContain('nav[aria-label="Rail"]');
    // Setup, lock and error screens have no shell: they keep their opaque page.
    expect(clear).toMatch(/html:has\(\[data-testid="chat-shell"\]\)/);
    expect(clear).not.toMatch(/(^|,)\s*html\s*(,|$)/);
  });

  it('keeps the content on an opaque page-coloured panel', () => {
    const rules = [...MAC_CHROME_CSS.matchAll(/([^{}]+)\{([^}]*)\}/g)].map((m) => ({ selectors: m[1] ?? '', body: m[2] ?? '' }));
    const panel = rules.find((rule) => rule.selectors.includes(':has(> main)'));
    expect(panel?.body).toMatch(/background(-color)?:\s*var\(--lo-page\)/);
  });

  it('in full screen, drops the panel inset and gives the brand rows back their mark', () => {
    // display-mode: fullscreen does not match an Electron full-screen window; the host swaps this sheet in.
    expect(MAC_CHROME_CSS).not.toContain('display-mode');
    const rules = [...MAC_FULLSCREEN_CSS.matchAll(/([^{}]+)\{([^}]*)\}/g)].map((m) => ({ selectors: m[1] ?? '', body: m[2] ?? '' }));
    const panel = rules.find((rule) => rule.selectors.includes(':has(> main)'));
    expect(panel?.body).toMatch(/margin:\s*0/);
    expect(panel?.body).toMatch(/border-radius:\s*0/);
    const restored = rules.filter((rule) => /revert-layer/.test(rule.body)).map((rule) => rule.selectors).join(',');
    expect(restored).toContain('aside[aria-label="Sidebar"]');
    expect(restored).toContain('nav[aria-label="Rail"]');
  });

  it('targets landmarks that the web shell still renders', () => {
    // The stylesheet lives with the desktop host; this fails if the shell markup it relies on moves.
    const shell = readFileSync(join(repo, 'apps', 'web', 'src', 'chat', 'chat-shell.tsx'), 'utf8');
    const sidebar = readFileSync(join(repo, 'apps', 'web', 'src', 'chat', 'sidebar', 'sidebar.tsx'), 'utf8');
    expect(shell).toContain('data-testid="chat-shell"');
    expect(shell).toContain('aria-label="Rail"');
    expect(shell).toContain('aria-label="Sidebar"');
    expect(shell).toMatch(/<header className="flex h-14/);
    expect(shell).toMatch(/<nav aria-label="Rail"[^>]*>\s*<div className="flex h-12/);
    expect(sidebar).toMatch(/<div className="flex h-full min-h-0 flex-col">\s*<div className="flex h-14/);
    // The content column is the shell's child that holds <main>.
    expect(shell).toMatch(/<div className="flex min-w-0 flex-1 flex-col">\s*<header/);
    expect(shell).toContain('<main id="main"');
  });
});
