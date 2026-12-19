// The one place the app uses the View Transitions API (D-motion): the theme change and the
// conversation list reorder. Where the API is missing, or the owner asked for reduced motion,
// the update runs at once with no transition, so nothing waits on an animation.

type StartViewTransition = (update: () => void) => { finished: Promise<void>; ready?: Promise<void> };

export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function withViewTransition(update: () => void): void {
  const start = typeof document !== 'undefined' ? (document as Document & { startViewTransition?: StartViewTransition }).startViewTransition : undefined;
  if (start === undefined || prefersReducedMotion()) {
    update();
    return;
  }
  // A newer transition skips the one still running; that skip is expected, not an error.
  const transition = start.call(document, update) as { finished: Promise<void>; ready?: Promise<void> };
  transition.ready?.catch(() => {});
  transition.finished.catch(() => {});
}
