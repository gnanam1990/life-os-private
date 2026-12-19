import type { ReactNode } from 'react';
import { Drawer } from 'vaul';

// The conversations drawer on phone and medium widths: slides in from the left (transform only,
// drag it back to close). Loaded by the chat shell the first time it opens.

export function ShellDrawer({ open, onOpenChange, children }: { open: boolean; onOpenChange: (open: boolean) => void; children: ReactNode }) {
  return (
    <Drawer.Root open={open} onOpenChange={onOpenChange} direction="left">
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 z-40 bg-ink/40 dark:bg-page/70" />
        <Drawer.Content aria-describedby={undefined} className="fixed inset-y-0 left-0 z-50 flex w-[min(85%,320px)] flex-col border-r border-line bg-page shadow-float outline-none md:w-70">
          <Drawer.Title className="sr-only">Conversations</Drawer.Title>
          {children}
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
