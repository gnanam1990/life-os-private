import { useMemo, useRef, useState, type ReactNode } from 'react';
import { Collapsible } from 'radix-ui';
import {
  BinocularsIcon,
  BooksIcon,
  CalendarCheckIcon,
  CaretRightIcon,
  FoldersIcon,
  GearSixIcon,
  MagnifyingGlassIcon,
  MapTrifoldIcon,
  MicrophoneIcon,
  PlusCircleIcon,
  ReceiptIcon,
  ScalesIcon,
  SidebarSimpleIcon,
  SquaresFourIcon,
  VaultIcon,
  type Icon,
} from '@phosphor-icons/react';
import type { Thread, Workspace } from '@lifeos/contracts';
import { BrandTile } from '../../components/brand-mark.js';
import { cn } from '../../components/ui/cn.js';
import { ThemeMenu } from '../../components/app-shell/theme-control.js';
import { BUCKET_PAGE, groupThreads, type WorkspaceGroup } from './group-threads.js';
import { activeRowClass, rowClass, ThreadRow, type CaseStateName } from './thread-row.js';
import { deviceTimeZone } from '../format.js';
import { useFlip } from '../../motion/use-flip.js';
import type { ThreadPatch } from '../data/thread-client.js';

// The conversation sidebar (CHAT-UI 1.2): wordmark, New conversation, search, pinned,
// conversations by workspace then date, archived, Library and Settings. The same list renders
// in the wide column, the medium drawer and the phone drawer; the 80 rail is its own strip.

export interface LibraryItem {
  id: string;
  label: string;
  icon: Icon;
  href: string;
}

export const LIBRARY: readonly LibraryItem[] = [
  { id: 'today', label: 'Today', icon: CalendarCheckIcon, href: '#/today' },
  { id: 'cases', label: 'Cases', icon: FoldersIcon, href: '#/cases' },
  { id: 'watchlist', label: 'Watchlist', icon: BinocularsIcon, href: '#/watchlist' },
  { id: 'decisions', label: 'Decisions', icon: ScalesIcon, href: '#/decisions' },
  { id: 'plans', label: 'Plans', icon: MapTrifoldIcon, href: '#/plans' },
  { id: 'vaults', label: 'Vaults', icon: VaultIcon, href: '#/vaults' },
  { id: 'workspaces', label: 'Workspaces', icon: SquaresFourIcon, href: '#/workspaces' },
  { id: 'receipt', label: 'Receipt', icon: ReceiptIcon, href: '#/receipt' },
  { id: 'voice', label: 'Ask about a document', icon: MicrophoneIcon, href: '#/voice' },
];

export interface SidebarProps {
  threads: readonly Thread[];
  workspaces: readonly Workspace[];
  unread: Readonly<Record<string, number>>;
  caseStates: ReadonlyMap<string, CaseStateName>;
  /** Thread id of the open conversation, or the Library id of the open page. */
  current: string | null;
  loadError: string | null;
  onNewConversation(): void;
  onNavigate?: (() => void) | undefined;
  onUpdate(thread: Thread, patch: ThreadPatch): Promise<string | null>;
  onCollapse?: (() => void) | undefined;
  /** Focus the search field when the sidebar opens from the rail's Search. */
  autoFocusSearch?: boolean | undefined;
}

function SectionLabel({ children, count }: { children: ReactNode; count?: number }) {
  return (
    <span className="flex items-center gap-1.5 px-2.5 text-caption font-medium text-ink-3">
      {children}
      {count !== undefined ? <span className="figures">{count}</span> : null}
    </span>
  );
}

function WorkspaceSection({ group, render, defaultOpen }: { group: WorkspaceGroup; render: (t: Thread) => ReactNode; defaultOpen: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  const [shown, setShown] = useState<Record<string, number>>({});
  return (
    <Collapsible.Root open={open} onOpenChange={setOpen} className="flex flex-col gap-1">
      <Collapsible.Trigger className="flex h-8 items-center gap-1.5 rounded-chip px-1 text-left text-caption font-medium text-ink-3 transition-colors duration-(--lo-dur-2) hover:text-ink">
        <CaretRightIcon aria-hidden="true" className={cn('size-3 shrink-0 transition-transform duration-(--lo-dur-2)', open && 'rotate-90')} />
        <span className="min-w-0 flex-1 truncate">{group.name}</span>
        <span className="figures">{group.count}</span>
      </Collapsible.Trigger>
      <Collapsible.Content className="flex flex-col gap-2">
        {group.buckets.map((bucket) => {
          const limit = shown[bucket.key] ?? BUCKET_PAGE;
          return (
            <div key={bucket.key} className="flex flex-col gap-0.5">
              <span className="px-2.5 pt-1 text-caption text-ink-3">{bucket.label}</span>
              <ul className="flex flex-col gap-0.5">{bucket.threads.slice(0, limit).map(render)}</ul>
              {bucket.threads.length > limit ? (
                <button type="button" onClick={() => setShown((s) => ({ ...s, [bucket.key]: limit + BUCKET_PAGE }))} className="self-start rounded-chip px-2.5 py-1 text-caption text-ink-2 hover:text-ink">
                  Show more
                </button>
              ) : null}
            </div>
          );
        })}
      </Collapsible.Content>
    </Collapsible.Root>
  );
}

export function Sidebar({ threads, workspaces, unread, caseStates, current, loadError, onNewConversation, onNavigate, onUpdate, onCollapse, autoFocusSearch }: SidebarProps) {
  const [search, setSearch] = useState('');
  const [archivedOpen, setArchivedOpen] = useState(false);
  const [libraryOpen, setLibraryOpen] = useState(LIBRARY.some((l) => l.id === current));
  const names = useMemo(() => new Map(workspaces.map((w) => [w.id, w.name])), [workspaces]);
  const currentWorkspace = threads.find((t) => t.id === current)?.workspaceId ?? null;
  const grouped = useMemo(
    () => groupThreads(threads, names, { nowIso: new Date().toISOString(), timeZone: deviceTimeZone(), search, currentWorkspaceId: currentWorkspace }),
    [threads, names, search, currentWorkspace],
  );

  // A conversation that moves (a new reply, a pin) slides to its new place.
  const listRef = useRef<HTMLElement | null>(null);
  useFlip(listRef, threads.map((t) => `${t.id}:${t.lastMessageAt}:${String(t.pinned)}`).join('|'));

  const row = (t: Thread) => (
    <ThreadRow
      key={t.id}
      thread={t}
      current={t.id === current}
      unread={unread[t.id] ?? t.unreadAppMessages}
      caseState={t.caseId !== null ? caseStates.get(t.caseId) : undefined}
      onOpen={() => onNavigate?.()}
      onRename={(title) => onUpdate(t, { title })}
      onTogglePin={() => void onUpdate(t, { pinned: !t.pinned })}
      onToggleArchive={() => void onUpdate(t, { archived: t.archivedAt === null })}
    />
  );

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex h-14 shrink-0 items-center gap-2.5 px-4">
        <BrandTile className="size-6" />
        <span className="flex-1 text-card-title font-semibold text-ink">Life OS</span>
        {onCollapse !== undefined ? (
          <button type="button" onClick={onCollapse} aria-label="Collapse the sidebar" className="flex size-9 items-center justify-center rounded-chip text-ink-2 transition-colors duration-(--lo-dur-2) hover:bg-raised hover:text-ink">
            <SidebarSimpleIcon aria-hidden="true" className="size-4.5" />
          </button>
        ) : null}
      </div>
      <div className="flex flex-col gap-3 px-3 pb-3">
        <button
          type="button"
          onClick={() => {
            onNewConversation();
            onNavigate?.();
          }}
          className="flex h-11 items-center justify-center gap-2 rounded-pill border border-secondary-border bg-secondary text-small font-medium text-secondary-ink transition-colors duration-(--lo-dur-2) hover:border-secondary-border-hover hover:bg-secondary-hover"
        >
          <PlusCircleIcon aria-hidden="true" className="size-4.5" />
          New conversation
        </button>
        <label className="relative block">
          <span className="sr-only">Search conversations</span>
          <MagnifyingGlassIcon aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-3" />
          <input
            type="search"
            value={search}
            autoFocus={autoFocusSearch}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search titles"
            className="h-9 w-full rounded-input border border-line bg-card pr-3 pl-9 text-small text-ink"
          />
        </label>
      </div>
      <nav ref={listRef} aria-label="Conversations" className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-3 pb-3">
        {loadError !== null ? (
          <p role="alert" className="px-2.5 text-small text-ink-2">
            {loadError}
          </p>
        ) : null}
        {grouped.results !== null ? (
          <div className="flex flex-col gap-1">
            <SectionLabel count={grouped.results.length}>Results</SectionLabel>
            {grouped.results.length === 0 ? <p className="px-2.5 text-small text-ink-2">No conversation has that in its title.</p> : <ul className="flex flex-col gap-0.5">{grouped.results.map(row)}</ul>}
          </div>
        ) : (
          <>
            {grouped.pinned.length > 0 ? (
              <div className="flex flex-col gap-1">
                <SectionLabel>Pinned</SectionLabel>
                <ul className="flex flex-col gap-0.5">{grouped.pinned.map(row)}</ul>
              </div>
            ) : null}
            {grouped.groups.map((g) => (
              <WorkspaceSection key={g.workspaceId} group={g} render={row} defaultOpen={currentWorkspace === null || g.workspaceId === currentWorkspace} />
            ))}
            {loadError === null && threads.length === 0 ? <p className="px-2.5 text-small text-ink-2">No conversations yet.</p> : null}
            {grouped.archived.length > 0 ? (
              <Collapsible.Root open={archivedOpen} onOpenChange={setArchivedOpen} className="flex flex-col gap-1">
                <Collapsible.Trigger className="flex h-8 items-center gap-1.5 rounded-chip px-1 text-left text-caption font-medium text-ink-3 hover:text-ink">
                  <CaretRightIcon aria-hidden="true" className={cn('size-3 transition-transform duration-(--lo-dur-2)', archivedOpen && 'rotate-90')} />
                  <span className="flex-1">Archived</span>
                  <span className="figures">{grouped.archived.length}</span>
                </Collapsible.Trigger>
                <Collapsible.Content>
                  <ul className="flex flex-col gap-0.5">{grouped.archived.map(row)}</ul>
                </Collapsible.Content>
              </Collapsible.Root>
            ) : null}
          </>
        )}
      </nav>
      <div className="flex shrink-0 flex-col gap-0.5 border-t border-line px-3 py-3">
        <Collapsible.Root open={libraryOpen} onOpenChange={setLibraryOpen}>
          <Collapsible.Trigger className={cn(rowClass, 'font-medium')}>
            <BooksIcon aria-hidden="true" className="size-4.5 shrink-0" />
            <span className="flex-1 text-left">Library</span>
            <CaretRightIcon aria-hidden="true" className={cn('size-3 transition-transform duration-(--lo-dur-2)', libraryOpen && 'rotate-90')} />
          </Collapsible.Trigger>
          <Collapsible.Content>
            <nav aria-label="Library">
              <ul className="flex flex-col gap-0.5 py-1 pl-3">
                {LIBRARY.map((item) => {
                  const ItemIcon = item.icon;
                  const active = item.id === current;
                  return (
                    <li key={item.id}>
                      <a href={item.href} onClick={() => onNavigate?.()} aria-current={active ? 'page' : undefined} className={cn(rowClass, active && activeRowClass)}>
                        <ItemIcon aria-hidden="true" weight={active ? 'fill' : 'regular'} className="size-4.5 shrink-0" />
                        {item.label}
                      </a>
                    </li>
                  );
                })}
              </ul>
            </nav>
          </Collapsible.Content>
        </Collapsible.Root>
        <a href="#/settings" onClick={() => onNavigate?.()} aria-current={current === 'settings' ? 'page' : undefined} className={cn(rowClass, current === 'settings' && activeRowClass)}>
          <GearSixIcon aria-hidden="true" className="size-4.5 shrink-0" />
          Settings
        </a>
        <ThemeMenu rowClassName={rowClass} />
      </div>
    </div>
  );
}
