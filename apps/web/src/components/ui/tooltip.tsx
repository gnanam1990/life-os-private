import {
  cloneElement,
  isValidElement,
  useEffect,
  useState,
  type FocusEvent,
  type PointerEvent,
  type ReactElement,
  type ReactNode,
} from 'react';

// Tooltip: only for the exact time behind a relative time. Never the only
// carrier of a reason or a label (no action depends on hover). Opens on hover
// and on keyboard focus. Each tooltip carries its own provider. The Radix code
// (tooltip-impl.tsx, with its positioning) loads right after the first paint;
// until then the trigger renders as itself, and a hover or focus that lands in
// that moment opens the tooltip once the code is in.

type Module = typeof import('./tooltip-impl.js');
let implModule: Module | null = null;
let loading: Promise<Module> | null = null;
function loadTooltip(): Promise<Module> {
  loading ??= import('./tooltip-impl.js').then((m) => (implModule = m));
  return loading;
}

/** Kept for trees written against a shared provider; every tooltip now has its own. */
export function TooltipProvider({ children }: { children: ReactNode; delayDuration?: number }) {
  return <>{children}</>;
}

export interface TooltipProps {
  content: ReactNode;
  children: ReactNode;
  side?: 'top' | 'bottom' | 'left' | 'right' | undefined;
}

type TriggerProps = {
  onFocus?: (e: FocusEvent<HTMLElement>) => void;
  onBlur?: (e: FocusEvent<HTMLElement>) => void;
  onPointerEnter?: (e: PointerEvent<HTMLElement>) => void;
  onPointerLeave?: (e: PointerEvent<HTMLElement>) => void;
};

export function Tooltip({ content, children, side = 'top' }: TooltipProps) {
  const [mod, setMod] = useState<Module | null>(implModule);
  const [wanted, setWanted] = useState(false);
  useEffect(() => {
    if (mod !== null) return;
    let live = true;
    loadTooltip().then(
      (m) => live && setMod(m),
      () => {
        /* offline after an update: the trigger stays as it is; the next mount retries */
        loading = null;
      },
    );
    return () => {
      live = false;
    };
  }, [mod]);

  if (mod !== null) {
    return (
      <mod.TooltipImpl content={content} side={side} defaultOpen={wanted}>
        {children}
      </mod.TooltipImpl>
    );
  }
  if (!isValidElement<TriggerProps>(children)) return children;
  const child = children as ReactElement<TriggerProps>;
  return cloneElement(child, {
    onFocus: (e) => {
      child.props.onFocus?.(e);
      setWanted(true);
    },
    onBlur: (e) => {
      child.props.onBlur?.(e);
      setWanted(false);
    },
    onPointerEnter: (e) => {
      child.props.onPointerEnter?.(e);
      setWanted(true);
    },
    onPointerLeave: (e) => {
      child.props.onPointerLeave?.(e);
      setWanted(false);
    },
  });
}
