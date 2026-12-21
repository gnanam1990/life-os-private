import { useMemo, useState } from 'react';
import { Masked } from '../../components/ui/masked.js';

/** A check-in on a day: the one kind of plan item whose date the owner can move and save. */
export interface PlannerCheckIn {
  decisionId: string;
  revision: number;
  text: string;
}

export interface PlannerDay {
  id: string;
  date: string;
  label: string;
  locked: boolean;
  items: readonly string[];
  /** Check-ins on this day; every other item is a fixed deadline that stays where it is. */
  checkIns?: readonly PlannerCheckIn[];
  conflictMarkers: readonly string[];
}

export interface CheckInMove {
  decisionId: string;
  revision: number;
  fromDate: string;
  toDate: string;
}

export type SaveMovesResult = { ok: true } | { ok: false; message: string };

export interface GeneratedMove {
  dayId: string;
  toDate: string;
  reason: string;
}

export interface PlannerMoveResult {
  days: PlannerDay[];
  rejectedLockedIds: string[];
}

export type PlannerStatus = 'empty' | 'loading' | 'error' | 'success';

interface PlannerScreenProps {
  status: PlannerStatus;
  days?: readonly PlannerDay[];
  generatedMoves?: readonly GeneratedMove[];
  changeHistory?: readonly string[];
  /** Saves the check-in moves of one applied preview. Without it, moves cannot be applied. */
  onSaveMoves?: (moves: readonly CheckInMove[]) => Promise<SaveMovesResult>;
}

type Direction = 'earlier' | 'later';

interface MovePreview {
  day: PlannerDay;
  toDate: string;
}

/** Same words the server writes to the change history for a saved move. */
export function checkInMovedEntry(fromDate: string, toDate: string): string {
  return `Check-in moved from ${fromDate} to ${toDate}`;
}

function previewMoves(preview: MovePreview): CheckInMove[] {
  return (preview.day.checkIns ?? []).map((c) => ({ decisionId: c.decisionId, revision: c.revision, fromDate: preview.day.date, toDate: preview.toDate }));
}

function fixedItems(day: PlannerDay): string[] {
  const movable = new Set((day.checkIns ?? []).map((c) => c.text));
  return day.items.filter((item) => !movable.has(item));
}

export function applyGeneratedMoves(days: readonly PlannerDay[], moves: readonly GeneratedMove[]): PlannerMoveResult {
  const rejectedLockedIds: string[] = [];
  const moved = days.map((day) => {
    const move = moves.find((candidate) => candidate.dayId === day.id);
    if (move === undefined) return { ...day, items: [...day.items], conflictMarkers: [...day.conflictMarkers] };
    if (day.locked) {
      rejectedLockedIds.push(day.id);
      return { ...day, items: [...day.items], conflictMarkers: [...day.conflictMarkers] };
    }
    return { ...day, date: move.toDate, items: [...day.items], conflictMarkers: [...day.conflictMarkers] };
  });
  return { days: moved, rejectedLockedIds };
}

function shiftIsoDate(date: string, direction: Direction): string {
  const value = new Date(`${date}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() + (direction === 'later' ? 1 : -1));
  return value.toISOString().slice(0, 10);
}


function DayCard({
  day,
  onMove,
}: {
  day: PlannerDay;
  onMove: ((day: PlannerDay, direction: Direction) => void) | undefined;
}) {
  return (
    <article data-testid={`planner-day-${day.id}`}>
      <h2>{day.label}</h2>
      <p>{day.date}</p>
      {day.locked && <p>Locked</p>}
      <ul>
        {day.items.map((item) => (
          <li key={item}><Masked>{item}</Masked></li>
        ))}
      </ul>
      {day.conflictMarkers.length > 0 && (
        <ul aria-label="Conflicts">
          {day.conflictMarkers.map((marker) => (
            <li key={marker}>{marker}</li>
          ))}
        </ul>
      )}
      {onMove !== undefined ? (
        <div>
          <button type="button" onClick={() => onMove(day, 'earlier')}>Move {day.label} earlier</button>
          <button type="button" onClick={() => onMove(day, 'later')}>Move {day.label} later</button>
        </div>
      ) : null}
    </article>
  );
}


function StandardPlannerView({ days, changeHistory }: { days: readonly PlannerDay[]; changeHistory: readonly string[] }) {
  return (
    <section>
      <h1>Standard view</h1>
      <p>The generated planner could not be used. This fixed view shows the plan.</p>
      <section aria-label="Plan days">
        {days.map((day) => (
          <DayCard key={day.id} day={day} onMove={undefined} />
        ))}
      </section>
      <section aria-label="Change history">
        <h2>Change history</h2>
        <ul>
          {changeHistory.map((entry) => (
            <li key={entry}><Masked>{entry}</Masked></li>
          ))}
        </ul>
      </section>
    </section>
  );
}

function MovePreviewPanel({
  preview,
  saving,
  error,
  onApply,
  onCancel,
}: {
  preview: MovePreview;
  saving: boolean;
  error: string | null;
  onApply: () => void;
  onCancel: () => void;
}) {
  const checkIns = preview.day.checkIns ?? [];
  const fixed = fixedItems(preview.day);
  return (
    <section aria-label="Move preview">
      <p>This change affects {checkIns.length} of {preview.day.items.length} items.</p>
      <ul>
        {checkIns.map((c) => (
          <li key={c.decisionId}>
            <Masked>{c.text}</Masked>: {preview.day.date} -&gt; {preview.toDate}
          </li>
        ))}
        {fixed.map((item) => (
          <li key={item}>
            <Masked>{item}</Masked>: stays on {preview.day.date}
          </li>
        ))}
      </ul>
      {checkIns.length === 0 && <p>Nothing on this day can move: its dates are fixed deadlines.</p>}
      {error !== null && <p role="alert">{error}</p>}
      <button type="button" onClick={onApply} disabled={saving || checkIns.length === 0}>
        {saving ? 'Saving' : 'Apply'}
      </button>
      <button type="button" onClick={onCancel} disabled={saving}>Undo</button>
    </section>
  );
}

async function saveAll(moves: readonly CheckInMove[], onSaveMoves: PlannerScreenProps['onSaveMoves']): Promise<SaveMovesResult> {
  if (onSaveMoves === undefined) return { ok: false, message: 'Moves cannot be saved here.' };
  try {
    return await onSaveMoves(moves);
  } catch (error: unknown) {
    return { ok: false, message: error instanceof Error ? error.message : 'The move was not saved.' };
  }
}

export function PlannerScreen({ status, days = [], generatedMoves = [], changeHistory = [], onSaveMoves }: PlannerScreenProps) {
  const placed = useMemo(() => applyGeneratedMoves(days, generatedMoves), [days, generatedMoves]);
  const [ownerMoves, setOwnerMoves] = useState<Record<string, string>>({});
  const [movesFor, setMovesFor] = useState(days);
  const [savedEntries, setSavedEntries] = useState<string[]>([]);
  const [preview, setPreview] = useState<MovePreview | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [lockedMessage, setLockedMessage] = useState(false);

  // Fresh days from the server already carry every saved move: drop the local ones.
  if (movesFor !== days) {
    setMovesFor(days);
    setOwnerMoves({});
  }

  if (status === 'empty') {
    return (
      <section>
        <h1>Planner</h1>
        <p>No plan yet. Add dates to a case to start one.</p>
      </section>
    );
  }
  if (status === 'loading') {
    return (
      <section>
        <h1>Planner</h1>
        <p>Loading planner</p>
      </section>
    );
  }
  if (status === 'error') return <StandardPlannerView days={placed.days} changeHistory={changeHistory} />;

  // The server labels a day with its date: after a move the label follows the new date.
  const displayDays = placed.days.map((day) => {
    const date = ownerMoves[day.id] ?? day.date;
    return { ...day, date, label: day.label === day.date ? date : day.label };
  });
  const history = [...changeHistory, ...savedEntries.filter((entry) => !changeHistory.includes(entry))];

  const requestMove = (day: PlannerDay, direction: Direction) => {
    setLockedMessage(false);
    setSaveError(null);
    if (day.locked) {
      setLockedMessage(true);
      return;
    }
    setPreview({ day, toDate: shiftIsoDate(day.date, direction) });
  };

  const applyPreview = async () => {
    if (preview === null || saving) return;
    const moves = previewMoves(preview);
    if (moves.length === 0) return;
    setSaving(true);
    setSaveError(null);
    const result = await saveAll(moves, onSaveMoves);
    setSaving(false);
    if (!result.ok) {
      setSaveError(result.message);
      return;
    }
    setOwnerMoves((current) => ({ ...current, [preview.day.id]: preview.toDate }));
    setSavedEntries((current) => [...current, checkInMovedEntry(preview.day.date, preview.toDate)]);
    setPreview(null);
  };

  return (
    <section>
      <h1>Planner</h1>
      {placed.rejectedLockedIds.length > 0 && <p>A locked day was not moved by a suggestion.</p>}
      {lockedMessage && <p>This day is locked. Unlock it first.</p>}
      <section aria-label="Plan days">
        {displayDays.map((day) => (
          <DayCard key={day.id} day={day} onMove={requestMove} />
        ))}
      </section>
      {preview !== null && (
        <MovePreviewPanel
          preview={preview}
          saving={saving}
          error={saveError}
          onApply={() => void applyPreview()}
          onCancel={() => {
            setPreview(null);
            setSaveError(null);
          }}
        />
      )}
      <section aria-label="Change history">
        <h2>Change history</h2>
        <ul>
          {history.map((entry) => (
            <li key={entry}><Masked>{entry}</Masked></li>
          ))}
        </ul>
      </section>
    </section>
  );
}
