import { useState } from 'react';
import { ArchiveIcon, ArrowCounterClockwiseIcon, BinocularsIcon, ChatCircleIcon, CheckCircleIcon, DotsThreeIcon, FoldersIcon, HourglassMediumIcon, PencilSimpleIcon, PushPinIcon, PushPinSlashIcon, type Icon } from '@phosphor-icons/react';
import type { Thread } from '@lifeos/contracts';
import { cn } from '../../components/ui/cn.js';
import type { MenuEntry } from '../../components/ui/dropdown-menu.js';
import { DropdownMenu } from '../../components/ui/dropdown-menu-lazy.js';
import { Masked } from '../../components/ui/masked.js';

// One conversation row (CHAT-UI 1.2.6): state icon, masked title, unread dot, and an overflow
// menu on hover or focus. Rename edits in place; archive is the only removal here.

export type CaseStateName = 'open' | 'waiting' | 'watching' | 'done';

const STATE_ICON: Record<CaseStateName, Icon> = { open: FoldersIcon, waiting: HourglassMediumIcon, watching: BinocularsIcon, done: CheckCircleIcon };

export const rowClass = cn(
  'group relative flex h-9 w-full items-center gap-2.5 rounded-chip px-2.5 text-small text-ink-2',
  'transition-colors duration-(--lo-dur-2) ease-out hover:bg-raised hover:text-ink',
);
export const activeRowClass = cn(
  'bg-card text-ink shadow-card hover:bg-card',
  "before:absolute before:inset-y-2 before:left-0 before:w-0.5 before:rounded-pill before:bg-ink before:content-['']",
);

export interface ThreadRowProps {
  thread: Thread;
  current: boolean;
  unread: number;
  caseState?: CaseStateName | undefined;
  onOpen(): void;
  onRename(title: string): Promise<string | null>;
  onTogglePin(): void;
  onToggleArchive(): void;
}

export function ThreadRow({ thread, current, unread, caseState, onOpen, onRename, onTogglePin, onToggleArchive }: ThreadRowProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(thread.title);
  const [error, setError] = useState<string | null>(null);
  const StateIcon = caseState !== undefined ? STATE_ICON[caseState] : ChatCircleIcon;
  const archived = thread.archivedAt !== null;

  const save = async (): Promise<void> => {
    const title = draft.trim();
    if (title.length === 0 || title === thread.title) {
      setEditing(false);
      return;
    }
    const failed = await onRename(title);
    if (failed !== null) setError(failed);
    else setEditing(false);
  };

  if (editing) {
    return (
      <li className="flex flex-col gap-1">
        <input
          aria-label="Conversation title"
          autoFocus
          value={draft}
          maxLength={120}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={() => void save()}
          onKeyDown={(e) => {
            if (e.key === 'Enter') void save();
            if (e.key === 'Escape') {
              setDraft(thread.title);
              setEditing(false);
            }
          }}
          className="h-9 w-full rounded-input border border-line-strong bg-card px-2.5 text-small text-ink"
        />
        {error !== null ? (
          <p role="alert" className="px-1 text-caption text-ink">
            {error}
          </p>
        ) : null}
      </li>
    );
  }

  const items: MenuEntry[] = [
    { label: 'Rename', icon: <PencilSimpleIcon aria-hidden="true" />, onSelect: () => setEditing(true) },
    { label: thread.pinned ? 'Unpin' : 'Pin', icon: thread.pinned ? <PushPinSlashIcon aria-hidden="true" /> : <PushPinIcon aria-hidden="true" />, onSelect: onTogglePin },
    { label: archived ? 'Restore' : 'Archive', icon: archived ? <ArrowCounterClockwiseIcon aria-hidden="true" /> : <ArchiveIcon aria-hidden="true" />, onSelect: onToggleArchive },
  ];

  return (
    <li className="relative">
      <a
        href={`#/t/${thread.id}`}
        aria-current={current ? 'page' : undefined}
        onClick={onOpen}
        className={cn(rowClass, 'pr-9', current && activeRowClass)}
      >
        <StateIcon aria-hidden="true" weight={current ? 'fill' : 'regular'} className="size-4.5 shrink-0" />
        <span className="min-w-0 flex-1 truncate">
          <Masked>{thread.title}</Masked>
        </span>
        {unread > 0 ? (
          <>
            <span aria-hidden="true" className="size-1.5 shrink-0 rounded-pill bg-ink" />
            <span className="sr-only">, unread</span>
          </>
        ) : null}
      </a>
      <span className="absolute top-1 right-1 opacity-100 transition-opacity duration-(--lo-dur-2) focus-within:opacity-100 pointer-fine:opacity-0 pointer-fine:group-hover:opacity-100 [li:hover>&]:opacity-100">
        <DropdownMenu
          items={items}
          trigger={
            <button type="button" aria-label="Conversation options" className="flex size-7 items-center justify-center rounded-chip text-ink-2 transition-colors duration-(--lo-dur-2) hover:bg-muted hover:text-ink">
              <DotsThreeIcon aria-hidden="true" weight="bold" className="size-4" />
            </button>
          }
        />
      </span>
    </li>
  );
}
