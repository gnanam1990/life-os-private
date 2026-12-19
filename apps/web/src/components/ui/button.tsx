import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { MinusCircleIcon } from '@phosphor-icons/react';
import { Slot } from 'radix-ui';
import { cn } from './cn.js';

// Pill buttons, 44 tall (36 for `sm`). One primary per card at most.
// Destructive is a secondary button with a danger icon, never a red fill.
// Disabled buttons use aria-disabled (still focusable, so the reason beside
// them is reachable) and show the reason in text via `disabledReason`.

export const buttonVariants = cva(
  [
    'relative inline-flex shrink-0 items-center justify-center gap-2 rounded-pill border whitespace-nowrap select-none',
    'text-body font-medium',
    'transition-[background-color,border-color,color,transform] duration-(--lo-dur-2) ease-out',
    'active:scale-(--lo-press-scale) active:duration-(--lo-dur-1)',
    'aria-disabled:pointer-events-none aria-disabled:opacity-40 aria-disabled:shadow-none',
    '[&_svg]:size-4.5 [&_svg]:shrink-0',
  ],
  {
    variants: {
      variant: {
        primary: 'border-primary-border bg-primary text-primary-ink hover:bg-primary-hover',
        secondary:
          'border-secondary-border bg-secondary text-secondary-ink hover:border-secondary-border-hover hover:bg-secondary-hover',
        destructive:
          'border-secondary-border bg-secondary text-secondary-ink hover:border-secondary-border-hover hover:bg-secondary-hover',
        text: 'h-auto border-transparent bg-transparent px-0 text-ink underline-offset-4 hover:underline',
      },
      size: {
        md: 'h-11 px-6',
        // 36 drawn, 44 hit area on touch screens
        sm: "h-9 px-4 text-small font-medium pointer-coarse:after:absolute pointer-coarse:after:inset-x-0 pointer-coarse:after:-inset-y-1 pointer-coarse:after:content-['']",
      },
      block: { true: 'w-full', false: '' },
    },
    compoundVariants: [{ variant: 'text', className: 'h-auto px-0' }],
    defaultVariants: { variant: 'secondary', size: 'md', block: false },
  },
);

export interface ButtonProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'disabled'>,
    VariantProps<typeof buttonVariants> {
  /** Render the child element (e.g. an <a>) with button styles. */
  asChild?: boolean | undefined;
  /** Visible reason the action is unavailable. Setting it disables the button. */
  disabledReason?: string | undefined;
  disabled?: boolean | undefined;
  /** Icon before the label (16 to 18px Phosphor Regular). */
  icon?: ReactNode | undefined;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { className, variant, size, block, asChild = false, disabled, disabledReason, icon, children, onClick, type, ...props },
  ref,
) {
  const isDisabled = disabled === true || disabledReason !== undefined;
  const leading =
    variant === 'destructive' ? (icon ?? <MinusCircleIcon aria-hidden="true" className="text-danger" />) : icon;
  const Comp = asChild ? Slot.Root : 'button';
  const button = (
    <Comp
      ref={ref}
      type={asChild ? undefined : (type ?? 'button')}
      className={cn(buttonVariants({ variant, size, block }), className)}
      aria-disabled={isDisabled || undefined}
      data-kit=""
      onClick={isDisabled ? (e) => e.preventDefault() : onClick}
      {...props}
    >
      {asChild ? (
        children
      ) : (
        <>
          {leading}
          {children}
        </>
      )}
    </Comp>
  );
  if (disabledReason === undefined) return button;
  return (
    <span className="inline-flex flex-wrap items-center gap-x-3 gap-y-1">
      {button}
      <span className="text-small text-ink-2">{disabledReason}</span>
    </span>
  );
});
