import type { ReactNode } from 'react';
import { Tabs as TabsPrimitive, ToggleGroup } from 'radix-ui';
import { cn } from './cn.js';

// Tabs: segmented look. One tab stop; arrow keys move between tabs; Tab moves
// into the panel. On a phone the track scrolls sideways, it never wraps.
// Panels swap in place, with no animation.
//
// SegmentedControl: the same look for a single choice that is not a set of
// panels (theme, watch setting, model route). It is a radio-like group.

const trackClass = 'inline-flex max-w-full items-center gap-1 overflow-x-auto rounded-input bg-raised p-1';
const itemClass = cn(
  'inline-flex h-10 pointer-coarse:h-11 shrink-0 items-center justify-center gap-2 rounded-chip px-3 text-small font-medium whitespace-nowrap text-ink-2',
  'transition-[background-color,color] duration-(--lo-dur-2) ease-out hover:text-ink',
  'disabled:pointer-events-none disabled:opacity-40 [&_svg]:size-4',
);
const activeClass = 'data-[state=active]:bg-card data-[state=active]:text-ink data-[state=active]:shadow-card';

export interface TabItem {
  value: string;
  label: ReactNode;
  disabled?: boolean | undefined;
}

export interface TabsProps {
  items: readonly TabItem[];
  value?: string | undefined;
  defaultValue?: string | undefined;
  onValueChange?: ((value: string) => void) | undefined;
  /** Accessible name of the tab list, e.g. "Case sections". */
  label: string;
  children: ReactNode;
  className?: string | undefined;
}

export function Tabs({ items, value, defaultValue, onValueChange, label, children, className }: TabsProps) {
  return (
    <TabsPrimitive.Root
      {...(value !== undefined ? { value } : {})}
      {...(defaultValue !== undefined ? { defaultValue } : {})}
      {...(onValueChange !== undefined ? { onValueChange } : {})}
      className={cn('flex flex-col gap-4', className)}
    >
      {/* lo-tab-track (tokens.css): the cut-off ends fade while tabs are hidden past them. */}
      <TabsPrimitive.List aria-label={label} className={cn(trackClass, 'lo-tab-track')}>
        {items.map((t) => (
          <TabsPrimitive.Trigger
            key={t.value}
            value={t.value}
            {...(t.disabled !== undefined ? { disabled: t.disabled } : {})}
            className={cn(itemClass, activeClass)}
          >
            {t.label}
          </TabsPrimitive.Trigger>
        ))}
      </TabsPrimitive.List>
      {children}
    </TabsPrimitive.Root>
  );
}

export function TabPanel({ value, children, className }: { value: string; children: ReactNode; className?: string }) {
  return (
    <TabsPrimitive.Content value={value} className={cn('min-w-0', className)}>
      {children}
    </TabsPrimitive.Content>
  );
}

export interface SegmentedControlProps {
  items: readonly TabItem[];
  value: string;
  onValueChange: (value: string) => void;
  label: string;
  className?: string | undefined;
}

export function SegmentedControl({ items, value, onValueChange, label, className }: SegmentedControlProps) {
  return (
    <ToggleGroup.Root
      type="single"
      value={value}
      onValueChange={(v) => {
        // A segmented control always has one choice; ignore "deselect".
        if (v !== '') onValueChange(v);
      }}
      aria-label={label}
      className={cn(trackClass, className)}
    >
      {items.map((t) => (
        <ToggleGroup.Item
          key={t.value}
          value={t.value}
          {...(t.disabled !== undefined ? { disabled: t.disabled } : {})}
          className={cn(
            itemClass,
            'data-[state=on]:bg-card data-[state=on]:text-ink data-[state=on]:shadow-card',
          )}
        >
          {t.label}
        </ToggleGroup.Item>
      ))}
    </ToggleGroup.Root>
  );
}
