import type { ReactNode } from 'react';
import { XIcon } from '@phosphor-icons/react';
import { AlertDialog as AlertPrimitive, Dialog as DialogPrimitive } from 'radix-ui';
import { cn } from './cn.js';
import { buttonVariants } from './button.js';
import { IconButton } from './icon-button.js';

// Dialogs are used only to confirm a destructive step, to show a recovery key,
// and for the text preview before a draft (04-UIUX-SPEC 4.5). Everything else
// is a page or a panel. Focus is trapped, Escape closes where allowed, and
// focus returns to the control that opened it (Radix does all three).

const overlayClass = cn(
  'fixed inset-0 z-50 bg-ink/40 dark:bg-page/70',
  'data-[state=open]:animate-fade-in data-[state=closed]:animate-fade-out',
);
const contentClass = cn(
  'fixed top-1/2 left-1/2 z-50 w-[calc(100%-2rem)] max-w-dialog -translate-x-1/2 -translate-y-1/2',
  'max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-card border border-line bg-card p-6 text-ink shadow-float',
  'data-[state=open]:animate-dialog-in data-[state=closed]:animate-dialog-out',
);

export interface DialogProps {
  open?: boolean | undefined;
  onOpenChange?: ((open: boolean) => void) | undefined;
  /** The control that opens the dialog. */
  trigger?: ReactNode | undefined;
  title: ReactNode;
  description?: ReactNode | undefined;
  children?: ReactNode | undefined;
  /** Buttons, right-aligned; the primary goes last. */
  footer?: ReactNode | undefined;
  /** Wrap the content in the sealed frame (recovery key only). */
  sealed?: boolean | undefined;
  /** Hide the close button (e.g. until "I have saved the key" is ticked). */
  hideClose?: boolean | undefined;
}

export function Dialog({ open, onOpenChange, trigger, title, description, children, footer, sealed = false, hideClose = false }: DialogProps) {
  return (
    <DialogPrimitive.Root {...(open !== undefined ? { open } : {})} {...(onOpenChange !== undefined ? { onOpenChange } : {})}>
      {trigger !== undefined ? <DialogPrimitive.Trigger asChild>{trigger}</DialogPrimitive.Trigger> : null}
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className={overlayClass} />
        <DialogPrimitive.Content
          className={cn(contentClass, sealed && 'rounded-input border-0 shadow-sealed')}
          {...(description === undefined ? { 'aria-describedby': undefined } : {})}
        >
          <div className="flex items-start justify-between gap-4">
            <DialogPrimitive.Title className="text-section text-ink">{title}</DialogPrimitive.Title>
            {hideClose ? null : (
              <DialogPrimitive.Close asChild>
                <IconButton label="Close" size="sm" icon={<XIcon aria-hidden="true" />} className="-mt-1 -mr-2" />
              </DialogPrimitive.Close>
            )}
          </div>
          {description !== undefined ? (
            <DialogPrimitive.Description className="mt-2 text-body text-ink-2">{description}</DialogPrimitive.Description>
          ) : null}
          {children !== undefined ? <div className="mt-4">{children}</div> : null}
          {footer !== undefined ? <div className="mt-6 flex flex-wrap justify-end gap-3">{footer}</div> : null}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

export const DialogClose = DialogPrimitive.Close;

export interface ConfirmDialogProps {
  open?: boolean | undefined;
  onOpenChange?: ((open: boolean) => void) | undefined;
  trigger?: ReactNode | undefined;
  title: ReactNode;
  description?: ReactNode | undefined;
  children?: ReactNode | undefined;
  /** The safe choice; it has focus when the dialog opens. */
  cancelLabel: string;
  confirmLabel: string;
  onConfirm: () => void;
  /** Make the safe choice the primary button (e.g. "Keep hidden"). */
  safePrimary?: boolean | undefined;
}

/** Confirm a destructive or exposing step. Escape and the cancel button do nothing harmful. */
export function ConfirmDialog({
  open,
  onOpenChange,
  trigger,
  title,
  description,
  children,
  cancelLabel,
  confirmLabel,
  onConfirm,
  safePrimary = false,
}: ConfirmDialogProps) {
  return (
    <AlertPrimitive.Root {...(open !== undefined ? { open } : {})} {...(onOpenChange !== undefined ? { onOpenChange } : {})}>
      {trigger !== undefined ? <AlertPrimitive.Trigger asChild>{trigger}</AlertPrimitive.Trigger> : null}
      <AlertPrimitive.Portal>
        <AlertPrimitive.Overlay className={overlayClass} />
        <AlertPrimitive.Content
          className={contentClass}
          {...(description === undefined ? { 'aria-describedby': undefined } : {})}
        >
          <AlertPrimitive.Title className="text-section text-ink">{title}</AlertPrimitive.Title>
          {description !== undefined ? (
            <AlertPrimitive.Description className="mt-2 text-body text-ink-2">{description}</AlertPrimitive.Description>
          ) : null}
          {children !== undefined ? <div className="mt-4">{children}</div> : null}
          <div className="mt-6 flex flex-wrap justify-end gap-3">
            <AlertPrimitive.Cancel className={buttonVariants({ variant: safePrimary ? 'primary' : 'secondary' })}>
              {cancelLabel}
            </AlertPrimitive.Cancel>
            <AlertPrimitive.Action
              className={buttonVariants({ variant: safePrimary ? 'secondary' : 'primary' })}
              onClick={onConfirm}
            >
              {confirmLabel}
            </AlertPrimitive.Action>
          </div>
        </AlertPrimitive.Content>
      </AlertPrimitive.Portal>
    </AlertPrimitive.Root>
  );
}
