import { useMemo, useState } from 'react';
import { Masked } from '../../components/ui/masked.js';

export interface PlannerDay {
  id: string;
  date: string;
  label: string;
  locked: boolean;
  items: readonly string[];
  conflictMarkers: readonly string[];
}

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

function shiftIsoDate(date: string, direction: 'earlier' | 'later'): string {
  const value = new Date(`${date}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() + (direction === 'later' ? 1 : -1));
  return value.toISOString().slice(0, 10);
}


function DayCard({
  day,
  onMove,
}: {
  day: PlannerDay;
  onMove: ((day: PlannerDay, direction: 'earlier' | 'later') => void) | undefined;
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

export function PlannerScreen({ status, days = [], generatedMoves = [], changeHistory = [] }: PlannerScreenProps) {
  const placed = useMemo(() => applyGeneratedMoves(days, generatedMoves), [days, generatedMoves]);
  const [ownerMoves, setOwnerMoves] = useState<Record<string, string>>({});
  const [preview, setPreview] = useState<{ day: PlannerDay; direction: 'earlier' | 'later' } | null>(null);
  const [lockedMessage, setLockedMessage] = useState(false);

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

  const displayDays = placed.days.map((day) => ({ ...day, date: ownerMoves[day.id] ?? day.date }));

  const requestMove = (day: PlannerDay, direction: 'earlier' | 'later') => {
    setLockedMessage(false);
    if (day.locked) {
      setLockedMessage(true);
      return;
    }
    setPreview({ day, direction });
  };

  const applyPreview = () => {
    if (preview === null) return;
    const currentDate = ownerMoves[preview.day.id] ?? preview.day.date;
    setOwnerMoves((moves) => ({ ...moves, [preview.day.id]: shiftIsoDate(currentDate, preview.direction) }));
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
        <section aria-label="Move preview">
          <p>This change affects {preview.day.items.length} items.</p>
          <button type="button" onClick={applyPreview}>Apply</button>
          <button type="button" onClick={() => setPreview(null)}>Undo</button>
        </section>
      )}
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
