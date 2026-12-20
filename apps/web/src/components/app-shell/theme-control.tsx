import { MonitorIcon, MoonIcon, SunIcon } from '@phosphor-icons/react';
import { DropdownMenu } from '../ui/dropdown-menu-lazy.js';
import { isThemeSetting, useTheme, type ThemeSetting } from './theme.js';

// The menu row (desktop sidebar footer). The segmented form is in theme-segmented.tsx, so
// the sidebar's first paint does not carry the tabs primitives.

export const THEME_OPTIONS: readonly { value: ThemeSetting; label: string; Icon: typeof SunIcon }[] = [
  { value: 'system', label: 'System', Icon: MonitorIcon },
  { value: 'light', label: 'Light', Icon: SunIcon },
  { value: 'dark', label: 'Dark', Icon: MoonIcon },
];

/** Menu trigger styled as a nav row; shows the current choice in words. */
export function ThemeMenu({ rowClassName }: { rowClassName: string }) {
  const { setting, setSetting } = useTheme();
  const current = THEME_OPTIONS.find((o) => o.value === setting) ?? THEME_OPTIONS[0];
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
        options: THEME_OPTIONS.map(({ value, label, Icon }) => ({ value, label, icon: <Icon aria-hidden="true" /> })),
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
