import { useEffect, useRef, useState } from 'react';
import type { Money } from '@lifeos/core';
import type { TripMapReceipt } from '../../first-case/trip-map.js';
import { MonitorChip, isHttpsUrl, moneyText, sumMoney, WorkspaceCard, WorkspaceScreen, type FileMonitor, type WorkspaceScreenState } from '../shopping/workspace-ui.js';

export type TravelBudgetKind = 'refundable' | 'locked' | 'optional';

export interface TravelCommitment {
  id: string;
  label: string;
  dayId: string;
  date: string;
  amount: Money;
  kind: TravelBudgetKind;
  valid: boolean;
  locked: boolean;
}

export interface TravelItineraryDay {
  id: string;
  date: string;
  title: string;
}

export interface TravelData {
  tripName: string;
  startDate: string;
  endDate: string;
  householdApproved: boolean;
  monitor: FileMonitor;
  tileStyleUrl: string | null;
  itinerary: readonly TravelItineraryDay[];
  approvedCommitments: readonly TravelCommitment[];
  commitments: readonly TravelCommitment[];
  leaveRequestDraft: string;
  cancellationChecklist: readonly { id: string; label: string; done: boolean; refundableUntil: string | null }[];
  entryRequirements: readonly { label: string; sourceUrl: string; status: 'known' | 'unknown' }[];
}

export interface TravelWorkspaceProps {
  state?: WorkspaceScreenState;
  data?: TravelData | undefined;
  errorMessage?: string | undefined;
  emptyMessage?: string | undefined;
  onMoveDay?: ((dayId: string, direction: 'earlier' | 'later') => void) | undefined;
  onRefreshAvailability?: ((commitmentId: string) => void) | undefined;
  onHandoffLeaveRequest?: ((text: string) => void) | undefined;
  onToggleCancellationItem?: ((itemId: string, done: boolean) => void) | undefined;
  onTileRequest?: ((receipt: TripMapReceipt) => void) | undefined;
  onAddBookingFile?: ((file: File) => void) | undefined;
  onImportBusyTimes?: ((file: File) => void) | undefined;
  onLockBooking?: ((commitmentId: string) => void) | undefined;
  onAttachConfirmation?: ((file: File) => void) | undefined;
}

export function invalidatedCommitments(
  approved: readonly Pick<TravelCommitment, 'id' | 'date' | 'dayId'>[],
  current: readonly Pick<TravelCommitment, 'id' | 'date' | 'dayId'>[],
): string[] {
  const approvedById = new Map(approved.map((commitment) => [commitment.id, commitment]));
  return current
    .filter((commitment) => {
      const before = approvedById.get(commitment.id);
      return before !== undefined && (before.date !== commitment.date || before.dayId !== commitment.dayId);
    })
    .map((commitment) => commitment.id);
}

function moveItem<T>(items: readonly T[], index: number, direction: 'earlier' | 'later'): T[] {
  const target = direction === 'earlier' ? index - 1 : index + 1;
  if (index < 0 || target < 0 || target >= items.length) return [...items];
  const copy = [...items];
  const [item] = copy.splice(index, 1);
  if (item === undefined) return [...items];
  copy.splice(target, 0, item);
  return copy;
}

function budgetTotals(commitments: readonly TravelCommitment[], currency: string): Record<TravelBudgetKind, Money | null> {
  return {
    refundable: sumMoney(commitments.filter((c) => c.kind === 'refundable').map((c) => c.amount), currency),
    locked: sumMoney(commitments.filter((c) => c.kind === 'locked').map((c) => c.amount), currency),
    optional: sumMoney(commitments.filter((c) => c.kind === 'optional').map((c) => c.amount), currency),
  };
}

function FileInput({ label, accept, onFile }: { label: string; accept: string; onFile?: ((file: File) => void) | undefined }) {
  return (
    <label className="lo-ws-field">
      {label}
      <input type="file" accept={accept} onChange={(event) => {
        const file = event.target.files?.[0];
        if (file !== undefined) onFile?.(file);
      }} />
    </label>
  );
}

function TravelMap({ tileStyleUrl, onTileRequest }: { tileStyleUrl: string; onTileRequest: (receipt: TripMapReceipt) => void }) {
  const container = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (container.current === null || !tileStyleUrl.startsWith('https://')) return;
    let cancelled = false;
    let map: import('maplibre-gl').Map | null = null;
    void import('maplibre-gl').then((module) => {
      if (cancelled || container.current === null) return;
      map = new module.default.Map({
        container: container.current,
        style: tileStyleUrl,
        transformRequest: (url) => {
          if (!url.startsWith('https://')) return undefined;
          onTileRequest({ endpoint: url, fieldsSent: ['tile coordinates'], at: new Date().toISOString() });
          return { url };
        },
      });
    });
    return () => {
      cancelled = true;
      map?.remove();
    };
  }, [tileStyleUrl, onTileRequest]);

  return <div ref={container} data-testid="travel-map" style={{ minHeight: '16rem' }} />;
}

function ItineraryDayItem({ day, index, count, onMove, onDragStart, onDrop }: {
  day: TravelItineraryDay;
  index: number;
  count: number;
  onMove: (dayId: string, direction: 'earlier' | 'later') => void;
  onDragStart: (dayId: string) => void;
  onDrop: (dayId: string) => void;
}) {
  return (
    <li
      data-testid={`itinerary-day-${day.id}`}
      draggable
      onDragStart={() => onDragStart(day.id)}
      onDragOver={(event) => event.preventDefault()}
      onDrop={() => onDrop(day.id)}
    >
      <strong>{day.title}</strong> — {day.date}
      <div className="lo-ws-actions">
        <button type="button" disabled={index === 0} onClick={() => onMove(day.id, 'earlier')}>Move earlier</button>
        <button type="button" disabled={index === count - 1} onClick={() => onMove(day.id, 'later')}>Move later</button>
      </div>
    </li>
  );
}

function ItineraryCard({ days, setDays, onMoveDay, onAddBookingFile, onImportBusyTimes }: {
  days: readonly TravelItineraryDay[];
  setDays: (updater: (current: readonly TravelItineraryDay[]) => TravelItineraryDay[]) => void;
  onMoveDay?: ((dayId: string, direction: 'earlier' | 'later') => void) | undefined;
  onAddBookingFile?: ((file: File) => void) | undefined;
  onImportBusyTimes?: ((file: File) => void) | undefined;
}) {
  const [draggedDayId, setDraggedDayId] = useState<string | null>(null);

  function moveDay(dayId: string, direction: 'earlier' | 'later') {
    setDays((current) => moveItem(current, current.findIndex((day) => day.id === dayId), direction));
    onMoveDay?.(dayId, direction);
  }

  function dropOnDay(targetDayId: string) {
    if (draggedDayId === null || draggedDayId === targetDayId) return;
    setDays((current) => {
      const from = current.findIndex((day) => day.id === draggedDayId);
      const to = current.findIndex((day) => day.id === targetDayId);
      if (from < 0 || to < 0) return [...current];
      const copy = [...current];
      const [day] = copy.splice(from, 1);
      if (day === undefined) return [...current];
      copy.splice(to, 0, day);
      return copy;
    });
    setDraggedDayId(null);
  }

  return (
    <WorkspaceCard title="Draggable itinerary">
      <p className="lo-ws-muted">Refresh availability before you act.</p>
      <p className="lo-ws-muted">A locked booking is never repriced.</p>
      <ul className="lo-ws-itinerary">
        {days.map((day, index) => (
          <ItineraryDayItem key={day.id} day={day} index={index} count={days.length} onMove={moveDay} onDragStart={setDraggedDayId} onDrop={dropOnDay} />
        ))}
      </ul>
      <p className="lo-ws-muted">A locked day cannot be moved by a suggestion.</p>
      <FileInput label="Booking PDF" accept=".pdf" onFile={onAddBookingFile} />
      <FileInput label="Busy times (.ics)" accept=".ics,text/calendar" onFile={onImportBusyTimes} />
    </WorkspaceCard>
  );
}

function CommitmentNames({ commitments, ids }: { commitments: readonly TravelCommitment[]; ids: readonly string[] }) {
  const selected = commitments.filter((commitment) => ids.includes(commitment.id));
  if (selected.length === 0) return <p>No commitments invalidated.</p>;
  return <ul>{selected.map((commitment) => <li key={commitment.id}>{commitment.label}</li>)}</ul>;
}

function CommitmentEditor({ commitment, onDateChange, onLockBooking }: {
  commitment: TravelCommitment;
  onDateChange: (id: string, date: string) => void;
  onLockBooking?: ((commitmentId: string) => void) | undefined;
}) {
  return (
    <div>
      <label className="lo-ws-field">
        {commitment.label} date
        <input type="date" value={commitment.date} disabled={commitment.locked} onChange={(event) => onDateChange(commitment.id, event.target.value)} />
      </label>
      {!commitment.locked ? <button type="button" onClick={() => onLockBooking?.(commitment.id)}>Lock {commitment.label}</button> : null}
    </div>
  );
}

function ApprovalImpactCard({ data, commitments, invalidIds, onDateChange, onRefreshAvailability, onLockBooking }: {
  data: TravelData;
  commitments: readonly TravelCommitment[];
  invalidIds: readonly string[];
  onDateChange: (id: string, date: string) => void;
  onRefreshAvailability?: ((commitmentId: string) => void) | undefined;
  onLockBooking?: ((commitmentId: string) => void) | undefined;
}) {
  const invalidSet = new Set(invalidIds);
  const stillValid = commitments.filter((commitment) => commitment.valid && !invalidSet.has(commitment.id));
  return (
    <WorkspaceCard title="Approval impact">
      {data.householdApproved ? <p>Household approval is recorded.</p> : <p>No household approval is recorded.</p>}
      <div data-testid="invalidated-commitments">
        <h3>Invalidated by the date change</h3>
        <CommitmentNames commitments={commitments} ids={invalidIds} />
      </div>
      <div data-testid="still-valid-commitments">
        <h3>Still valid</h3>
        <ul>{stillValid.map((commitment) => <li key={commitment.id}>{commitment.label}</li>)}</ul>
      </div>
      {commitments.map((commitment) => <CommitmentEditor key={commitment.id} commitment={commitment} onDateChange={onDateChange} onLockBooking={onLockBooking} />)}
      {invalidIds.map((id) => <button key={id} type="button" onClick={() => onRefreshAvailability?.(id)}>Refresh availability for {id}</button>)}
    </WorkspaceCard>
  );
}

function BudgetCard({ commitments }: { commitments: readonly TravelCommitment[] }) {
  const currency = commitments[0]?.amount.currency ?? 'INR';
  const totals = budgetTotals(commitments, currency);
  return (
    <WorkspaceCard title="Budget split">
      <p data-testid="budget-refundable">Refundable: {moneyText(totals.refundable)}</p>
      <p data-testid="budget-locked">Locked: {moneyText(totals.locked)}</p>
      <p data-testid="budget-optional">Optional: {moneyText(totals.optional)}</p>
      <p className="lo-ws-muted">Refundable, locked and optional spending stay separate.</p>
    </WorkspaceCard>
  );
}

function LeaveRequestCard({ draft, onHandoffLeaveRequest }: {
  draft: string;
  onHandoffLeaveRequest?: ((text: string) => void) | undefined;
}) {
  return (
    <WorkspaceCard title="Leave request draft">
      <div className="lo-ws-draft">{draft}</div>
      <button type="button" onClick={() => onHandoffLeaveRequest?.(draft)}>Hand off leave request</button>
      <p>An approved plan books nothing.</p>
    </WorkspaceCard>
  );
}

function CancellationCard({ items, onToggleCancellationItem, onAttachConfirmation }: {
  items: TravelData['cancellationChecklist'];
  onToggleCancellationItem?: ((itemId: string, done: boolean) => void) | undefined;
  onAttachConfirmation?: ((file: File) => void) | undefined;
}) {
  return (
    <WorkspaceCard title="Cancellation checklist" testId="cancellation-checklist">
      <ul className="lo-ws-checklist">
        {items.map((item) => (
          <li key={item.id}>
            <label>
              <input type="checkbox" checked={item.done} onChange={(event) => onToggleCancellationItem?.(item.id, event.target.checked)} />
              {item.label}
            </label>
            <span className="lo-ws-muted">{item.refundableUntil === null ? ' Refund terms unknown.' : ` Refundable until ${item.refundableUntil}.`}</span>
          </li>
        ))}
      </ul>
      <FileInput label="Confirmation documents" accept=".pdf,image/*" onFile={onAttachConfirmation} />
    </WorkspaceCard>
  );
}

function EntryRequirementsCard({ requirements }: { requirements: TravelData['entryRequirements'] }) {
  return (
    <WorkspaceCard title="Entry requirements">
      <ul>
        {requirements.map((requirement) => (
          <li key={requirement.label}>
            <span>{requirement.label}</span>: <span>{requirement.status}</span> — {isHttpsUrl(requirement.sourceUrl) ? (
              <a href={requirement.sourceUrl} target="_blank" rel="noopener noreferrer">Official source</a>
            ) : (
              <span className="lo-ws-warning">Official source is not a secure HTTPS page.</span>
            )}
          </li>
        ))}
      </ul>
      <p className="lo-ws-muted">Unknowns are shown as unknown.</p>
    </WorkspaceCard>
  );
}

type TravelCallbacks = Pick<
  TravelWorkspaceProps,
  | 'onMoveDay'
  | 'onRefreshAvailability'
  | 'onHandoffLeaveRequest'
  | 'onToggleCancellationItem'
  | 'onTileRequest'
  | 'onAddBookingFile'
  | 'onImportBusyTimes'
  | 'onLockBooking'
  | 'onAttachConfirmation'
>;

function ReadyTravel({ data, days, setDays, commitments, invalidIds, onDateChange, callbacks }: {
  data: TravelData;
  days: readonly TravelItineraryDay[];
  setDays: (updater: (current: readonly TravelItineraryDay[]) => TravelItineraryDay[]) => void;
  commitments: readonly TravelCommitment[];
  invalidIds: readonly string[];
  onDateChange: (id: string, date: string) => void;
  callbacks: TravelCallbacks;
}) {
  return (
    <>
      <MonitorChip monitor={data.monitor} />
      <h2>{data.tripName}: {data.startDate} to {data.endDate}</h2>
      <div className="lo-ws-grid">
        <WorkspaceCard title="Map">
          {data.tileStyleUrl !== null && callbacks.onTileRequest !== undefined ? <TravelMap tileStyleUrl={data.tileStyleUrl} onTileRequest={callbacks.onTileRequest} /> : <p>Map unavailable until tile receipts are configured.</p>}
        </WorkspaceCard>
        <ItineraryCard days={days} setDays={setDays} onMoveDay={callbacks.onMoveDay} onAddBookingFile={callbacks.onAddBookingFile} onImportBusyTimes={callbacks.onImportBusyTimes} />
        <ApprovalImpactCard data={data} commitments={commitments} invalidIds={invalidIds} onDateChange={onDateChange} onRefreshAvailability={callbacks.onRefreshAvailability} onLockBooking={callbacks.onLockBooking} />
        <BudgetCard commitments={commitments} />
        <LeaveRequestCard draft={data.leaveRequestDraft} onHandoffLeaveRequest={callbacks.onHandoffLeaveRequest} />
        <CancellationCard items={data.cancellationChecklist} onToggleCancellationItem={callbacks.onToggleCancellationItem} onAttachConfirmation={callbacks.onAttachConfirmation} />
        <EntryRequirementsCard requirements={data.entryRequirements} />
      </div>
    </>
  );
}

export function TravelWorkspace({ state = 'ready', data, errorMessage, emptyMessage, ...callbacks }: TravelWorkspaceProps) {
  const [commitments, setCommitments] = useState<TravelCommitment[]>([...(data?.commitments ?? [])]);
  const [days, setDaysState] = useState<TravelItineraryDay[]>([...(data?.itinerary ?? [])]);

  useEffect(() => {
    setCommitments([...(data?.commitments ?? [])]);
    setDaysState([...(data?.itinerary ?? [])]);
  }, [data]);

  function setDays(updater: (current: readonly TravelItineraryDay[]) => TravelItineraryDay[]) {
    setDaysState((current) => updater(current));
  }

  function changeCommitmentDate(id: string, date: string) {
    setCommitments((current) => current.map((commitment) => commitment.id === id ? { ...commitment, date } : commitment));
  }

  const invalidIds = data?.householdApproved === true ? invalidatedCommitments(data.approvedCommitments, commitments) : [];

  return (
    <WorkspaceScreen title="Travel" state={state} errorMessage={errorMessage} emptyMessage={emptyMessage}>
      {data === undefined ? null : (
        <ReadyTravel
          data={data}
          days={days}
          setDays={setDays}
          commitments={commitments}
          invalidIds={invalidIds}
          onDateChange={changeCommitmentDate}
          callbacks={callbacks}
        />
      )}
    </WorkspaceScreen>
  );
}
