import { useCallback, useEffect, useState } from 'react';
import type { ApiResult } from './api.js';

export type Loaded<T> =
  | { state: 'loading' }
  | { state: 'error'; code: string; message: string }
  | { state: 'ready'; data: T; meta: Record<string, unknown> };

/** Loads once per key and again on reload(); a stale reply never overwrites a newer one. */
export function useLoad<T>(load: () => Promise<ApiResult<T>>, key: string): Loaded<T> & { reload: () => void } {
  const [loaded, setLoaded] = useState<Loaded<T>>({ state: 'loading' });
  const [tick, setTick] = useState(0);
  const reload = useCallback(() => setTick((t) => t + 1), []);
  useEffect(() => {
    let live = true;
    load().then(
      (res) => {
        if (!live) return;
        setLoaded(res.ok ? { state: 'ready', data: res.data, meta: res.meta } : { state: 'error', code: res.code, message: res.message });
      },
      (error: unknown) => {
        if (live) setLoaded({ state: 'error', code: 'INTERNAL', message: error instanceof Error ? error.message : 'load failed' });
      },
    );
    return () => {
      live = false;
    };
    // `load` is recreated each render; the key names what is loaded.
  }, [key, tick]);
  return { ...loaded, reload };
}
