import type { ReactNode } from 'react';
import { Toaster } from '../ui/toast.js';
import { TooltipProvider } from '../ui/tooltip.js';
import { SideNav, TabBar, type ShellAction, type ShellNavItem } from './nav.js';
import { useTheme } from './theme.js';

// AppShell: the frame around every screen. It owns layout only; the app owns
// which screen is current and what navigating does (`current`, `onNavigate`).
//
//   <AppShell
//     nav={[{ id: 'today', label: 'Today', icon: CalendarCheckIcon }, ...]}
//     secondaryNav={[{ id: 'receipt', label: 'Receipt', icon: ReceiptIcon }, ...]}
//     phoneTabs={['today', 'cases', 'watchlist']}
//     current={view}
//     onNavigate={setView}
//     controls={<TopBarControls privateDisplay={...} approvals={...} onLock={...} />}
//   >
//     {screen}
//   </AppShell>
//
// Focus order: Skip to content, top-bar controls, navigation, content, and on
// a phone the tab bar last. Layout changes by CSS only, so the DOM and the
// keyboard order are the same at 375, 768 and 1440 (T27).

const SKIP_LINK_CLASS =
  'sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-pill focus:bg-card focus:px-4 focus:py-2 focus:text-body focus:text-ink focus:shadow-float';

export interface AppShellProps {
  /** Primary navigation, in order (sidebar, rail; the rest of More on phone). */
  nav: readonly ShellNavItem[];
  /** Pinned to the sidebar foot (Receipt, Settings); in More on phone. */
  secondaryNav?: readonly ShellNavItem[] | undefined;
  /** Ids shown in the phone tab bar (at most three; More is added). */
  phoneTabs?: readonly string[] | undefined;
  current: string;
  onNavigate: (id: string) => void;
  /** Top-bar title on phone and medium widths. Defaults to the current item's label. */
  title?: string | undefined;
  /** The top-bar controls, usually <TopBarControls />. */
  controls?: ReactNode | undefined;
  /** At most one <Banner />. */
  banner?: ReactNode | undefined;
  /** A main action reachable from the navigation (e.g. "Open a case"). */
  primaryAction?: ShellAction | undefined;
  children: ReactNode;
}

export function AppShell({
  nav,
  secondaryNav = [],
  phoneTabs,
  current,
  onNavigate,
  title,
  controls,
  banner,
  primaryAction,
  children,
}: AppShellProps) {
  useTheme(); // keeps <html data-theme> in step with the stored setting and the system
  const all = [...nav, ...secondaryNav];
  const barTitle = title ?? all.find((n) => n.id === current)?.label;
  const tabIds = phoneTabs ?? nav.slice(0, 3).map((n) => n.id);

  return (
    <TooltipProvider>
      <div className="min-h-dvh bg-page text-ink">
        <a href="#main" className={SKIP_LINK_CLASS}>
          Skip to content
        </a>
        <div className="md:pl-20 xl:pl-60">
          <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-line bg-page px-4 md:px-6 xl:px-8">
            {barTitle !== undefined ? (
              <span aria-hidden="true" className="min-w-0 truncate text-card-title text-ink xl:hidden">
                {barTitle}
              </span>
            ) : null}
            <div className="ml-auto">{controls}</div>
          </header>
          {banner}
          <SideNav
            nav={nav}
            secondaryNav={secondaryNav}
            current={current}
            onNavigate={onNavigate}
            primaryAction={primaryAction}
          />
          <main
            id="main"
            tabIndex={-1}
            className="mx-auto w-full max-w-content px-4 pt-6 pb-[calc(var(--lo-tabbar-h)+env(safe-area-inset-bottom)+24px)] outline-none md:px-6 md:pb-8 xl:px-8 xl:pt-8"
          >
            {children}
          </main>
        </div>
        <TabBar
          nav={nav}
          secondaryNav={secondaryNav}
          current={current}
          onNavigate={onNavigate}
          primaryAction={primaryAction}
          tabIds={tabIds}
        />
        <Toaster />
      </div>
    </TooltipProvider>
  );
}
