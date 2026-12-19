import type { ReactNode } from 'react';
import { Drawer } from 'vaul';
import { cn } from './cn.js';

// Sheet: a bottom sheet for phones (More, filters, the private display off
// confirmation). Built on vaul: drag the handle down or press Escape to close;
// focus is trapped and returns to the trigger. On wider screens it is capped
// at the dialog width and centred; desktop layouts should prefer a side
// column or a dialog (DIRECTION 7).

export interface SheetProps {
  open?: boolean | undefined;
  onOpenChange?: ((open: boolean) => void) | undefined;
  trigger?: ReactNode | undefined;
  title: ReactNode;
  /** Visually hide the title (it is still the sheet's accessible name). */
  hideTitle?: boolean | undefined;
  description?: ReactNode | undefined;
  children: ReactNode;
}

export function Sheet({ open, onOpenChange, trigger, title, hideTitle = false, description, children }: SheetProps) {
  return (
    <Drawer.Root {...(open !== undefined ? { open } : {})} {...(onOpenChange !== undefined ? { onOpenChange } : {})}>
      {trigger !== undefined ? <Drawer.Trigger asChild>{trigger}</Drawer.Trigger> : null}
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 z-50 bg-ink/40 dark:bg-page/70" />
        <Drawer.Content
          {...(description === undefined ? { 'aria-describedby': undefined } : {})}
          className={cn(
            'fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[85dvh] w-full max-w-dialog flex-col',
            'rounded-t-panel border border-b-0 border-line bg-card text-ink shadow-float outline-none',
          )}
        >
          <Drawer.Handle className="mx-auto mt-3 mb-1 h-1 w-9 shrink-0 rounded-pill bg-ink-3" />
          <div className="overflow-y-auto px-4 pt-2 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <Drawer.Title className={cn('text-section text-ink', hideTitle && 'sr-only')}>{title}</Drawer.Title>
            {description !== undefined ? (
              <Drawer.Description className="mt-1 text-body text-ink-2">{description}</Drawer.Description>
            ) : null}
            <div className={cn(!hideTitle && 'mt-4')}>{children}</div>
          </div>
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}

export const SheetClose = Drawer.Close;
