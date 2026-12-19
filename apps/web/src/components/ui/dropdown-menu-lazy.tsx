import { cloneElement, isValidElement, useEffect, useState, type MouseEvent, type ReactElement } from 'react';
import type { DropdownMenuProps } from './dropdown-menu.js';

// DropdownMenu for controls on the first screen (composer, sidebar rows, theme). The menu code
// (Radix Menu and its positioning, about 20 KB) loads right after the first paint instead of
// with it. Until it arrives the trigger is the same button, marked as a menu button; a press in
// that moment opens the menu as soon as the code is in. tools/check-bundle.mjs holds the budget.

type Module = typeof import('./dropdown-menu.js');
let menuModule: Module | null = null;
let loading: Promise<Module> | null = null;
function loadMenu(): Promise<Module> {
  loading ??= import('./dropdown-menu.js').then((m) => (menuModule = m));
  return loading;
}

type TriggerProps = { onClick?: (e: MouseEvent<HTMLElement>) => void; 'aria-haspopup'?: string; 'aria-expanded'?: boolean };

export function DropdownMenu(props: DropdownMenuProps) {
  const [mod, setMod] = useState<Module | null>(menuModule);
  const [openOnLoad, setOpenOnLoad] = useState(false);
  useEffect(() => {
    if (mod !== null) return;
    let live = true;
    loadMenu().then(
      (m) => live && setMod(m),
      () => {
        /* offline after an update: the trigger stays a plain button; the next mount retries */
        loading = null;
      },
    );
    return () => {
      live = false;
    };
  }, [mod]);

  if (mod !== null) return <mod.DropdownMenu {...props} defaultOpen={openOnLoad} />;
  if (!isValidElement<TriggerProps>(props.trigger)) return props.trigger;
  const trigger = props.trigger as ReactElement<TriggerProps>;
  return cloneElement(trigger, {
    'aria-haspopup': 'menu',
    'aria-expanded': false,
    onClick: (e: MouseEvent<HTMLElement>) => {
      trigger.props.onClick?.(e);
      if (!e.defaultPrevented) setOpenOnLoad(true);
    },
  });
}
