import { lazy, Suspense, type ComponentType, type ReactNode } from 'react';
import { Skeleton } from './components/ui/feedback.js';

// Code splitting (performance budget, tools/check-bundle.mjs): Library pages, the board, generated
// blocks and the voice sheet load on first use, so opening the app loads only the shell and the
// conversation. `lazyNamed` keeps the named exports the screens already have.

// The props come from the named export itself, so a module that exports other things beside the
// component (types, helpers, constants) still types correctly.
type PropsOf<C> = C extends ComponentType<infer P> ? P : never;

export function lazyNamed<M extends Record<K, ComponentType<never>>, K extends keyof M & string>(
  load: () => Promise<M>,
  name: K,
): ComponentType<PropsOf<M[K]>> {
  return lazy(async () => ({ default: (await load())[name] as ComponentType<PropsOf<M[K]>> }));
}

/** Shown for the moment a page chunk loads: a page header and two card blocks, no text. */
export function PageFallback() {
  return (
    <div role="status" aria-live="polite" className="flex flex-col gap-6">
      <span className="sr-only">Loading</span>
      <Skeleton className="h-9 w-48 rounded-chip" />
      <Skeleton className="h-40 w-full rounded-card" />
      <Skeleton className="h-24 w-full rounded-card" />
    </div>
  );
}

export function Lazy({ children, fallback = <PageFallback /> }: { children: ReactNode; fallback?: ReactNode }) {
  return <Suspense fallback={fallback}>{children}</Suspense>;
}
