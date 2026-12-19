import { MonitorIcon, MoonIcon, SunIcon } from '@phosphor-icons/react';
import { DropdownMenu } from '../ui/dropdown-menu-lazy.js';
import { SegmentedControl } from '../ui/tabs.js';
import { isThemeSetting, useTheme, type ThemeSetting } from './theme.js';

// Two forms of the same control: a segmented control (phone More sheet,
// Settings) and a menu row (desktop sidebar footer).

const OPTIONS: readonly { value: ThemeSetting; label: string; Icon: typeof SunIcon }[] = [
  { value: 'system', label: 'System', Icon: MonitorIcon },
  { value: 'light', label: 'Light', Icon: SunIcon },
  { value: 'dark', label: 'Dark', Icon: MoonIcon },
];

export function ThemeSegmented({ className }: { className?: string }) {
  const { setting, setSetting } = useTheme();
  return (
    <SegmentedControl
      label="Theme"
      value={setting}
      onValueChange={(v) => {
        if (isThemeSetting(v)) setSetting(v);
      }}
      items={OPTIONS.map(({ value, label, Icon }) => ({
        value,
        label: (
          <>
            <Icon aria-hidden="true" />
            {label}
          </>
        ),
      }))}
      {...(className !== undefined ? { className } : {})}
    />
  );
}

/** Menu trigger styled as a nav row; shows the current choice in words. */
export function ThemeMenu({ rowClassName }: { rowClassName: string }) {
  const { setting, setSetting } = useTheme();
  const current = OPTIONS.find((o) => o.value === setting) ?? OPTIONS[0];
  const CurrentIcon = current?.Icon ?? MonitorIcon;
  return (
    <DropdownMenu
      align="start"
      items={[]}
      radio={{
        value: setting,
        onValueChange: (v) => {
          if (isThemeSetting(v)) setSetting(v);
        },
        options: OPTIONS.map(({ value, label, Icon }) => ({ value, label, icon: <Icon aria-hidden="true" /> })),
      }}
      trigger={
        <button type="button" className={rowClassName} aria-label={`Theme, ${current?.label ?? 'System'}`}>
          <CurrentIcon aria-hidden="true" className="size-5.5 shrink-0 xl:size-4.5" />
          <span className="text-caption xl:text-small xl:font-medium">Theme</span>
          <span className="hidden text-small text-ink-3 xl:ml-auto xl:inline">{current?.label}</span>
        </button>
      }
    />
  );
}
