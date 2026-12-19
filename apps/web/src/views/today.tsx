import { useEffect, useState } from 'react';
import type { Transport } from '../transport.js';
import { usePrivateDisplay } from '../private-display.js';
import { ValueLabel } from '../components/value-label.js';

export interface TodayRow {
  workspace: string;
  title: string;
  deadline: string | null;
  lastCheck: string | null;
  waitingConsequence: string;
  nextAction: string;
  state?: 'normal' | 'stale' | 'alert';
  staleText?: string;
  alertText?: string;
  amountMinor?: number;
  currency?: string;
  ownerName?: string;
}

interface TodayData {
  decisions: TodayRow[];
  waiting: TodayRow[];
  watching: TodayRow[];
  done: TodayRow[];
}

function Row({ row }: { row: TodayRow }) {
  const privateDisplay = usePrivateDisplay();
  return (
    <li className={`lo-row lo-row-${row.state ?? 'normal'}`}>
      <span>{row.workspace}</span> <strong>{row.title}</strong>
      {row.deadline !== null ? <span> — due {row.deadline}</span> : null}
      {row.state === 'stale' ? (
        <span>
          {' '}
          <ValueLabel label="stale" /> {row.staleText}
        </span>
      ) : null}
      {row.state === 'alert' ? <span role="status"> {row.alertText}</span> : null}
      {!privateDisplay && row.amountMinor !== undefined ? (
        <span data-testid="row-amount">
          {' '}
          {row.amountMinor} {row.currency}
        </span>
      ) : null}
      {!privateDisplay && row.ownerName !== undefined ? <span data-testid="row-owner"> {row.ownerName}</span> : null}
      <div>
        <small>Waiting: {row.waitingConsequence}. Next: {row.nextAction}.</small>
      </div>
    </li>
  );
}

export function Today({ transport }: { transport: Transport }) {
  const [data, setData] = useState<TodayData | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    transport.get('/v1/today').then((res) => {
      if (res.ok && res.value !== null) setData(res.value as TodayData);
      else setFailed(true);
    });
  }, [transport]);

  if (failed) return <p role="alert">Could not load Today.</p>;
  if (data === null) return <p>Loading</p>;
  const empty = data.decisions.length === 0 && data.waiting.length === 0 && data.watching.length === 0 && data.done.length === 0;
  if (empty) return <p>No open decisions. Add one.</p>;
  return (
    <div>
      {data.decisions.length > 0 ? (
        <section aria-label="Decisions">
          <h2>Decisions</h2>
          <ul>
            {data.decisions.slice(0, 3).map((r, i) => (
              <Row key={i} row={r} />
            ))}
          </ul>
        </section>
      ) : null}
      {(['waiting', 'watching', 'done'] as const).map((section) =>
        data[section].length > 0 ? (
          <section key={section} aria-label={section}>
            <h2>{section[0]?.toUpperCase() + section.slice(1)}</h2>
            <ul>
              {data[section].map((r, i) => (
                <Row key={i} row={r} />
              ))}
            </ul>
          </section>
        ) : null,
      )}
    </div>
  );
}
