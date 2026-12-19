import { useEffect, useState } from 'react';

// Width class of the window, for the few pieces that change component (not just style) with
// the width: the canvas is a column, an overlay or a sheet. Everything else is CSS only.

export type WidthClass = 'phone' | 'medium' | 'wide';

const WIDE = '(min-width: 1440px)';
const MEDIUM = '(min-width: 768px)';

function current(): WidthClass {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return 'wide';
  if (window.matchMedia(WIDE).matches) return 'wide';
  if (window.matchMedia(MEDIUM).matches) return 'medium';
  return 'phone';
}

export function useWidthClass(): WidthClass {
  const [value, setValue] = useState<WidthClass>(current);
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return undefined;
    const lists = [window.matchMedia(WIDE), window.matchMedia(MEDIUM)];
    const onChange = (): void => setValue(current());
    for (const l of lists) l.addEventListener?.('change', onChange);
    return () => {
      for (const l of lists) l.removeEventListener?.('change', onChange);
    };
  }, []);
  return value;
}

export function useOnline(): boolean {
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine !== false));
  useEffect(() => {
    const up = (): void => setOnline(true);
    const down = (): void => setOnline(false);
    window.addEventListener('online', up);
    window.addEventListener('offline', down);
    return () => {
      window.removeEventListener('online', up);
      window.removeEventListener('offline', down);
    };
  }, []);
  return online;
}
