import { SquaresFourIcon } from '@phosphor-icons/react';
import { cn } from './cn.js';

/**
 * The calm notice above a fixed view shown in place of a generated layout: which view this is
 * and the one real reason for it. Used in the thread and in the canvas.
 */
export function StandardNote({ reason, className }: { reason: string; className?: string | undefined }) {
  return (
    <p role="note" className={cn('flex items-start gap-2 rounded-panel bg-muted px-4 py-3 text-small text-ink-2', className)}>
      <span aria-hidden="true" className="flex h-5 shrink-0 items-center">
        <SquaresFourIcon className="size-4 text-ink-2" />
      </span>
      <span className="min-w-0">
        <span className="font-medium text-ink">Standard view</span>
        <span aria-hidden="true"> · </span>
        {reason}
      </span>
    </p>
  );
}
