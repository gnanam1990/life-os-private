import { cn } from './ui/cn.js';

// The Life OS mark (assets/brand/mark.svg): an L and an O drawn as exact geometry on a 64 box,
// in currentColor so it takes the ink of wherever it sits. Inline, so it paints with the page.
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" aria-hidden="true" focusable="false" className={className}>
      <path d="M14 13h8v29h28v8H14z" fill="currentColor" />
      <circle cx="37.5" cy="28.5" r="9" stroke="currentColor" strokeWidth="7" />
    </svg>
  );
}

/** The app icon: the mark on the ink tile, sized by the caller. */
export function BrandTile({ className }: { className?: string }) {
  return (
    <span aria-hidden="true" className={cn('inline-flex shrink-0 items-center justify-center rounded-tag bg-ink text-page', className)}>
      <BrandMark className="size-[80%]" />
    </span>
  );
}
