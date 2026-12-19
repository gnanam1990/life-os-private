import { useId, type ReactNode } from 'react';
import { Switch as SwitchPrimitive } from 'radix-ui';
import { cn } from './cn.js';

// Switch: 36x20 pill, ink track when on. The label is in words and the state
// is spoken with it ("Private display, on"). The whole row is the hit area, so
// it is at least 44 tall on touch screens.

export interface SwitchProps {
  label: ReactNode;
  checked?: boolean | undefined;
  defaultChecked?: boolean | undefined;
  onCheckedChange?: ((checked: boolean) => void) | undefined;
  disabled?: boolean | undefined;
  /** Show "on"/"off" after the label. */
  showState?: boolean | undefined;
  /** Extra line under the label. */
  description?: ReactNode | undefined;
  className?: string | undefined;
  id?: string | undefined;
}

export function Switch({
  label,
  checked,
  defaultChecked,
  onCheckedChange,
  disabled,
  showState = false,
  description,
  className,
  id,
}: SwitchProps) {
  const autoId = useId();
  const switchId = id ?? `switch-${autoId}`;
  const descId = description !== undefined ? `${switchId}-desc` : undefined;
  return (
    <div className={cn('flex min-h-11 items-center justify-between gap-4', className)}>
      <label htmlFor={switchId} className="flex flex-col text-body text-ink">
        <span>
          {label}
          {showState && checked !== undefined ? <span className="text-ink-2">{checked ? ', on' : ', off'}</span> : null}
        </span>
        {description !== undefined ? (
          <span id={descId} className="text-small text-ink-2">
            {description}
          </span>
        ) : null}
      </label>
      <SwitchPrimitive.Root
        id={switchId}
        aria-describedby={descId}
        {...(checked !== undefined ? { checked } : {})}
        {...(defaultChecked !== undefined ? { defaultChecked } : {})}
        {...(onCheckedChange !== undefined ? { onCheckedChange } : {})}
        {...(disabled !== undefined ? { disabled } : {})}
        className={cn(
          'relative inline-flex h-5 w-9 shrink-0 items-center rounded-pill border border-line-strong bg-raised',
          'transition-colors duration-(--lo-dur-1) ease-out',
          'data-[state=checked]:border-transparent data-[state=checked]:bg-ink',
          'disabled:cursor-not-allowed disabled:opacity-40',
          "pointer-coarse:after:absolute pointer-coarse:after:-inset-3 pointer-coarse:after:content-['']",
        )}
      >
        <SwitchPrimitive.Thumb
          className={cn(
            'block size-4 translate-x-0.5 rounded-pill bg-ink-3 data-[state=checked]:bg-ink-inverse',
            'transition-transform duration-(--lo-dur-1) ease-out data-[state=checked]:translate-x-4',
          )}
        />
      </SwitchPrimitive.Root>
    </div>
  );
}
