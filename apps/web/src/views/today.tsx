import { useEffect, useState } from 'react';
import type { Transport } from '../transport.js';
import { usePrivateDisplay } from '../private-display.js';
import { ValueLabel } from '../components/value-label.js';
import { unwrapData } from './envelope.js';
import { displayMoney } from '../components/ui/amount.js';
import { exactTime, relativeTime, shortDate } from '../chat/format.js';
import { Masked } from '../components/ui/masked.js';
import { caseTitle } from '@lifeos/core';

interface ServiceCase {
  id: string;
  workspaceId: string;
  state: 'open' | 'waiting' | 'watching' | 'done';
  objective: string;
  updatedAt: string;
}

// What waiting means and what comes next, by the case's stored state.
const NEXT_STEP: Record<ServiceCase['state'], { waitingConsequence: string; nextAction: string }> = {
  open: { waitingConsequence: 'nothing is sent or bought while you wait', nextAction: 'compare and decide' },
  waiting: { waitingConsequence: 'the decision is saved; nothing is sent or bought', nextAction: 'record the outcome on the check-in date' },
  watching: { waitingConsequence: 'the price watch runs only within its caps', nextAction: 'decide when the watch reports' },
  done: { waitingConsequence: 'nothing; the case is closed', nextAction: 'none' },
};

// Today is built from real cases only: open cases are decisions to make,
// waiting and watching keep their state, done shows what closed.
function todayFromCases(cases: readonly ServiceCase[], workspaceNames: ReadonlyMap<string, string> = new Map()): TodayData {
  const row = (c: ServiceCase): TodayRow => ({
    workspace: workspaceNames.get(c.workspaceId) ?? 'No workspace',
    caseId: c.id,
    title: caseTitle(c.objective),
    deadline: null,
    lastCheck: c.updatedAt,
    ...NEXT_STEP[c.state],
  });
  return {
    decisions: cases.filter((c) => c.state === 'open').map(row),
    waiting: cases.filter((c) => c.state === 'waiting').map(row),
    watching: cases.filter((c) => c.state === 'watching').map(row),
    done: cases.filter((c) => c.state === 'done').map(row),
  };
}

export interface TodayRow {
  workspace: string;
  caseId?: string;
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
    <li className={`lo-row lo-row-${row.state ?? 'normal'} flex min-w-0 flex-col gap-1 rounded-input border border-line bg-card px-4 py-3`}>
      <span className="text-small text-ink-2">{row.workspace}</span>
      <span className="min-w-0 font-medium text-ink">
        {row.caseId !== undefined ? (
          <a href={`#/cases/${row.caseId}/capture`} className="no-underline hover:underline">
            <Masked>{row.title}</Masked>
          </a>
        ) : (
          <Masked>{row.title}</Masked>
        )}
      </span>
      {row.deadline !== null || row.state === 'stale' || row.state === 'alert' || (!privateDisplay && (row.amountMinor !== undefined || row.ownerName !== undefined)) ? (
        <span className="flex flex-wrap items-center gap-2 text-small text-ink">
          {row.deadline !== null ? <span>Due {shortDate(row.deadline)}</span> : null}
          {row.state === 'stale' ? (
            <span className="inline-flex items-center gap-2">
              <ValueLabel label="stale" /> {row.staleText}
            </span>
          ) : null}
          {row.state === 'alert' ? <span role="status">{row.alertText}</span> : null}
          {!privateDisplay && row.amountMinor !== undefined ? (
            <span data-testid="row-amount" className="figures">
              {displayMoney({ amountMinor: row.amountMinor, currency: row.currency ?? '' })}
            </span>
          ) : null}
          {!privateDisplay && row.ownerName !== undefined ? <span data-testid="row-owner">{row.ownerName}</span> : null}
        </span>
      ) : null}
      <small className="text-small text-ink-2">
        Waiting: {row.waitingConsequence}. Next: {row.nextAction}.
        {row.lastCheck !== null ? (
          <>
            {' '}
            Last changed{' '}
            <time dateTime={row.lastCheck} title={exactTime(row.lastCheck)}>
              {relativeTime(row.lastCheck)}
            </time>
            .
          </>
        ) : null}
      </small>
    </li>
  );
}

export function Today({ transport }: { transport: Transport }) {
  const [data, setData] = useState<TodayData | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    Promise.all([transport.get('/v1/cases'), transport.get('/v1/workspaces')]).then(([res, wsRes]) => {
      if (!res.ok) {
        setFailed(true);
        return;
      }
      const data = unwrapData(res.value) as { cases?: ServiceCase[] } | null;
      if (data === null || !Array.isArray(data.cases)) {
        setFailed(true);
        return;
      }
      // Names come from the workspace list; a row never shows a raw id.
      const workspaces = wsRes.ok ? unwrapData(wsRes.value) : null;
      const names = new Map<string, string>(Array.isArray(workspaces) ? (workspaces as { id: string; name: string }[]).map((w) => [w.id, w.name]) : []);
      setData(todayFromCases(data.cases, names));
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
