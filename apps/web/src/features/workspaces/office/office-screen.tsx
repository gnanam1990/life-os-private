import type { Money } from '@lifeos/contracts';
import { useState } from 'react';
import { CardGrid, DataCard, EmptyLine, MoneyText, MonitorChip, WorkspaceScreenFrame, type ScreenStateProps, type WorkspaceMonitor } from '../../workspace-setup/screen-state.js';

export interface BusyBlock {
  start: string;
  end: string;
}

export interface OfficeMeeting extends BusyBlock {
  id: string;
  title: string;
}

export interface OfficeReimbursement {
  id: string;
  claimDate: string;
  amount: Money;
  matchedPaymentRowId: string | null;
}

export interface OfficeWorkspaceScreenProps extends ScreenStateProps {
  monitor: WorkspaceMonitor;
  busyBlocks: readonly BusyBlock[];
  meetings: readonly OfficeMeeting[];
  reimbursements: readonly OfficeReimbursement[];
  nowIso: string;
  waitDays?: number;
  onImportFiles?: (kind: 'mail' | 'calendar' | 'claim') => void;
  onResolveConflict?: (meetingId: string) => void;
  onHandoffDraft?: (text: string) => void;
}

function meetingsClash(a: BusyBlock, b: BusyBlock): boolean {
  return a.start < b.end && b.start < a.end;
}

function reimbursementDue(item: OfficeReimbursement, nowIso: string, waitDays: number): boolean {
  return item.matchedPaymentRowId === null && Date.parse(nowIso) - Date.parse(item.claimDate) > waitDays * 86_400_000;
}

function MeetingConflicts({ meetings, onResolveConflict }: { meetings: readonly OfficeMeeting[]; onResolveConflict?: (meetingId: string) => void }) {
  const conflicts = meetings.flatMap((meeting, index) =>
    meetings.slice(index + 1).filter((other) => meetingsClash(meeting, other)).map((other) => ({ meeting, other })),
  );
  if (conflicts.length === 0) return <EmptyLine>No meeting conflicts found in the imported calendar.</EmptyLine>;
  return (
    <ul>
      {conflicts.map(({ meeting, other }) => (
        <li key={`${meeting.id}-${other.id}`}>
          Conflict: {meeting.title} overlaps {other.title}.{' '}
          <button type="button" onClick={() => onResolveConflict?.(meeting.id)}>Resolve the conflict</button>
        </li>
      ))}
    </ul>
  );
}

function ReimbursementTracker({ reimbursements, nowIso, waitDays }: { reimbursements: readonly OfficeReimbursement[]; nowIso: string; waitDays: number }) {
  if (reimbursements.length === 0) return <EmptyLine>No reimbursement claims imported.</EmptyLine>;
  return (
    <ul>
      {reimbursements.map((item) => (
        <li key={item.id}>
          Claim {item.id}: <MoneyText value={item.amount} /> —{' '}
          {item.matchedPaymentRowId !== null ? 'payment matched' : reimbursementDue(item, nowIso, waitDays) ? 'overdue' : 'waiting'}
        </li>
      ))}
    </ul>
  );
}

function ReplyEditor({ onHandoffDraft }: { onHandoffDraft?: (text: string) => void }) {
  const [text, setText] = useState('');
  return (
    <div>
      <label>
        Editable reply{' '}
        <textarea aria-label="Editable reply" value={text} onChange={(event) => setText(event.currentTarget.value)} rows={5} />
      </label>
      <p>A draft is handed off. It is never sent by the app.</p>
      <button type="button" disabled={text.trim().length === 0} onClick={() => onHandoffDraft?.(text)}>
        Hand off the draft
      </button>
    </div>
  );
}

export function OfficeWorkspaceScreen({
  monitor,
  busyBlocks,
  meetings,
  reimbursements,
  nowIso,
  waitDays = 30,
  onImportFiles,
  onResolveConflict,
  onHandoffDraft,
  status = 'success',
  emptyText = 'Nothing is stored in Office.',
  errorText,
  onRetry,
}: OfficeWorkspaceScreenProps) {
  return (
    <WorkspaceScreenFrame title="Office" status={status} emptyText={emptyText} {...(errorText !== undefined ? { errorText } : {})} {...(onRetry !== undefined ? { onRetry } : {})}>
      <p>Busy times only. Titles and attendees are not shared.</p>
      <MonitorChip monitor={monitor} />
      <button type="button" onClick={() => onImportFiles?.('mail')}>Import chosen .eml files</button>{' '}
      <button type="button" onClick={() => onImportFiles?.('calendar')}>Import .ics calendars</button>{' '}
      <button type="button" onClick={() => onImportFiles?.('claim')}>Import claim files</button>
      <CardGrid>
        <DataCard title="Today board">
          {busyBlocks.length === 0 ? <EmptyLine>No calendar imported.</EmptyLine> : <ul>{busyBlocks.map((block) => <li key={`${block.start}-${block.end}`}>{block.start} to {block.end} — busy</li>)}</ul>}
        </DataCard>
        <DataCard title="Editable reply"><ReplyEditor {...(onHandoffDraft !== undefined ? { onHandoffDraft } : {})} /></DataCard>
        <DataCard title="Meeting conflict"><MeetingConflicts meetings={meetings} {...(onResolveConflict !== undefined ? { onResolveConflict } : {})} /></DataCard>
        <DataCard title="Reimbursement tracker"><ReimbursementTracker reimbursements={reimbursements} nowIso={nowIso} waitDays={waitDays} /></DataCard>
      </CardGrid>
    </WorkspaceScreenFrame>
  );
}
