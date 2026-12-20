import type { Money } from '@lifeos/contracts';
import { Masked } from '../../../components/ui/masked.js';
import { subtract } from '@lifeos/core';
import { useState } from 'react';
import { CardGrid, DataCard, EmptyLine, MinorUnits, MonitorChip, WorkspaceScreenFrame, type ScreenStateProps, type WorkspaceMonitor } from '../../workspace-setup/screen-state.js';

export interface PropertyCalendarItem {
  id: string;
  label: string;
  date: string;
}

export interface RentRow {
  id: string;
  month: string;
  due: Money;
  received: Money | null;
  matchedStatementRowId: string | null;
}

export interface PropertyRepair {
  id: string;
  title: string;
  state: string;
}

export interface PropertyWorkspaceScreenProps extends ScreenStateProps {
  monitor: WorkspaceMonitor;
  calendar: readonly PropertyCalendarItem[];
  rentRows: readonly RentRow[];
  repairs: readonly PropertyRepair[];
  onAddLease?: () => void;
  onAddReceipts?: () => void;
  onMatchRent?: (rowId: string) => void;
  onOpenRepairCase?: () => void;
  onHandoffNotice?: (text: string) => void;
}

function rentOpenMinor(row: RentRow): number | null {
  const received = row.received ?? { amountMinor: 0, currency: row.due.currency };
  const open = subtract(row.due, received);
  return open.ok ? open.value.amountMinor : null;
}

function RentLedger({ rentRows, onMatchRent }: { rentRows: readonly RentRow[]; onMatchRent?: (rowId: string) => void }) {
  if (rentRows.length === 0) return <EmptyLine>No rent rows imported.</EmptyLine>;
  return (
    <ul>
      {rentRows.map((row) => {
        const openMinor = rentOpenMinor(row);
        return (
          <li key={row.id}>
            {row.month}: due <Masked>{row.due.amountMinor.toLocaleString('en-US')}</Masked> minor units; received {row.received === null ? 'none recorded' : <><Masked>{row.received.amountMinor.toLocaleString('en-US')}</Masked> minor units</>};{' '}
            {openMinor === null ? <span>currency mismatch</span> : <MinorUnits value={openMinor} suffix="open" />}{' '}
            {row.matchedStatementRowId === null ? <button type="button" onClick={() => onMatchRent?.(row.id)}>Match rent</button> : <span>Matched</span>}
          </li>
        );
      })}
    </ul>
  );
}

function NoticeDraft({ onHandoffNotice }: { onHandoffNotice?: (text: string) => void }) {
  const [text, setText] = useState('');
  return (
    <div>
      <p>No legal notice is automated. A draft is handed off to the owner.</p>
      <label>
        Draft notice <textarea aria-label="Draft notice" rows={5} value={text} onChange={(event) => setText(event.currentTarget.value)} />
      </label>
      <button type="button" disabled={text.trim().length === 0} onClick={() => onHandoffNotice?.(text)}>Hand off the notice draft</button>
    </div>
  );
}

export function PropertyWorkspaceScreen({
  monitor,
  calendar,
  rentRows,
  repairs,
  onAddLease,
  onAddReceipts,
  onMatchRent,
  onOpenRepairCase,
  onHandoffNotice,
  status = 'success',
  emptyText = 'Nothing is stored in Property.',
  errorText,
  onRetry,
}: PropertyWorkspaceScreenProps) {
  return (
    <WorkspaceScreenFrame title="Property" status={status} emptyText={emptyText} {...(errorText !== undefined ? { errorText } : {})} {...(onRetry !== undefined ? { onRetry } : {})}>
      <p>No judgement is made about a tenant.</p>
      <MonitorChip monitor={monitor} />
      <button type="button" onClick={onAddLease}>Add the lease</button>{' '}
      <button type="button" onClick={onAddReceipts}>Add rent receipts and statement rows</button>{' '}
      <button type="button" onClick={onOpenRepairCase}>Open a repair case</button>
      <CardGrid>
        <DataCard title="Property calendar">
          {calendar.length === 0 ? <EmptyLine>No property dates entered.</EmptyLine> : <ul>{calendar.map((item) => <li key={item.id}>{item.date} — {item.label}</li>)}</ul>}
        </DataCard>
        <DataCard title="Rent ledger"><RentLedger rentRows={rentRows} {...(onMatchRent !== undefined ? { onMatchRent } : {})} /></DataCard>
        <DataCard title="Repair case">
          {repairs.length === 0 ? <EmptyLine>No repair cases open.</EmptyLine> : <ul>{repairs.map((repair) => <li key={repair.id}>{repair.title}: {repair.state}</li>)}</ul>}
        </DataCard>
        <DataCard title="Draft notice"><NoticeDraft {...(onHandoffNotice !== undefined ? { onHandoffNotice } : {})} /></DataCard>
      </CardGrid>
    </WorkspaceScreenFrame>
  );
}
