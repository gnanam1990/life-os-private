import { CaretDownIcon, CheckIcon } from '@phosphor-icons/react';
import { Select as SelectPrimitive } from 'radix-ui';
import { cn } from './cn.js';
import { controlClass } from './input.js';

// Select: Radix Select styled as an input. Keyboard: Space/Enter opens, arrows
// move, typing jumps, Escape closes and returns focus. Works inside <Field>
// (id and aria-describedby go to the trigger).

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean | undefined;
}

export interface SelectProps {
  options: readonly SelectOption[];
  value?: string | undefined;
  defaultValue?: string | undefined;
  onValueChange?: ((value: string) => void) | undefined;
  /** Text shown before a choice is made (a field label is still required). */
  emptyText?: string | undefined;
  disabled?: boolean | undefined;
  id?: string | undefined;
  name?: string | undefined;
  'aria-describedby'?: string | undefined;
  'aria-invalid'?: boolean | undefined;
  'aria-label'?: string | undefined;
  className?: string | undefined;
}

export function Select({
  options,
  value,
  defaultValue,
  onValueChange,
  emptyText = 'Choose one',
  disabled,
  id,
  name,
  className,
  ...aria
}: SelectProps) {
  return (
    <SelectPrimitive.Root
      {...(value !== undefined ? { value } : {})}
      {...(defaultValue !== undefined ? { defaultValue } : {})}
      {...(onValueChange !== undefined ? { onValueChange } : {})}
      {...(disabled !== undefined ? { disabled } : {})}
      {...(name !== undefined ? { name } : {})}
    >
      <SelectPrimitive.Trigger
        id={id}
        {...aria}
        className={cn(
          controlClass,
          'flex h-11 items-center justify-between gap-2 text-left no-choice:text-ink-3',
          className,
        )}
      >
        <SelectPrimitive.Value placeholder={emptyText} />
        <SelectPrimitive.Icon>
          <CaretDownIcon aria-hidden="true" className="size-4 text-ink-2" />
        </SelectPrimitive.Icon>
      </SelectPrimitive.Trigger>
      <SelectPrimitive.Portal>
        <SelectPrimitive.Content
          position="popper"
          sideOffset={6}
          collisionPadding={8}
          className={cn(
            'z-50 max-h-(--radix-select-content-available-height) min-w-(--radix-select-trigger-width) overflow-hidden',
            'rounded-input border border-line bg-card p-1 text-ink shadow-float',
            'data-[state=open]:animate-pop-in data-[state=closed]:animate-fade-out',
          )}
        >
          <SelectPrimitive.Viewport>
            {options.map((o) => (
              <SelectPrimitive.Item
                key={o.value}
                value={o.value}
                {...(o.disabled !== undefined ? { disabled: o.disabled } : {})}
                className={cn(
                  'relative flex h-9 cursor-default items-center rounded-chip pr-3 pl-8 text-body outline-none select-none',
                  'data-[highlighted]:bg-raised data-[disabled]:opacity-40',
                )}
              >
                <SelectPrimitive.ItemIndicator className="absolute left-2 inline-flex">
                  <CheckIcon aria-hidden="true" className="size-4" />
                </SelectPrimitive.ItemIndicator>
                <SelectPrimitive.ItemText>{o.label}</SelectPrimitive.ItemText>
              </SelectPrimitive.Item>
            ))}
          </SelectPrimitive.Viewport>
        </SelectPrimitive.Content>
      </SelectPrimitive.Portal>
    </SelectPrimitive.Root>
  );
}
