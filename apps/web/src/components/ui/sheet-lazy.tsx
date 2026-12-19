import { lazy, Suspense, useState } from 'react';
import type { SheetProps } from './sheet.js';

// A controlled Sheet whose code (vaul) loads the first time it opens. It stays mounted after
// that so it can animate closed. Use it for sheets that open on demand from the first screen.

const Sheet = lazy(async () => ({ default: (await import('./sheet.js')).Sheet }));

export function LazySheet(props: SheetProps & { open: boolean }) {
  const [wanted, setWanted] = useState(props.open);
  if (props.open && !wanted) setWanted(true);
  if (!wanted) return null;
  return (
    <Suspense fallback={null}>
      <Sheet {...props} />
    </Suspense>
  );
}
