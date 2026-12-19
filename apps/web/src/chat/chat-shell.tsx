import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  BooksIcon,
  GearSixIcon,
  ListIcon,
  MagnifyingGlassIcon,
  PlusCircleIcon,
  SidebarSimpleIcon,
} from '@phosphor-icons/react';
import { cn } from '../components/ui/cn.js';
import { Masked } from '../components/ui/masked.js';
import { Banner } from '../components/app-shell/page-parts.js';
import { TopBarControls } from '../components/app-shell/top-bar.js';
import { useTheme } from '../components/app-shell/theme.js';
import { apiGet } from '../api.js';
import { useRecoveryLock } from '../features/recovery/recovery-shell.js';
import { go, type Route } from '../router.js';
import type { Transport } from '../transport.js';
import { useLoad } from '../use-load.js';
import { Lazy, lazyNamed } from '../lazy-route.js';
import { useThreads } from './data/use-threads.js';
import { LEGACY_BODY } from './legacy-body.js';
import { LIBRARY, Sidebar } from './sidebar/sidebar.js';
import type { CaseStateName } from './sidebar/thread-row.js';
import { NewChat } from './thread/new-chat.js';
import { ThreadSkeleton } from './thread/thread-skeleton.js';
import { useOnline } from './use-media.js';
import { BrandTile } from '../components/brand-mark.js';

// The chat frame (CHAT-UI 1.1): sidebar (240 at wide, the 80 rail at medium, a drawer on phone),
// the 56 top bar with the four always-reachable controls, one banner, then the thread column or
// a Library page, and the board beside the thread. Layout changes by CSS only, so the DOM and
// the keyboard order are the same at every width (T27).

const SKIP_LINK_CLASS =
  'sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-pill focus:bg-card focus:px-4 focus:py-2 focus:text-body focus:text-ink focus:shadow-float';
const COLLAPSE_KEY = 'lifeos.chat.sidebarCollapsed';
const CaseRoute = lazyNamed(() => import('./case-route.js'), 'CaseRoute');
// A conversation's code loads with the first one opened; the skeleton holds its exact layout.
const ThreadRoute = lazyNamed(() => import('./thread/thread-route.js'), 'ThreadRoute');
const ShellDrawer = lazyNamed(() => import('./shell-drawer.js'), 'ShellDrawer');
// Toasts are rare; their code (sonner) loads after the first paint.
const Toaster = lazyNamed(() => import('../components/ui/toast.js'), 'Toaster');

const PAGE_TITLES: Record<string, string> = {
  ...Object.fromEntries(LIBRARY.map((l) => [l.id, l.label])),
  'open-case': 'Open a case',
  settings: 'Settings',
  recovery: 'Recovery',
  approvals: 'Approvals',
  'workspace-new': 'New workspace',
  workspace: 'Workspace',
  case: 'Case',
  new: 'New conversation',
};

export interface ChatShellProps {
  transport: Transport;
  route: Route;
  privateDisplay: { on: boolean; onChange: (on: boolean) => void };
  /** Renders a Library or settings page for the route (the app's screen table). */
  page: (route: Route) => ReactNode;
}

function readCollapsed(): boolean {
  try {
    return localStorage.getItem(COLLAPSE_KEY) === '1';
  } catch {
    return false;
  }
}

function railButtonClass(active = false): string {
  return cn(
    'relative flex w-full flex-col items-center justify-center gap-1 rounded-chip px-1 py-2 text-ink-2',
    'transition-colors duration-(--lo-dur-2) ease-out hover:bg-raised hover:text-ink',
    active && 'bg-card text-ink shadow-card hover:bg-card',
  );
}

export function ChatShell({ transport, route, privateDisplay, page }: ChatShellProps) {
  useTheme();
  const threads = useThreads(transport);
  const lock = useRecoveryLock();
  const online = useOnline();
  const [drawer, setDrawer] = useState<null | 'list' | 'search'>(null);
  // The drawer's code loads on first use and then stays mounted so it can animate closed.
  const [drawerUsed, setDrawerUsed] = useState(false);
  if (drawer !== null && !drawerUsed) setDrawerUsed(true);
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const [loadedTitle, setLoadedTitle] = useState<{ id: string; title: string } | null>(null);
  const cases = useLoad(
    () => apiGet<{ cases: { id: string; state: CaseStateName }[] }>(transport, '/v1/cases'),
    `cases-${threads.threads.length}`,
  );

  const caseStates = useMemo(() => {
    const map = new Map<string, CaseStateName>();
    if (cases.state === 'ready' && Array.isArray(cases.data?.cases))
      for (const c of cases.data.cases) map.set(c.id, c.state);
    return map;
  }, [cases]);

  const currentId =
    route.name === 'thread'
      ? route.id
      : route.name === 'decisions'
        ? 'decisions'
        : route.name === 'receipt'
          ? 'receipt'
          : route.name;
  const toggleCollapsed = (): void => {
    setCollapsed((c) => {
      try {
        localStorage.setItem(COLLAPSE_KEY, c ? '0' : '1');
      } catch {
        /* storage unavailable: the choice lasts for this window only */
      }
      return !c;
    });
  };

  // A workspace made on another page (Workspaces, setup) must be in the list when the owner comes
  // back to New conversation, or the message box stays disabled until a full reload.
  const reloadThreads = threads.reload;
  useEffect(() => {
    if (route.name === 'new') reloadThreads();
  }, [route.name, reloadThreads]);

  const disabledReason = lock.locked ? 'Locked' : !online ? 'Offline. Saved data can still be read.' : null;
  const threadTitle =
    route.name === 'thread'
      ? (threads.threads.find((t) => t.id === route.id)?.title ??
        (loadedTitle?.id === route.id ? loadedTitle.title : null))
      : null;
  const barTitle =
    route.name === 'thread' ? (threadTitle ?? 'Conversation') : (PAGE_TITLES[route.name] ?? '');
  const onLoaded = useCallback(
    (info: { title: string }) => {
      if (route.name === 'thread') setLoadedTitle({ id: route.id, title: info.title });
    },
    [route],
  );

  const sidebar = (inDrawer: boolean) => (
    <Sidebar
      threads={threads.threads}
      workspaces={threads.workspaces}
      unread={threads.unread}
      caseStates={caseStates}
      current={currentId}
      loadError={
        threads.load.state === 'error'
          ? threads.load.code === 'NOT_FOUND'
            ? 'Conversations are not available on this service yet.'
            : 'Could not load conversations.'
          : null
      }
      onNewConversation={() => go({ name: 'new' })}
      onNavigate={inDrawer ? () => setDrawer(null) : undefined}
      onUpdate={async (t, patch) => {
        const failed = await threads.update(t, patch);
        if (failed === null) threads.reload();
        return failed;
      }}
      onCollapse={inDrawer ? undefined : toggleCollapsed}
      autoFocusSearch={inDrawer && drawer === 'search'}
    />
  );

  let content: ReactNode;
  if (route.name === 'new') {
    content = (
      <NewChat
        transport={transport}
        workspaces={threads.workspaces}
        workspacesLoaded={threads.load.state !== 'loading'}
        create={threads.create}
        disabledReason={disabledReason}
      />
    );
  } else if (route.name === 'thread') {
    content = (
      <Lazy fallback={<ThreadSkeleton />}>
        <ThreadRoute
          key={route.id}
          transport={transport}
          threadId={route.id}
          board={route.board}
          workspaces={threads.workspaces}
          disabledReason={disabledReason}
          onLoaded={onLoaded}
        />
      </Lazy>
    );
  } else {
    content = (
      <div className="min-h-0 flex-1 overflow-y-auto [scrollbar-gutter:stable]">
        <div
          className={cn('mx-auto w-full max-w-content px-4 pt-6 pb-12 md:px-6 xl:px-8 xl:pt-8', LEGACY_BODY)}
        >
          {route.name === 'case' ? (
            <Lazy>
              <CaseRoute transport={transport} id={route.id} tab={route.tab} />
            </Lazy>
          ) : (
            page(route)
          )}
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="flex h-dvh overflow-hidden bg-page text-ink" data-testid="chat-shell">
        <a href="#main" className={SKIP_LINK_CLASS}>
          Skip to content
        </a>
        {/* Wide: the full sidebar (unless collapsed by hand). */}
        <aside
          aria-label="Sidebar"
          className={cn(
            'hidden w-60 shrink-0 border-r border-line bg-page',
            !collapsed && 'xl:flex xl:flex-col',
          )}
        >
          {sidebar(false)}
        </aside>
        {/* Medium (and wide when collapsed): the 80 rail. */}
        <nav
          aria-label="Rail"
          className={cn(
            'hidden w-20 shrink-0 flex-col items-stretch gap-1 border-r border-line bg-page px-2 py-2 md:flex',
            !collapsed && 'xl:hidden',
          )}
        >
          <div className="flex h-12 items-center justify-center">
            <BrandTile className="size-6" />
          </div>
          <button
            type="button"
            aria-label="Start a new conversation"
            onClick={() => go({ name: 'new' })}
            className={railButtonClass(route.name === 'new')}
          >
            <PlusCircleIcon aria-hidden="true" className="size-5.5" />
            <span className="text-caption">New</span>
          </button>
          <button
            type="button"
            aria-label="Search conversations"
            onClick={() => setDrawer('search')}
            className={railButtonClass()}
          >
            <MagnifyingGlassIcon aria-hidden="true" className="size-5.5" />
            <span className="text-caption">Search</span>
          </button>
          <button
            type="button"
            aria-label="Show conversations and the Library"
            onClick={() => setDrawer('list')}
            className={railButtonClass()}
          >
            <BooksIcon aria-hidden="true" className="size-5.5" />
            <span className="text-caption">Library</span>
          </button>
          <div className="mt-auto flex flex-col gap-1">
            {collapsed ? (
              <button
                type="button"
                aria-label="Expand the sidebar"
                onClick={toggleCollapsed}
                className={cn(railButtonClass(), 'hidden xl:flex')}
              >
                <SidebarSimpleIcon aria-hidden="true" className="size-5.5" />
                <span className="text-caption">Expand</span>
              </button>
            ) : null}
            <a
              href="#/settings"
              aria-label="Open Settings"
              className={railButtonClass(route.name === 'settings')}
            >
              <GearSixIcon aria-hidden="true" className="size-5.5" />
              <span className="text-caption">Settings</span>
            </a>
          </div>
        </nav>
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="flex h-14 shrink-0 items-center gap-2 border-b border-line bg-page px-2 md:px-4">
            <button
              type="button"
              aria-label="Open conversations"
              onClick={() => setDrawer('list')}
              className="flex size-11 shrink-0 items-center justify-center rounded-pill text-ink-2 transition-colors duration-(--lo-dur-2) hover:bg-raised hover:text-ink md:hidden"
            >
              <ListIcon aria-hidden="true" className="size-5" />
            </button>
            <span className="min-w-0 flex-1 truncate px-1 text-card-title text-ink">
              {route.name === 'thread' && threadTitle !== null ? <Masked>{barTitle}</Masked> : barTitle}
            </span>
            <TopBarControls
              privateDisplay={privateDisplay}
              approvals={{ onOpen: () => go({ name: 'approvals' }), current: route.name === 'approvals' }}
              onLock={lock.locked || lock.busy ? undefined : () => void lock.lock()}
            />
          </header>
          {lock.locked ? (
            <Banner
              kind="locked"
              action={
                <button
                  type="button"
                  disabled={lock.busy}
                  onClick={() => void lock.unlock()}
                  className="h-8 shrink-0 rounded-pill border border-banner-ink/40 px-3 text-small font-medium"
                >
                  I completed device sign-in
                </button>
              }
            >
              The app is locked. Saved data can still be read; nothing is sent.
            </Banner>
          ) : !online ? (
            <Banner kind="offline">Offline. Saved data can still be read.</Banner>
          ) : null}
          {lock.error !== null ? (
            <p role="alert" className="border-b border-line bg-muted px-4 py-2 text-small text-ink">
              {lock.error}
            </p>
          ) : null}
          <main id="main" tabIndex={-1} className="flex min-h-0 flex-1 flex-col outline-none">
            {content}
          </main>
        </div>
        {drawerUsed ? (
          <Lazy fallback={null}>
            <ShellDrawer
              open={drawer !== null}
              onOpenChange={(o) => setDrawer(o ? (drawer ?? 'list') : null)}
            >
              {drawer !== null ? sidebar(true) : null}
            </ShellDrawer>
          </Lazy>
        ) : null}
        <Lazy fallback={null}>
          <Toaster />
        </Lazy>
      </div>
    </>
  );
}
