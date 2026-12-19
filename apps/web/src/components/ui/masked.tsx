import type { ReactNode } from 'react';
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
