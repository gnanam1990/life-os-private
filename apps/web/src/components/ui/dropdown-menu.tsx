import type { ReactNode } from 'react';
import { CheckIcon } from '@phosphor-icons/react';
import { DropdownMenu as MenuPrimitive } from 'radix-ui';
import { cn } from './cn.js';

// DropdownMenu: role switcher, row actions, snooze. Float shadow, radius 13,
// items 36 tall. Arrow keys move, typing jumps, Escape closes and returns focus.

export type MenuEntry =
  | {
      kind?: 'item' | undefined;
      label: string;
      onSelect: () => void;
      icon?: ReactNode | undefined;
      disabled?: boolean | undefined;
      /** Destructive items show a danger icon; the word stays ink. */
      destructive?: boolean | undefined;
    }
  | { kind: 'separator' }
  | { kind: 'label'; label: string };

export interface DropdownMenuProps {
  trigger: ReactNode;
  items: readonly MenuEntry[];
  align?: 'start' | 'center' | 'end' | undefined;
  /** Radio list instead of actions (e.g. theme). */
  radio?: (({ value: string; onValueChange: (value: string) => void; options: readonly { value: string; label: string; icon?: ReactNode }[] })) | undefined;
  /** Open on mount (used when a press arrived before the menu code had loaded). */
  defaultOpen?: boolean | undefined;
}

const itemClass = cn(
  'relative flex h-9 cursor-default items-center gap-2 rounded-chip px-2.5 text-body text-ink outline-none select-none',
  'data-[highlighted]:bg-raised data-[disabled]:opacity-40 [&_svg]:size-4.5 [&_svg]:shrink-0 [&_svg]:text-ink-2',
);

export function DropdownMenu({ trigger, items, align = 'end', radio, defaultOpen = false }: DropdownMenuProps) {
  return (
    <MenuPrimitive.Root defaultOpen={defaultOpen}>
      <MenuPrimitive.Trigger asChild>{trigger}</MenuPrimitive.Trigger>
      <MenuPrimitive.Portal>
        <MenuPrimitive.Content
          align={align}
          sideOffset={6}
          collisionPadding={8}
          className={cn(
            'z-50 min-w-48 rounded-input border border-line bg-card p-1 text-ink shadow-float',
            'data-[state=open]:animate-pop-in data-[state=closed]:animate-fade-out',
          )}
        >
          {radio !== undefined ? (
            <MenuPrimitive.RadioGroup value={radio.value} onValueChange={radio.onValueChange}>
              {radio.options.map((o) => (
                <MenuPrimitive.RadioItem key={o.value} value={o.value} className={cn(itemClass, 'pr-8')}>
                  {o.icon}
                  {o.label}
                  <MenuPrimitive.ItemIndicator className="absolute right-2.5 inline-flex">
                    <CheckIcon aria-hidden="true" />
                  </MenuPrimitive.ItemIndicator>
                </MenuPrimitive.RadioItem>
              ))}
            </MenuPrimitive.RadioGroup>
          ) : null}
          {items.map((entry, i) => {
            if (entry.kind === 'separator') return <MenuPrimitive.Separator key={i} className="my-1 h-px bg-line" />;
            if (entry.kind === 'label')
              return (
                <MenuPrimitive.Label key={i} className="px-2.5 py-1.5 text-caption text-ink-3">
                  {entry.label}
                </MenuPrimitive.Label>
              );
            return (
              <MenuPrimitive.Item
                key={i}
                onSelect={entry.onSelect}
                {...(entry.disabled !== undefined ? { disabled: entry.disabled } : {})}
                className={cn(itemClass, entry.destructive === true && '[&_svg]:text-danger')}
              >
                {entry.icon}
                {entry.label}
              </MenuPrimitive.Item>
            );
          })}
        </MenuPrimitive.Content>
      </MenuPrimitive.Portal>
    </MenuPrimitive.Root>
  );
}
