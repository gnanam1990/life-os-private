import { forwardRef, type ButtonHTMLAttributes, type HTMLAttributes, type ReactNode } from 'react';
import { cn } from './cn.js';
import { SCENARIO_STATES, type ScenarioState } from './labels.js';

// Chip: a small word with an optional 16px icon. Text is always ink; only the
// icon may carry a status colour. A chip that does something is a button and
// gets a 44 hit area on touch screens.

const chipBase = 'inline-flex h-7 items-center gap-1 rounded-chip bg-chip px-2.5 text-small text-ink [&_svg]:size-4 [&_svg]:shrink-0';

export interface ChipProps extends HTMLAttributes<HTMLSpanElement> {
  icon?: ReactNode | undefined;
}

export function Chip({ icon, className, children, ...props }: ChipProps) {
  return (
    <span className={cn(chipBase, className)} {...props}>
      {icon}
      {children}
    </span>
  );
}

export interface ChipButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon?: ReactNode | undefined;
}

export const ChipButton = forwardRef<HTMLButtonElement, ChipButtonProps>(function ChipButton(
  { icon, className, children, type, ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type ?? 'button'}
      className={cn(
        chipBase,
        'relative transition-colors duration-(--lo-dur-2) ease-out hover:bg-line-strong',
        "pointer-coarse:after:absolute pointer-coarse:after:inset-x-0 pointer-coarse:after:-inset-y-2 pointer-coarse:after:content-['']",
        className,
      )}
      {...props}
    >
      {icon}
      {children}
    </button>
  );
});

/** A case or scenario state as a chip with its word and icon. */
export function StateChip({ state, className }: { state: ScenarioState; className?: string }) {
  const meta = SCENARIO_STATES[state];
  const Icon = meta.icon;
  return (
    <Chip className={className} icon={<Icon aria-hidden="true" className={meta.iconClass} />}>
      {meta.word}
    </Chip>
  );
}

/** Small keycap for a shortcut, only when a shortcut is actually shown. */
export function Keycap({ children }: { children: ReactNode }) {
  return (
    <kbd className="inline-flex h-5 min-w-5 items-center justify-center rounded-tag border border-line-strong px-1 font-mono text-caption font-normal text-ink-2">
      {children}
    </kbd>
  );
}
