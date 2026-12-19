import { lazy, Suspense, useState } from 'react';
import type { ConfirmDialogProps } from './dialog.js';

// A controlled ConfirmDialog whose code (Radix AlertDialog) loads the first time it opens, then
// stays mounted so it can animate closed. For confirmations reachable from the first screen.

const ConfirmDialog = lazy(async () => ({ default: (await import('./dialog.js')).ConfirmDialog }));

export function LazyConfirmDialog(props: ConfirmDialogProps & { open: boolean }) {
  const [wanted, setWanted] = useState(props.open);
  if (props.open && !wanted) setWanted(true);
  if (!wanted) return null;
  return (
    <Suspense fallback={null}>
      <ConfirmDialog {...props} />
    </Suspense>
  );
}
