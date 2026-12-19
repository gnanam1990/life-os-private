import { describe, expect, it } from 'vitest';
import {
  appMenuTemplate,
  macChromeCss,
  MAC_CHROME_SELECTORS,
  restoreBounds,
  splitInvokeParams,
  IpcTransport,
  windowOptions,
  type MenuItemSpec,
} from '../electron/index.js';

const noop = (): void => {};
const actions = { openSettings: noop, newConversation: noop, openToday: noop, openReceipt: noop, lock: noop };

function flatten(items: readonly MenuItemSpec[]): MenuItemSpec[] {
  return items.flatMap((item) => [item, ...flatten(item.submenu ?? [])]);
}

describe('window options on macOS', () => {
  it('uses the inset title bar with the traffic lights centred on the 56px top bar', () => {
    const options = windowOptions('preload.cjs', { platform: 'darwin', dark: false });
    expect(options.titleBarStyle).toBe('hiddenInset');
    expect(options.trafficLightPosition).toEqual({ x: 20, y: 20 });
  });

  it('opens hidden on the page colour so the window never flashes white', () => {
    expect(windowOptions('p', { platform: 'darwin', dark: false })).toMatchObject({ show: false, backgroundColor: '#f5f5f5' });
    expect(windowOptions('p', { platform: 'darwin', dark: true })).toMatchObject({ show: false, backgroundColor: '#171717' });
  });

  it('keeps the window wide enough for the navigation rail', () => {
    const options = windowOptions('p', { platform: 'darwin', dark: false });
    expect(options.minWidth).toBeGreaterThanOrEqual(960);
    expect(options.minHeight).toBeGreaterThanOrEqual(600);
  });

  it('leaves the native frame alone on other platforms and keeps the sandbox everywhere', () => {
    for (const platform of ['win32', 'linux']) {
      const options = windowOptions('p', { platform, dark: false });
      expect(options.titleBarStyle).toBeUndefined();
      expect(options.trafficLightPosition).toBeUndefined();
      expect(options.webPreferences).toMatchObject({ contextIsolation: true, nodeIntegration: false, sandbox: true });
    }
  });

  it('applies restored bounds', () => {
    const options = windowOptions('p', { platform: 'darwin', dark: false, bounds: { x: 10, y: 20, width: 1100, height: 700 } });
    expect(options).toMatchObject({ x: 10, y: 20, width: 1100, height: 700 });
  });
});

describe('restoreBounds', () => {
  const displays = [{ x: 0, y: 0, width: 1440, height: 875 }];

  it('returns saved bounds that sit on a display', () => {
    expect(restoreBounds({ x: 100, y: 80, width: 1200, height: 760 }, displays)).toEqual({ x: 100, y: 80, width: 1200, height: 760 });
  });

  it('drops bounds left on a display that is gone', () => {
    expect(restoreBounds({ x: 3000, y: 80, width: 1200, height: 760 }, displays)).toBeNull();
  });

  it('shrinks a window larger than the display and keeps the minimum size', () => {
    expect(restoreBounds({ x: 0, y: 0, width: 4000, height: 3000 }, displays)).toEqual({ x: 0, y: 0, width: 1440, height: 875 });
    expect(restoreBounds({ x: 0, y: 0, width: 200, height: 100 }, displays)).toEqual({ x: 0, y: 0, width: 960, height: 600 });
  });

  it('ignores anything that is not four finite numbers', () => {
    expect(restoreBounds(null, displays)).toBeNull();
    expect(restoreBounds({ x: '1', y: 0, width: 1000, height: 700 }, displays)).toBeNull();
    expect(restoreBounds({ x: Number.NaN, y: 0, width: 1000, height: 700 }, displays)).toBeNull();
  });
});

describe('application menu', () => {
  it('starts with the Life OS app menu on macOS, with Settings on Cmd+Comma', () => {
    const menu = appMenuTemplate('darwin', actions);
    expect(menu[0]?.label).toBe('Life OS');
    const settings = flatten(menu[0]?.submenu ?? []).find((item) => item.label === 'Settings…');
    expect(settings?.accelerator).toBe('CmdOrCtrl+,');
    expect(flatten(menu[0]?.submenu ?? []).map((item) => item.role)).toEqual(expect.arrayContaining(['about', 'hide', 'hideOthers', 'unhide', 'quit']));
  });

  it('has the edit roles, so copy, paste and undo work in every field', () => {
    const roles = flatten(appMenuTemplate('darwin', actions)).map((item) => item.role);
    expect(roles).toEqual(expect.arrayContaining(['undo', 'redo', 'cut', 'copy', 'paste', 'selectAll']));
  });

  it('runs the page actions from the menu', () => {
    const calls: string[] = [];
    const menu = appMenuTemplate('darwin', {
      openSettings: () => calls.push('settings'),
      newConversation: () => calls.push('new'),
      openToday: () => calls.push('today'),
      openReceipt: () => calls.push('receipt'),
      lock: () => calls.push('lock'),
    });
    const items = flatten(menu);
    for (const label of ['Settings…', 'New conversation', 'Today', 'Receipt', 'Lock Life OS']) {
      items.find((item) => item.label === label)?.click?.();
    }
    expect(calls).toEqual(['settings', 'new', 'today', 'receipt', 'lock']);
  });

  it('has no developer tools or reload in a packaged build and no outside links', () => {
    const items = flatten(appMenuTemplate('darwin', actions));
    expect(items.map((item) => item.role)).not.toEqual(expect.arrayContaining(['toggleDevTools']));
    expect(items.map((item) => item.role)).not.toContain('reload');
    expect(items.map((item) => item.role)).not.toContain('forceReload');
    expect(items.some((item) => /learn more|documentation|community/i.test(item.label ?? ''))).toBe(false);
  });

  it('offers developer tools only when asked for', () => {
    const roles = flatten(appMenuTemplate('darwin', actions, { developer: true })).map((item) => item.role);
    expect(roles).toContain('toggleDevTools');
  });

  it('keeps the window menu and the macOS window roles', () => {
    const menu = appMenuTemplate('darwin', actions);
    expect(menu.find((item) => item.role === 'windowMenu')).toBeDefined();
  });

  it('puts Settings and Quit in a File menu elsewhere', () => {
    const menu = appMenuTemplate('win32', actions);
    expect(menu[0]?.label).toBe('File');
    const labels = flatten(menu).map((item) => item.label ?? item.role);
    expect(labels).toContain('Settings…');
    expect(labels).toContain('quit');
  });
});

describe('macOS chrome stylesheet', () => {
  it('makes the top bar and the rail head draggable and keeps controls clickable', () => {
    const css = macChromeCss({ fullScreen: false });
    expect(css).toContain(MAC_CHROME_SELECTORS.header);
    expect(css).toContain(MAC_CHROME_SELECTORS.rail);
    expect(css).toMatch(/-webkit-app-region:\s*drag/);
    expect(css).toMatch(/-webkit-app-region:\s*no-drag/);
  });

  it('clears the traffic lights only while they are on screen', () => {
    expect(macChromeCss({ fullScreen: false })).toContain('padding-left: 88px');
    expect(macChromeCss({ fullScreen: true })).not.toContain('padding-left: 88px');
  });

  it('uses only the motion tokens and turns motion off for reduced motion', () => {
    const css = macChromeCss({ fullScreen: false });
    expect(css).toContain('var(--lo-dur-2)');
    expect(css).toContain('var(--lo-ease-out)');
    expect(css).toMatch(/prefers-reduced-motion:\s*reduce/);
    expect(css).not.toMatch(/\d+ms/);
  });
});

describe('IPC invoke parameters', () => {
  const VAULT = 'vault_01JABCDEFGHJKMNPQRSTVWXYZ0';

  it('takes the vault out of the body, so strict request schemas accept it', () => {
    const parsed = splitInvokeParams({ amount: { amountMinor: 5000000, currency: 'INR' }, tightMargin: { amountMinor: 500000, currency: 'INR' }, vaultId: VAULT });
    expect(parsed.vaultId).toBe(VAULT);
    expect(parsed.body).toEqual({ amount: { amountMinor: 5000000, currency: 'INR' }, tightMargin: { amountMinor: 500000, currency: 'INR' } });
  });

  it('keeps a page-chosen request id in the body and uses it for replay', () => {
    const parsed = splitInvokeParams({ requestId: 'req-12345678', vaultId: VAULT });
    expect(parsed.body).toEqual({ requestId: 'req-12345678' });
    expect(parsed.requestId).toBe('req-12345678');
  });

  it('drops a malformed vault id or request id instead of trusting the page', () => {
    const parsed = splitInvokeParams({ vaultId: 'vault_../../etc', requestId: 'bad id' });
    expect(parsed.vaultId).toBe('');
    expect(parsed.requestId).toBeNull();
    expect(parsed.body).toEqual({ requestId: 'bad id' });
  });

  it('passes a non-object body through untouched', () => {
    expect(splitInvokeParams(null)).toEqual({ body: null, vaultId: '', requestId: null });
    expect(splitInvokeParams([1, 2])).toEqual({ body: [1, 2], vaultId: '', requestId: null });
  });
});

describe('IpcTransport delete', () => {
  it('sends DELETE over the bridge like the web transport', async () => {
    const calls: string[] = [];
    const transport = new IpcTransport({ invoke: async (method) => (calls.push(method), { ok: true as const, value: { success: true } }) }, 'vault_x');
    expect(await transport.delete('/v1/things/1')).toEqual({ ok: true, value: { success: true } });
    expect(calls).toEqual(['DELETE /v1/things/1']);
  });
});
