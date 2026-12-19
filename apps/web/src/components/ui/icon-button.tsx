import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from './cn.js';

// A button that shows only an icon. `label` is required: it is the accessible
// name ("Lock", "Private display, off"). A 36 drawn button keeps a 44 hit area
// on touch screens.

const iconButtonVariants = cva(
  [
    'relative inline-flex shrink-0 items-center justify-center rounded-pill text-ink-2',
    'transition-[background-color,color,transform] duration-(--lo-dur-2) ease-out',
    'hover:bg-raised hover:text-ink active:scale-98',
    'aria-disabled:pointer-events-none aria-disabled:opacity-40',
    '[&_svg]:size-4.5 [&_svg]:shrink-0',
  ],
  {
    variants: {
      size: {
        md: 'size-11',
        sm: "size-9 pointer-coarse:after:absolute pointer-coarse:after:-inset-1 pointer-coarse:after:content-['']",
      },
      tone: {
        plain: '',
        outline: 'border border-secondary-border bg-secondary hover:border-secondary-border-hover',
      },
    },
    defaultVariants: { size: 'md', tone: 'plain' },
  },
);

export interface IconButtonProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'aria-label' | 'children'>,
    VariantProps<typeof iconButtonVariants> {
  /** Accessible name; also the tooltip-free description of the action. */
  label: string;
  icon: ReactNode;
  /** Small count shown on the icon (e.g. approvals waiting). */
  count?: number | undefined;
}

export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { label, icon, count, size, tone, className, type, disabled, onClick, ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type ?? 'button'}
      aria-label={label}
      aria-disabled={disabled === true || undefined}
      onClick={disabled === true ? (e) => e.preventDefault() : onClick}
      data-kit=""
      className={cn(iconButtonVariants({ size, tone }), className)}
      {...props}
    >
      {icon}
      {count !== undefined && count > 0 ? (
        <span
          aria-hidden="true"
          className="figures absolute top-1 right-1 flex h-4 min-w-4 items-center justify-center rounded-pill bg-ink px-1 text-caption text-ink-inverse"
        >
          {count}
        </span>
      ) : null}
    </button>
  );
});
