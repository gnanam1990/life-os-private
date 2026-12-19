// @vitest-environment jsdom
import '../../ui/__tests__/dom-setup.js';
import { useState } from 'react';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import axe from 'axe-core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CalendarCheckIcon, ChartBarIcon, EyeIcon, FolderIcon, GearIcon } from '@phosphor-icons/react';
import { AppShell } from '../app-shell.js';
import { Banner, PageHeader } from '../page-parts.js';
import { TopBarControls } from '../top-bar.js';
import { THEME_STORAGE_KEY, readThemeSetting, resolveTheme, setThemeSetting } from '../theme.js';
import type { ShellNavItem } from '../nav.js';

const NAV: readonly ShellNavItem[] = [
  { id: 'today', label: 'Today', icon: CalendarCheckIcon },
  { id: 'cases', label: 'Cases', icon: FolderIcon },
  { id: 'watchlist', label: 'Watchlist', icon: EyeIcon },
  { id: 'plans', label: 'Plans', icon: ChartBarIcon },
];
const SECONDARY: readonly ShellNavItem[] = [{ id: 'settings', label: 'Settings', icon: GearIcon }];

function Harness({ onPrivateChange = () => undefined }: { onPrivateChange?: (on: boolean) => void }) {
  const [current, setCurrent] = useState('today');
  const [privateOn, setPrivateOn] = useState(true);
  return (
    <AppShell
      nav={NAV}
      secondaryNav={SECONDARY}
      phoneTabs={['today', 'cases', 'watchlist']}
      current={current}
      onNavigate={setCurrent}
      title={NAV.find((n) => n.id === current)?.label ?? 'Settings'}
      primaryAction={{ label: 'Open a case', onSelect: () => undefined }}
      controls={
        <TopBarControls
          privateDisplay={{
            on: privateOn,
            onChange: (on) => {
              setPrivateOn(on);
              onPrivateChange(on);
            },
          }}
          approvals={{ onOpen: () => undefined, count: 2 }}
          onLock={() => undefined}
        />
      }
    >
      <PageHeader title={current === 'today' ? 'Today' : 'Cases'} context="Friday 19 December" />
    </AppShell>
  );
}

beforeEach(() => {
  localStorage.clear();
  setThemeSetting('system');
});
afterEach(cleanup);

describe('AppShell', () => {
  it('has a skip link, landmarks and one h1', () => {
    render(<Harness />);
    expect(screen.getByRole('link', { name: 'Skip to content' }).getAttribute('href')).toBe('#main');
    expect(screen.getByRole('main').id).toBe('main');
    expect(screen.getByRole('navigation', { name: 'Main' })).toBeTruthy();
    expect(screen.getByRole('navigation', { name: 'Tab bar' })).toBeTruthy();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
  });

  it('marks the current item and navigates', async () => {
    render(<Harness />);
    const main = screen.getByRole('navigation', { name: 'Main' });
    expect(within(main).getByRole('button', { name: 'Today' }).getAttribute('aria-current')).toBe('page');
    await userEvent.click(within(main).getByRole('button', { name: 'Cases' }));
    expect(within(main).getByRole('button', { name: 'Cases' }).getAttribute('aria-current')).toBe('page');
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('Cases');
  });

  it('phone tab bar has the chosen tabs plus More, and More lists the rest', async () => {
    render(<Harness />);
    const tabs = screen.getByRole('navigation', { name: 'Tab bar' });
    const names = within(tabs).getAllByRole('button').map((b) => b.textContent);
    expect(names).toEqual(['Today', 'Cases', 'Watchlist', 'More']);
    await userEvent.click(within(tabs).getByRole('button', { name: 'More' }));
    const sheet = await screen.findByRole('dialog', { name: 'More' });
    expect(within(sheet).getByRole('button', { name: 'Plans' })).toBeTruthy();
    expect(within(sheet).getByRole('button', { name: 'Settings' })).toBeTruthy();
    expect(within(sheet).getByRole('radiogroup', { name: 'Theme' })).toBeTruthy();
  });

  it('top bar controls are named in words', () => {
    render(<Harness />);
    expect(screen.getByRole('switch', { name: 'Private display' }).getAttribute('aria-checked')).toBe('true');
    expect(screen.getByRole('button', { name: 'Approvals, 2 waiting' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Lock' })).toBeTruthy();
  });

  it('turning private display off asks first, and Keep hidden is the safe default', async () => {
    const onChange = vi.fn();
    render(<Harness onPrivateChange={onChange} />);
    await userEvent.click(screen.getByRole('switch', { name: 'Private display' }));
    expect(await screen.findByText('Show amounts and names?')).toBeTruthy();
    await userEvent.click(screen.getAllByRole('button', { name: 'Keep hidden' })[0]!);
    expect(onChange).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('switch', { name: 'Private display' }));
    await userEvent.click((await screen.findAllByRole('button', { name: 'Show' }))[0]!);
    expect(onChange).toHaveBeenCalledWith(false);
  });

  it('axe finds no violation in the shell', async () => {
    const { container } = render(<Harness />);
    const results = await axe.run(container);
    expect(results.violations, JSON.stringify(results.violations, null, 2)).toEqual([]);
  });
});

describe('theme', () => {
  it('reads a stored choice and falls back to system', () => {
    expect(readThemeSetting({ getItem: () => 'dark' })).toBe('dark');
    expect(readThemeSetting({ getItem: () => 'purple' })).toBe('system');
    expect(readThemeSetting({ getItem: () => null })).toBe('system');
  });

  it('resolves system from the device preference', () => {
    expect(resolveTheme('system', true)).toBe('dark');
    expect(resolveTheme('system', false)).toBe('light');
    expect(resolveTheme('light', true)).toBe('light');
  });

  it('the theme menu writes html data-theme and stores the choice', async () => {
    render(<Harness />);
    await userEvent.click(screen.getByRole('button', { name: /^Theme, / }));
    await userEvent.click(await screen.findByRole('menuitemradio', { name: /Dark/ }));
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
  });
});

describe('page parts', () => {
  it('banner is a status with its words', () => {
    render(<Banner kind="locked">Locked. Only saved data can be read.</Banner>);
    expect(screen.getByRole('status').textContent).toContain('Locked.');
  });
});
