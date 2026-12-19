import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { CaretLeftIcon, CaretRightIcon } from '@phosphor-icons/react';
import { Tabs as TabsPrimitive, ToggleGroup } from 'radix-ui';
import { cn } from './cn.js';

// Tabs: segmented look. One tab stop; arrow keys move between tabs; Tab moves
// into the panel. On a phone the track scrolls sideways, it never wraps.
// Panels swap in place, with no animation.
//
// SegmentedControl: the same look for a single choice that is not a set of
// panels (theme, watch setting, model route). It is a radio-like group.

const trackClass = 'inline-flex max-w-full items-center gap-1 overflow-x-auto rounded-input bg-raised p-1';
const itemClass = cn(
  'inline-flex h-10 pointer-coarse:h-11 shrink-0 items-center justify-center gap-2 rounded-chip px-3 text-small font-medium whitespace-nowrap text-ink-2',
  'transition-[background-color,color] duration-(--lo-dur-2) ease-out hover:text-ink',
  'disabled:pointer-events-none disabled:opacity-40 [&_svg]:size-4',
);
const activeClass =
  'data-[state=active]:bg-card data-[state=active]:text-ink data-[state=active]:shadow-card';

export interface TabItem {
  value: string;
  label: ReactNode;
  disabled?: boolean | undefined;
}

export interface TabsProps {
  items: readonly TabItem[];
  value?: string | undefined;
  defaultValue?: string | undefined;
  onValueChange?: ((value: string) => void) | undefined;
  /** Accessible name of the tab list, e.g. "Case sections". */
  label: string;
  children: ReactNode;
  className?: string | undefined;
}

/** Which ends of a sideways-scrolling track have tabs cut off. */
export interface TrackEdges {
  start: boolean;
  end: boolean;
}

// Below this many pixels from an end, the end counts as reached (sub-pixel widths, zoom).
const EDGE_SLACK = 2;
// One press of an edge button moves the track by this share of its visible width.
const SCROLL_SHARE = 0.6;

export function trackEdges(el: Pick<HTMLElement, 'scrollLeft' | 'scrollWidth' | 'clientWidth'>): TrackEdges {
  return {
    start: el.scrollLeft > EDGE_SLACK,
    end: el.scrollLeft + el.clientWidth < el.scrollWidth - EDGE_SLACK,
  };
}

/** Fades the cut-off ends of the track so a hidden tab reads as "more this way". */
function edgeMask(edges: TrackEdges): string | undefined {
  if (!edges.start && !edges.end) return undefined;
  const from = edges.start ? 'transparent 0, black 40px' : 'black 0';
  const to = edges.end ? 'black calc(100% - 40px), transparent 100%' : 'black 100%';
  return `linear-gradient(to right, ${from}, ${to})`;
}

function EdgeButton({ side, onPress }: { side: 'start' | 'end'; onPress: () => void }) {
  const Icon = side === 'start' ? CaretLeftIcon : CaretRightIcon;
  // Pointer help only: keyboards move with the arrow keys, which also scroll the track.
  return (
    <button
      type="button"
      tabIndex={-1}
      aria-label={side === 'start' ? 'Show earlier tabs' : 'Show more tabs'}
      onClick={onPress}
      data-kit=""
      className={cn(
        'absolute top-1/2 z-10 inline-flex size-8 -translate-y-1/2 animate-fade-in items-center justify-center rounded-full border border-line bg-card text-ink shadow-card',
        'transition-colors duration-(--lo-dur-2) hover:bg-raised motion-reduce:animate-none [&_svg]:size-4',
        side === 'start' ? 'left-0' : 'right-0',
      )}
    >
      <Icon aria-hidden="true" weight="bold" />
    </button>
  );
}

/** Tracks the cut-off ends of a scrolling list; keeps the active tab in view when it changes. */
function useTrackEdges(active: string | undefined) {
  const ref = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState<TrackEdges>({ start: false, end: false });
  const measure = useCallback(() => {
    const el = ref.current;
    if (el === null) return;
    const next = trackEdges(el);
    setEdges((prev) => (prev.start === next.start && prev.end === next.end ? prev : next));
  }, []);
  useEffect(() => {
    const el = ref.current;
    if (el === null) return;
    measure();
    el.addEventListener('scroll', measure, { passive: true });
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    observer?.observe(el);
    return () => {
      el.removeEventListener('scroll', measure);
      observer?.disconnect();
    };
  }, [measure]);
  useEffect(() => {
    const tab = ref.current?.querySelector<HTMLElement>('[data-state="active"]');
    if (tab !== null && tab !== undefined && typeof tab.scrollIntoView === 'function')
      tab.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [active]);
  const scrollBy = (direction: 1 | -1): void => {
    const el = ref.current;
    if (el !== null) el.scrollBy({ left: direction * el.clientWidth * SCROLL_SHARE, behavior: 'smooth' });
  };
  return { ref, edges, scrollBy };
}

export function Tabs({ items, value, defaultValue, onValueChange, label, children, className }: TabsProps) {
  const { ref, edges, scrollBy } = useTrackEdges(value);
  const mask = edgeMask(edges);
  return (
    <TabsPrimitive.Root
      {...(value !== undefined ? { value } : {})}
      {...(defaultValue !== undefined ? { defaultValue } : {})}
      {...(onValueChange !== undefined ? { onValueChange } : {})}
      className={cn('flex flex-col gap-4', className)}
    >
      <div
        className="relative max-w-full min-w-0 self-start"
        data-edges={`${edges.start ? 'start' : ''}${edges.end ? ' end' : ''}`.trim() || undefined}
      >
        {edges.start ? <EdgeButton side="start" onPress={() => scrollBy(-1)} /> : null}
        <TabsPrimitive.List
          ref={ref}
          aria-label={label}
          className={cn(trackClass, 'flex [scrollbar-width:none] [&::-webkit-scrollbar]:hidden')}
          style={mask !== undefined ? { maskImage: mask, WebkitMaskImage: mask } : undefined}
        >
          {items.map((t) => (
            <TabsPrimitive.Trigger
              key={t.value}
              value={t.value}
              {...(t.disabled !== undefined ? { disabled: t.disabled } : {})}
              className={cn(itemClass, activeClass)}
            >
              {t.label}
            </TabsPrimitive.Trigger>
          ))}
        </TabsPrimitive.List>
        {edges.end ? <EdgeButton side="end" onPress={() => scrollBy(1)} /> : null}
      </div>
      {children}
    </TabsPrimitive.Root>
  );
}

export function TabPanel({
  value,
  children,
  className,
}: {
  value: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <TabsPrimitive.Content value={value} className={cn('min-w-0', className)}>
      {children}
    </TabsPrimitive.Content>
  );
}

export interface SegmentedControlProps {
  items: readonly TabItem[];
  value: string;
  onValueChange: (value: string) => void;
  label: string;
  className?: string | undefined;
}

export function SegmentedControl({ items, value, onValueChange, label, className }: SegmentedControlProps) {
  return (
    <ToggleGroup.Root
      type="single"
      value={value}
      onValueChange={(v) => {
        // A segmented control always has one choice; ignore "deselect".
        if (v !== '') onValueChange(v);
      }}
      aria-label={label}
      className={cn(trackClass, className)}
    >
      {items.map((t) => (
        <ToggleGroup.Item
          key={t.value}
          value={t.value}
          {...(t.disabled !== undefined ? { disabled: t.disabled } : {})}
          className={cn(
            itemClass,
            'data-[state=on]:bg-card data-[state=on]:text-ink data-[state=on]:shadow-card',
          )}
        >
          {t.label}
        </ToggleGroup.Item>
      ))}
    </ToggleGroup.Root>
  );
}
