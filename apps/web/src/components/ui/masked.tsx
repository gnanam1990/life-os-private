import { useLayoutEffect, useRef, type ChangeEvent, type ClipboardEvent, type CSSProperties, type InputHTMLAttributes, type ReactNode } from 'react';
import { usePrivateDisplay } from '../../private-display.js';
import { cn } from './cn.js';

// The private display mask (04-UIUX-SPEC 12). Wrap every amount and every
// name in <Masked>. With private display on, the real text is not rendered at
// all: not in the DOM, not in the accessibility tree, not copyable. The block
// has a fixed width so the size of a value cannot be read from it.

export function MaskBlock({ className }: { className?: string | undefined }) {
  return (
    <span data-masked="" className={cn('inline-flex items-center align-middle', className)}>
      <span aria-hidden="true" className="inline-block h-[1em] w-16 rounded-tag bg-mask" />
      <span className="sr-only">Hidden</span>
    </span>
  );
}

export function Masked({ children, className }: { children: ReactNode; className?: string }) {
  const hidden = usePrivateDisplay();
  if (hidden) return <MaskBlock className={className} />;
  return className === undefined ? <>{children}</> : <span className={className}>{children}</span>;
}

// Drawn as discs, so a screenshot or a recording never shows the figure in a field.
const SECURE_TEXT = { WebkitTextSecurity: 'disc' } as CSSProperties;
const blockClipboard = (event: ClipboardEvent<HTMLInputElement>): void => event.preventDefault();

/**
 * An amount field under the private display mask (04-UIUX-SPEC 12). Off, it is a plain input.
 * On, the figure is never written into the page's markup or text: the value lives only in the
 * field's own state, it is drawn as discs whether or not the field has focus, and copy and cut
 * are refused. The owner can still type and save; a stored or prefilled figure still submits.
 */
export function PrivateInput({ value, defaultValue, onChange, style, ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  const hidden = usePrivateDisplay();
  const ref = useRef<HTMLInputElement>(null);
  // What the field holds now, carried across a switch of private display so typing is not lost.
  const typed = useRef<string | undefined>(undefined);
  const current = value !== undefined ? String(value) : (typed.current ?? (defaultValue === undefined ? undefined : String(defaultValue)));
  // The figure last written into the masked field; written again only when it changes, so a
  // form reset or the owner's typing is never overwritten by a later render.
  const written = useRef<{ field: HTMLInputElement; value: string } | null>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!hidden || el === null || current === undefined) return;
    if (written.current?.field === el && written.current.value === current) return;
    written.current = { field: el, value: current };
    if (el.value !== current) el.value = current;
  });
  const change = (event: ChangeEvent<HTMLInputElement>): void => {
    typed.current = event.target.value;
    onChange?.(event);
  };
  if (hidden) {
    return <input key="private" {...rest} ref={ref} data-private="" style={{ ...style, ...SECURE_TEXT }} onChange={change} onCopy={blockClipboard} onCut={blockClipboard} />;
  }
  if (value !== undefined) return <input key="open" {...rest} ref={ref} style={style} value={value} onChange={change} />;
  return <input key="open" {...rest} ref={ref} style={style} defaultValue={current} onChange={change} />;
}
