import { useState, type ReactNode } from 'react';
import { Drawer } from 'vaul';
import { XIcon } from '@phosphor-icons/react';
import { cn } from './cn.js';
import { IconButton } from './icon-button.js';

// Sheet: a bottom sheet for phones (More, filters, the private display off
// confirmation). Built on vaul: drag the handle down, press Escape or use the
// Close button; focus is trapped and returns to the trigger. vaul moves the
// sheet with transform only, on the motion tokens. On wider screens it is
// capped at the dialog width and centred; desktop layouts should prefer a side
// column or a dialog (DIRECTION 7). Screens that open a sheet only on demand
// use LazySheet (sheet-lazy.tsx) so vaul is not part of the first paint.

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
  // Once the body scrolls, a hairline under the title keeps the scrolled text from running into it.
  const [scrolled, setScrolled] = useState(false);
  return (
    <Drawer.Root {...(open !== undefined ? { open } : {})} {...(onOpenChange !== undefined ? { onOpenChange } : {})}>
      {trigger !== undefined ? <Drawer.Trigger asChild>{trigger}</Drawer.Trigger> : null}
      <Drawer.Portal>
        <Drawer.Overlay className="lo-overlay fixed inset-0 z-50 bg-ink/40 dark:bg-page/70" />
        <Drawer.Content
          {...(description === undefined ? { 'aria-describedby': undefined } : {})}
          className={cn(
            'fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[85dvh] w-full max-w-dialog flex-col',
            'rounded-t-panel border border-b-0 border-line bg-card text-ink shadow-float outline-none',
          )}
        >
          <Drawer.Handle className="mx-auto mt-2 mb-1 h-1 w-9 shrink-0 rounded-pill bg-line-strong" />
          <div className={cn('flex items-start gap-2 border-b px-4 pt-1 pb-3 transition-colors duration-(--lo-dur-2)', scrolled ? 'border-line' : 'border-transparent')}>
            <div className="min-w-0 flex-1 pt-2">
              <Drawer.Title className={cn('line-clamp-2 text-section text-ink text-balance', hideTitle && 'sr-only')}>{title}</Drawer.Title>
              {description !== undefined ? (
                <Drawer.Description className="mt-1 text-body text-ink-2 text-pretty">{description}</Drawer.Description>
              ) : null}
            </div>
            <Drawer.Close asChild>
              <IconButton size="sm" label="Close" icon={<XIcon aria-hidden="true" />} className="-mr-1" />
            </Drawer.Close>
          </div>
          <div
            onScroll={(e) => setScrolled(e.currentTarget.scrollTop > 0)}
            className="overflow-y-auto overscroll-contain px-4 pt-1 pb-[max(1rem,env(safe-area-inset-bottom))]"
          >
            {children}
          </div>
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}

export const SheetClose = Drawer.Close;
