import { DotsThreeIcon, PushPinIcon, PushPinSlashIcon } from '@phosphor-icons/react';
import { DropdownMenu, type MenuEntry } from '../../components/ui/dropdown-menu.js';
import { IconButton } from '../../components/ui/icon-button.js';
import { useOptionalThreadContext } from '../thread-context.js';
import type { CardPart } from '../types.js';

/** The card's overflow: its own actions, then Pin (pinned cards sit above the canvas tabs). */
export function CardMenu({ part, items = [], label }: { part: CardPart; items?: readonly MenuEntry[]; label: string }) {
  const ctx = useOptionalThreadContext();
  const pinnable = ctx !== null && ctx.threadId !== null && (part.template === 'summary' || part.template === 'item');
  const pinned = ctx?.isPinned(part.id) ?? false;
  const entries: MenuEntry[] = [...items];
  if (pinnable && ctx !== null) {
    if (entries.length > 0) entries.push({ kind: 'separator' });
    entries.push({
      label: pinned ? 'Unpin from the board' : 'Pin to the board',
      icon: pinned ? <PushPinSlashIcon aria-hidden="true" /> : <PushPinIcon aria-hidden="true" />,
      onSelect: () => ctx.togglePin(part),
    });
  }
  if (entries.length === 0) return null;
  return <DropdownMenu items={entries} trigger={<IconButton size="sm" label={`More for ${label}`} icon={<DotsThreeIcon aria-hidden="true" weight="bold" />} />} />;
}
