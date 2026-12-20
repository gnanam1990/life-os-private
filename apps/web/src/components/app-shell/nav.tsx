import { useState } from 'react';
import { DotsThreeIcon, PlusIcon, type Icon } from '@phosphor-icons/react';
import { cn } from '../ui/cn.js';
import { Sheet } from '../ui/sheet.js';
import { ThemeMenu } from './theme-control.js';
import { ThemeSegmented } from './theme-segmented.js';
import { BrandTile } from '../brand-mark.js';

// Navigation in three forms, one set of items:
//   phone  (<768)    bottom tab bar: up to three items + More (a sheet)
//   medium (768+)    80px rail: 22px icon over a 12px label
//   wide   (1440+)   240px sidebar: 18px icon + label, 36px rows
// The current item has aria-current="page", the Fill icon and a 2px ink bar,
// never colour alone.

export interface ShellNavItem {
  id: string;
  label: string;
  icon: Icon;
}

export interface ShellAction {
  label: string;
  onSelect: () => void;
}

interface NavProps {
  nav: readonly ShellNavItem[];
  secondaryNav: readonly ShellNavItem[];
  current: string;
  onNavigate: (id: string) => void;
  primaryAction: ShellAction | undefined;
}

/** Rail at md, sidebar at xl. Its rows share this class (also the theme menu row). */
export const sideRowClass = cn(
  'relative flex w-full flex-col items-center justify-center gap-1 rounded-chip px-1 py-2 text-ink-2',
  'transition-colors duration-(--lo-dur-2) ease-out hover:bg-raised hover:text-ink',
  'xl:h-9 xl:flex-row xl:justify-start xl:gap-3 xl:px-3 xl:py-0',
);
const activeRowClass = cn(
  'bg-card text-ink shadow-card hover:bg-card',
  "before:absolute before:inset-y-2 before:left-0 before:w-0.5 before:rounded-pill before:bg-ink before:content-['']",
);

function SideRow({ item, current, onNavigate }: { item: ShellNavItem; current: string; onNavigate: (id: string) => void }) {
  const active = item.id === current;
  const ItemIcon = item.icon;
  return (
    <li>
      <button
        type="button"
        aria-current={active ? 'page' : undefined}
        onClick={() => onNavigate(item.id)}
        className={cn(sideRowClass, active && activeRowClass)}
      >
        <ItemIcon aria-hidden="true" weight={active ? 'fill' : 'regular'} className="size-5.5 shrink-0 xl:size-4.5" />
        <span className="text-caption xl:text-small xl:font-medium">{item.label}</span>
      </button>
    </li>
  );
}

export function SideNav({ nav, secondaryNav, current, onNavigate, primaryAction }: NavProps) {
  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-20 flex-col border-r border-line bg-page md:flex xl:w-60">
      <div className="flex h-14 shrink-0 items-center justify-center gap-3 xl:justify-start xl:px-6">
        <BrandTile className="size-6" />
        <span className="hidden text-card-title font-semibold text-ink xl:inline">Life OS</span>
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto px-2 pt-2 pb-4 xl:px-3">
        {primaryAction !== undefined ? (
          <button
            type="button"
            onClick={primaryAction.onSelect}
            className={cn(
              'flex h-11 items-center justify-center gap-2 rounded-pill border border-primary-border bg-primary text-small font-medium text-primary-ink',
              'transition-colors duration-(--lo-dur-2) ease-out hover:bg-primary-hover',
            )}
            aria-label={primaryAction.label}
          >
            <PlusIcon aria-hidden="true" className="size-4.5" />
            <span className="hidden xl:inline">{primaryAction.label}</span>
          </button>
        ) : null}
        <nav aria-label="Main">
          <ul className="flex flex-col gap-1">
            {nav.map((item) => (
              <SideRow key={item.id} item={item} current={current} onNavigate={onNavigate} />
            ))}
          </ul>
        </nav>
        <div className="mt-auto flex flex-col gap-1">
          {secondaryNav.length > 0 ? (
            <nav aria-label="More">
              <ul className="flex flex-col gap-1">
                {secondaryNav.map((item) => (
                  <SideRow key={item.id} item={item} current={current} onNavigate={onNavigate} />
                ))}
              </ul>
            </nav>
          ) : null}
          <ThemeMenu rowClassName={sideRowClass} />
        </div>
      </div>
    </aside>
  );
}

export interface TabBarProps extends NavProps {
  /** Ids of the (at most three) items in the bar; the rest go in More. */
  tabIds: readonly string[];
}

const tabClass = cn(
  'relative flex h-14 w-full flex-col items-center justify-center gap-1 text-caption text-ink-3',
  // Ring drawn inside the item so it is not clipped at the screen edge.
  'focus-visible:rounded-chip focus-visible:-outline-offset-4',
  'transition-colors duration-(--lo-dur-2) ease-out',
);
const activeTabClass =
  "text-ink before:absolute before:inset-x-4 before:top-0 before:h-0.5 before:rounded-pill before:bg-ink before:content-['']";

export function TabBar({ nav, secondaryNav, current, onNavigate, primaryAction, tabIds }: TabBarProps) {
  const [moreOpen, setMoreOpen] = useState(false);
  const all = [...nav, ...secondaryNav];
  const tabs = tabIds
    .slice(0, 3)
    .map((id) => all.find((n) => n.id === id))
    .filter((n): n is ShellNavItem => n !== undefined);
  const rest = all.filter((n) => !tabs.includes(n));
  const moreActive = rest.some((n) => n.id === current);
  const go = (id: string) => {
    setMoreOpen(false);
    onNavigate(id);
  };

  return (
    <nav aria-label="Tab bar" className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-card pb-safe md:hidden">
      <ul className="grid grid-cols-4">
        {tabs.map((item) => {
          const active = item.id === current;
          const ItemIcon = item.icon;
          return (
            <li key={item.id}>
              <button
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => onNavigate(item.id)}
                className={cn(tabClass, 'w-full', active && activeTabClass)}
              >
                <ItemIcon aria-hidden="true" weight={active ? 'fill' : 'regular'} className="size-5.5" />
                {item.label}
              </button>
            </li>
          );
        })}
        <li>
          <Sheet
            open={moreOpen}
            onOpenChange={setMoreOpen}
            title="More"
            trigger={
              <button
                type="button"
                aria-current={moreActive ? 'page' : undefined}
                className={cn(tabClass, 'w-full', moreActive && activeTabClass)}
              >
                <DotsThreeIcon aria-hidden="true" weight={moreActive ? 'fill' : 'regular'} className="size-5.5" />
                More
              </button>
            }
          >
            <MoreList items={rest} current={current} onNavigate={go} primaryAction={primaryAction} close={() => setMoreOpen(false)} />
          </Sheet>
        </li>
      </ul>
    </nav>
  );
}

function MoreList({
  items,
  current,
  onNavigate,
  primaryAction,
  close,
}: {
  items: readonly ShellNavItem[];
  current: string;
  onNavigate: (id: string) => void;
  primaryAction: ShellAction | undefined;
  close: () => void;
}) {
  return (
    <div className="flex flex-col gap-4">
      <ul className="flex flex-col">
        {items.map((item) => {
          const active = item.id === current;
          const ItemIcon = item.icon;
          return (
            <li key={item.id} className="border-b border-line last:border-b-0">
              <button
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => onNavigate(item.id)}
                className="flex h-12 w-full items-center gap-3 text-body text-ink"
              >
                <ItemIcon aria-hidden="true" weight={active ? 'fill' : 'regular'} className="size-5.5 text-ink-2" />
                {item.label}
              </button>
            </li>
          );
        })}
      </ul>
      {primaryAction !== undefined ? (
        <button
          type="button"
          onClick={() => {
            close();
            primaryAction.onSelect();
          }}
          className="flex h-11 items-center justify-center gap-2 rounded-pill border border-primary-border bg-primary text-body font-medium text-primary-ink"
        >
          <PlusIcon aria-hidden="true" className="size-4.5" />
          {primaryAction.label}
        </button>
      ) : null}
      <div className="flex items-center justify-between gap-3">
        <span className="text-small text-ink-2">Theme</span>
        <ThemeSegmented />
      </div>
    </div>
  );
}
