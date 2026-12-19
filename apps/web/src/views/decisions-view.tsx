import { useState } from 'react';
import type { Decision } from '@lifeos/contracts';
import { DecisionsScreen, type DecisionRecordView } from '../features/decisions/decisions-screen.js';
import { Loading, Skeleton } from '../components/ui/feedback.js';
import { Lazy, lazyNamed } from '../lazy-route.js';
import { apiGet, apiPatch, hasList, apiPost, describeFailure, withRevision } from '../api.js';
import { DECISION_TABS, routeHref, type DecisionTab } from '../router.js';
import type { Transport } from '../transport.js';
import { useLoad } from '../use-load.js';
import { outcomeKind } from './case/outcome-tab.js';
import { LoadFailure } from './load-failure.js';

type ListedDecision = Decision & { title: string; firstChoice: string | null; expectedOutcome: string | null };

const TAB_LABELS: Record<DecisionTab, string> = { records: 'Decision records', memory: 'Memory', scorecard: 'Scorecard' };

// Memory (which checks episodes against the contract schemas) and the Scorecard load when their
// tab is shown.
const MemoryScreen = lazyNamed(() => import('../features/memory/memory-screen.js'), 'MemoryScreen');
const ScorecardScreen = lazyNamed(() => import('../features/evaluation/scorecard-screen.js'), 'ScorecardScreen');

function TabSkeleton({ label }: { label: string }) {
  return (
    <Loading label={label}>
      <Skeleton className="h-24 rounded-card" />
      <Skeleton className="h-24 rounded-card" />
    </Loading>
  );
}

export function toRecordView(d: ListedDecision): DecisionRecordView {
  return {
    id: d.id,
    caseId: d.caseId,
    title: d.title,
    firstChoice: d.firstChoice ?? 'not recorded',
    finalChoice: d.choice,
    reason: d.reason,
    expectedOutcome: d.expectedOutcome ?? 'not recorded',
    observedOutcome: outcomeKind(d.outcome),
    reviewDate: d.checkInDate,
    isException: d.isException,
  };
}

function Records({ transport }: { transport: Transport }) {
  const loaded = useLoad(() => apiGet<{ decisions: ListedDecision[] }>(transport, '/v1/decisions', hasList('decisions')), 'decisions');
  const [error, setError] = useState<string | null>(null);
  if (loaded.state === 'error') return <LoadFailure what="decisions" loaded={loaded} />;
  if (loaded.state === 'loading') return <DecisionsScreen status="loading" />;
  const decisions = loaded.data.decisions;
  const find = (id: string): ListedDecision | undefined => decisions.find((d) => d.id === id);
  const after = (res: { ok: boolean; code?: string; message?: string }): void => {
    if (!res.ok) setError(describeFailure({ code: res.code ?? 'INTERNAL', message: res.message ?? '' }));
    loaded.reload();
  };
  const patch = (id: string, body: Record<string, unknown>): void => {
    const d = find(id);
    if (d !== undefined) void apiPatch(transport, withRevision(`/v1/decisions/${id}`, d.revision), body).then(after);
  };
  const recordOutcome = (id: string, outcome: string): void => {
    const d = find(id);
    if (d !== undefined) void apiPost(transport, withRevision(`/v1/cases/${d.caseId}/outcome`, d.revision), { outcome, outcomeDate: new Date().toISOString().slice(0, 10) }).then(after);
  };
  return (
    <>
      {error !== null ? <p role="alert">{error}</p> : null}
      <DecisionsScreen
        status={decisions.length === 0 ? 'empty' : 'success'}
        decisions={decisions.map(toRecordView)}
        onRecordOutcome={recordOutcome}
        onExceptionChange={(id, isException) => patch(id, { isException })}
        onReviewDateChange={(id, checkInDate) => patch(id, { checkInDate })}
        onRetry={loaded.reload}
      />
    </>
  );
}

export function DecisionsView({ transport, tab }: { transport: Transport; tab: DecisionTab }) {
  return (
    <div>
      <nav aria-label="Decisions sections">
        <ul>
          {DECISION_TABS.map((t) => (
            <li key={t}>
              <a href={routeHref({ name: 'decisions', tab: t })} aria-current={t === tab ? 'page' : undefined}>
                {TAB_LABELS[t]}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      {tab === 'records' ? <Records transport={transport} /> : null}
      {tab === 'memory' ? (
        <Lazy fallback={<TabSkeleton label="Loading memory" />}>
          <MemoryScreen transport={transport} />
        </Lazy>
      ) : null}
      {tab === 'scorecard' ? (
        <Lazy fallback={<TabSkeleton label="Loading the scorecard" />}>
          <ScorecardScreen transport={transport} />
        </Lazy>
      ) : null}
    </div>
  );
}
