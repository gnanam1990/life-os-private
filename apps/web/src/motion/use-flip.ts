import { useLayoutEffect, useRef, type RefObject } from 'react';
import { prefersReducedMotion } from './view-transition.js';

const SELECTOR = '[data-flip]';

/**
 * List reorder (D-motion): when an element marked `data-flip="<key>"` moves inside the container
 * between renders, it slides from its old place to its new one (FLIP, transform only, through the
 * Web Animations API). New and removed elements are left alone; nothing moves under reduced
 * motion, and input is never blocked because only a transform plays.
 */
export function useFlip(container: RefObject<HTMLElement | null>, signature: string): void {
  const last = useRef<Map<string, number>>(new Map());
  useLayoutEffect(() => {
    const root = container.current;
    if (root === null) return;
    const next = new Map<string, number>();
    const reduce = prefersReducedMotion();
    for (const el of root.querySelectorAll<HTMLElement>(SELECTOR)) {
      const key = el.dataset.flip;
      if (key === undefined) continue;
      const top = el.getBoundingClientRect().top;
      next.set(key, top);
      const before = last.current.get(key);
      if (reduce || before === undefined || typeof el.animate !== 'function') continue;
      const delta = before - top;
      if (Math.abs(delta) < 1) continue;
      el.animate([{ transform: `translateY(${delta}px)` }, { transform: 'translateY(0)' }], { duration: 240, easing: 'cubic-bezier(0.4, 0, 0.2, 1)' });
    }
    last.current = next;
  }, [container, signature]);
}
