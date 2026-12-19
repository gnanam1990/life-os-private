// @vitest-environment jsdom
import { renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useArrivals } from '../use-arrivals.js';
import { withViewTransition } from '../view-transition.js';

describe('useArrivals', () => {
  it('marks only ids added after the first render as arrivals', () => {
    const { result, rerender } = renderHook(({ ids }) => useArrivals(ids, 'thr_a'), { initialProps: { ids: ['m1', 'm2'] } });
    expect(result.current('m1')).toBe(false);
    rerender({ ids: ['m1', 'm2', 'm3'] });
    expect(result.current('m2')).toBe(false);
    expect(result.current('m3')).toBe(true);
  });

  it('starts again for another conversation', () => {
    const { result, rerender } = renderHook(({ ids, scope }) => useArrivals(ids, scope), { initialProps: { ids: ['m1'], scope: 'thr_a' } });
    rerender({ ids: ['x1', 'x2'], scope: 'thr_b' });
    expect(result.current('x1')).toBe(false);
    expect(result.current('x2')).toBe(false);
  });
});

describe('withViewTransition', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    delete (document as { startViewTransition?: unknown }).startViewTransition;
  });

  it('runs the update at once where the API is missing', () => {
    const update = vi.fn();
    withViewTransition(update);
    expect(update).toHaveBeenCalledOnce();
  });

  it('runs the update inside a view transition where the API exists', () => {
    const start = vi.fn((fn: () => void) => {
      fn();
      return { finished: Promise.resolve() };
    });
    (document as { startViewTransition?: unknown }).startViewTransition = start;
    const update = vi.fn();
    withViewTransition(update);
    expect(start).toHaveBeenCalledOnce();
    expect(update).toHaveBeenCalledOnce();
  });

  it('skips the transition when reduced motion is asked for', () => {
    const start = vi.fn();
    (document as { startViewTransition?: unknown }).startViewTransition = start;
    vi.spyOn(window, 'matchMedia').mockReturnValue({ matches: true } as MediaQueryList);
    const update = vi.fn();
    withViewTransition(update);
    expect(start).not.toHaveBeenCalled();
    expect(update).toHaveBeenCalledOnce();
  });
});
