import type { ReactNode } from 'react';
import { Tooltip as TooltipPrimitive } from 'radix-ui';
import { cn } from './cn.js';

// The Radix tooltip behind <Tooltip> (tooltip.tsx loads this module after the first paint).

export interface TooltipImplProps {
  content: ReactNode;
  children: ReactNode;
  side: 'top' | 'bottom' | 'left' | 'right';
  defaultOpen: boolean;
}

export function TooltipImpl({ content, children, side, defaultOpen }: TooltipImplProps) {
  return (
    <TooltipPrimitive.Provider delayDuration={300}>
      <TooltipPrimitive.Root defaultOpen={defaultOpen}>
        <TooltipPrimitive.Trigger asChild>{children}</TooltipPrimitive.Trigger>
        <TooltipPrimitive.Portal>
          <TooltipPrimitive.Content
            side={side}
            sideOffset={6}
            collisionPadding={8}
            className={cn(
              'z-50 max-w-xs rounded-chip bg-banner px-2.5 py-1.5 text-small text-banner-ink shadow-float',
              'origin-(--radix-tooltip-content-transform-origin)',
              'data-[state=closed]:animate-fade-out data-[state=delayed-open]:animate-pop-in data-[state=instant-open]:animate-pop-in',
            )}
          >
            {content}
          </TooltipPrimitive.Content>
        </TooltipPrimitive.Portal>
      </TooltipPrimitive.Root>
    </TooltipPrimitive.Provider>
  );
}
