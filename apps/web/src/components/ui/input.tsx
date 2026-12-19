import { forwardRef, type InputHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { cn } from './cn.js';

// Text inputs. 44 tall, radius 13, 16px text (no zoom on iOS). The label sits
// above the field (use <Field>), never only inside it. Invalid fields get
// aria-invalid plus an error line in words; the border alone never says it.

export const controlClass = cn(
  'w-full rounded-input border border-line-strong bg-card px-3 text-body text-ink',
  'transition-[border-color,background-color] duration-(--lo-dur-2) ease-out',
  'hover:border-secondary-border-hover',
  'disabled:cursor-not-allowed disabled:bg-raised disabled:text-ink-2',
  'aria-invalid:border-danger',
);

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input(
  { className, type, ...props },
  ref,
) {
  return (
    <input
      ref={ref}
      type={type ?? 'text'}
      className={cn(controlClass, 'h-11', type === 'number' && 'figures', className)}
      {...props}
    />
  );
});

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(function Textarea(
  { className, rows, ...props },
  ref,
) {
  return <textarea ref={ref} rows={rows ?? 4} className={cn(controlClass, 'min-h-24 py-2.5', className)} {...props} />;
});
