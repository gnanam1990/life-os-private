// jsdom lacks a few browser APIs that Radix, vaul and sonner call. Import this
// file first in a component test. Nothing here changes component behaviour.

class ResizeObserverStub {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
}

const g = globalThis as Record<string, unknown>;
if (typeof g['ResizeObserver'] === 'undefined') g['ResizeObserver'] = ResizeObserverStub;

if (typeof window !== 'undefined') {
  if (typeof window.matchMedia !== 'function') {
    window.matchMedia = (query: string) =>
      ({
        matches: false,
        media: query,
        onchange: null,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
        addListener: () => undefined,
        removeListener: () => undefined,
        dispatchEvent: () => false,
      }) as MediaQueryList;
  }
  const proto = window.HTMLElement.prototype as unknown as Record<string, unknown>;
  if (typeof proto['scrollIntoView'] !== 'function') proto['scrollIntoView'] = () => undefined;
  if (typeof proto['hasPointerCapture'] !== 'function') proto['hasPointerCapture'] = () => false;
  if (typeof proto['setPointerCapture'] !== 'function') proto['setPointerCapture'] = () => undefined;
  if (typeof proto['releasePointerCapture'] !== 'function') proto['releasePointerCapture'] = () => undefined;
  // vaul reads the computed transform on release; jsdom leaves it empty.
  const computed = window.getComputedStyle.bind(window);
  window.getComputedStyle = ((el: Element, pseudo?: string | null) => {
    const style = computed(el, pseudo);
    if (style.transform !== '') return style;
    return new Proxy(style, {
      get: (target, key) => (key === 'transform' ? 'none' : Reflect.get(target, key, target)),
    });
  }) as typeof window.getComputedStyle;
  // axe probes canvas for icon ligatures; jsdom has no canvas. Report "none".
  window.HTMLCanvasElement.prototype.getContext = (() => null) as typeof window.HTMLCanvasElement.prototype.getContext;
  if (typeof (window as unknown as Record<string, unknown>)['PointerEvent'] === 'undefined') {
    (window as unknown as Record<string, unknown>)['PointerEvent'] = window.MouseEvent;
  }
}
