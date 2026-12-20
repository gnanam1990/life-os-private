import { SegmentedControl } from '../ui/tabs.js';
import { THEME_OPTIONS } from './theme-control.js';
import { isThemeSetting, useTheme } from './theme.js';

/** The theme as a segmented control (phone More sheet, Settings). */
export function ThemeSegmented({ className }: { className?: string }) {
  const { setting, setSetting } = useTheme();
  return (
    <SegmentedControl
      label="Theme"
      value={setting}
      onValueChange={(v) => {
        if (isThemeSetting(v)) setSetting(v);
      }}
      items={THEME_OPTIONS.map(({ value, label, Icon }) => ({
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
