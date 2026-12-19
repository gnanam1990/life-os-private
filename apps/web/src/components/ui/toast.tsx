import { Toaster as SonnerToaster, toast as sonnerToast } from 'sonner';

// Toasts confirm a finished local step: "Saved.", "Copied", "Decision saved.
// Nothing was sent or bought." They are announced politely. Errors are NOT
// toasts: show them inline in the card that failed (ErrorState).
// Bottom-right on desktop; on a phone, bottom-centre above the tab bar.

export function Toaster() {
  return (
    <SonnerToaster
      position="bottom-right"
      offset={24}
      mobileOffset={{ bottom: 'calc(var(--lo-tabbar-h) + env(safe-area-inset-bottom) + 12px)', left: 16, right: 16 }}
      gap={8}
      duration={4000}
      containerAriaLabel="Notifications"
      toastOptions={{
        unstyled: true,
        classNames: {
          toast:
            'flex w-full items-center gap-2 rounded-input bg-banner px-4 py-3 text-small text-banner-ink shadow-float md:w-90',
          title: 'text-small',
          description: 'text-small opacity-80',
          icon: '[&_svg]:size-4',
          actionButton:
            'ml-auto rounded-pill border border-primary-border px-3 py-1 text-small font-medium text-banner-ink',
        },
      }}
    />
  );
}

/** Show a confirmation. Use the spec's exact words. */
export function toast(message: string): void {
  sonnerToast(message);
}
