import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  MAC_CHROME_CSS,
  MAC_TRAFFIC_LIGHT_POSITION,
  macAppMenuTemplate,
  pageBackground,
  parseThemeReport,
  windowOptions,
} from '../electron/index.js';

const repo = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..');

describe('macOS window options', () => {
  it('uses the unified inset title bar with the traffic lights inside the top band', () => {
    const options = windowOptions('preload.cjs', { platform: 'darwin', dark: false });
    expect(options.titleBarStyle).toBe('hiddenInset');
    expect(options.trafficLightPosition).toEqual(MAC_TRAFFIC_LIGHT_POSITION);
  });

  it('opens at a desktop size with a minimum that keeps the navigation rail on screen', () => {
    const options = windowOptions('preload.cjs', { platform: 'darwin', dark: false });
    expect(options.width).toBeGreaterThanOrEqual(1200);
    expect(options.height).toBeGreaterThanOrEqual(780);
    // The rail appears from 768px (Tailwind md); below it the shell switches to the phone layout.
    expect(options.minWidth).toBeGreaterThanOrEqual(768);
    expect(options.minHeight).toBeGreaterThanOrEqual(560);
  });

  it('waits for the first paint and paints the theme page colour, so no white flash shows', () => {
    expect(windowOptions('preload.cjs', { platform: 'darwin', dark: false })).toMatchObject({ show: false, backgroundColor: '#f5f5f5' });
    expect(windowOptions('preload.cjs', { platform: 'darwin', dark: true })).toMatchObject({ show: false, backgroundColor: '#171717' });
  });

  it('keeps the page sandboxed on macOS', () => {
    const { webPreferences } = windowOptions('preload.cjs', { platform: 'darwin', dark: true });
    expect(webPreferences).toEqual({ contextIsolation: true, nodeIntegration: false, sandbox: true, preload: 'preload.cjs' });
  });

  it('leaves Windows and Linux windows exactly as before', () => {
    for (const platform of ['win32', 'linux']) {
      expect(windowOptions('p.cjs', { platform, dark: true })).toEqual(windowOptions('p.cjs'));
    }
    expect(Object.keys(windowOptions('p.cjs'))).toEqual(['webPreferences']);
  });

  it('matches the page colours in apps/web tokens', () => {
    const tokens = readFileSync(join(repo, 'apps', 'web', 'src', 'styles', 'tokens.css'), 'utf8');
    const light = /:root,\s*\[data-theme='light'\]\s*\{[^}]*--lo-page:\s*(#[0-9a-f]{6})/i.exec(tokens)?.[1];
    const dark = /\[data-theme='dark'\]\s*\{[^}]*--lo-page:\s*(#[0-9a-f]{6})/i.exec(tokens)?.[1];
    expect(pageBackground('light')).toBe(light);
    expect(pageBackground('dark')).toBe(dark);
  });
});

describe('theme report from the page', () => {
  it('accepts only light or dark', () => {
    expect(parseThemeReport('light')).toBe('light');
    expect(parseThemeReport('dark')).toBe('dark');
    for (const bad of ['system', '', 'DARK', null, undefined, 1, { theme: 'dark' }]) {
      expect(parseThemeReport(bad)).toBeNull();
    }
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
  });
});
