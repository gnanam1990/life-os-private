import { BinocularsIcon, CheckCircleIcon, FoldersIcon, HourglassMediumIcon } from '@phosphor-icons/react';
import { Chip } from '../../components/ui/chip.js';
import type { CasePayload } from '../../views/case/case-data.js';

// A case's state as a word and an icon. Its own module so the sidebar, Today and the board header
// can show it without loading the card registry (which loads with the first card).

export const CASE_STATE: Record<CasePayload['case']['state'], { word: string; icon: typeof FoldersIcon }> = {
  open: { word: 'Open', icon: FoldersIcon },
  waiting: { word: 'Waiting', icon: HourglassMediumIcon },
  watching: { word: 'Watching', icon: BinocularsIcon },
  done: { word: 'Done', icon: CheckCircleIcon },
};

export function CaseStateChip({ state }: { state: CasePayload['case']['state'] }) {
  const meta = CASE_STATE[state];
  const Icon = meta.icon;
  return <Chip icon={<Icon aria-hidden="true" />}>{meta.word}</Chip>;
}
