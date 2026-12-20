import { BinocularsIcon, CheckCircleIcon, FoldersIcon, HourglassMediumIcon } from '@phosphor-icons/react';
import { Chip } from '../../components/ui/chip.js';
import type { CasePayload } from '../../views/case/case-data.js';

// A case's state as a word and an icon. Its own module so the sidebar, Today and the board header
// can show it without loading the card registry (which loads with the first card).

// `phrase` is the board header's plain words (UIUX 410 names the state; the phrase starts with that
// word); `meaning` is the full sentence on hover.
export const CASE_STATE: Record<CasePayload['case']['state'], { word: string; phrase: string; meaning: string; icon: typeof FoldersIcon }> = {
  open: { word: 'Open', phrase: 'Open', meaning: 'No decision saved yet.', icon: FoldersIcon },
  waiting: { word: 'Waiting', phrase: 'Waiting for the outcome', meaning: 'Decision saved. Nothing was sent or bought. Record the outcome on the check-in date.', icon: HourglassMediumIcon },
  watching: { word: 'Watching', phrase: 'Watching for a change', meaning: 'A watch checks this case and tells you when something changes.', icon: BinocularsIcon },
  done: { word: 'Done', phrase: 'Done', meaning: 'The outcome is recorded.', icon: CheckCircleIcon },
};

/** `detailed` (the board header) shows the plain phrase; elsewhere the single word. */
export function CaseStateChip({ state, detailed = false }: { state: CasePayload['case']['state']; detailed?: boolean }) {
  const meta = CASE_STATE[state];
  const Icon = meta.icon;
  return (
    <Chip icon={<Icon aria-hidden="true" />} title={meta.meaning} className={detailed ? 'shrink-0 whitespace-nowrap' : undefined}>
      {detailed ? meta.phrase : meta.word}
    </Chip>
  );
}
