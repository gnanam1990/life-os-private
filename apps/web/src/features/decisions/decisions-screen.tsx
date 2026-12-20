import { useState } from 'react';
import { Masked } from '../../components/ui/masked.js';
import { usePrivateDisplay } from '../../private-display.js';

export interface DecisionRecordView {
  id: string;
  caseId: string;
  title: string;
  firstChoice: string;
  finalChoice: string;
  reason: string;
  expectedOutcome: string;
  observedOutcome: 'Verified' | 'Owner-reported' | 'Unknown' | null;
  reviewDate: string | null;
  isException: boolean;
}

export type DecisionsStatus = 'empty' | 'loading' | 'error' | 'success';

interface DecisionsScreenProps {
  status: DecisionsStatus;
  decisions?: readonly DecisionRecordView[];
  onRecordOutcome?: (decisionId: string, outcome: 'Verified' | 'Owner-reported' | 'Unknown') => void;
  onExceptionChange?: (decisionId: string, isException: boolean) => void;
  onReviewDateChange?: (decisionId: string, reviewDate: string) => void;
  onRetry?: () => void;
}

function localIsoDate(time: number): string {
  const value = new Date(time);
  const month = String(value.getMonth() + 1).padStart(2, '0');
  const day = String(value.getDate()).padStart(2, '0');
  return `${value.getFullYear()}-${month}-${day}`;
}

function DecisionDetail({
  decision,
  onRecordOutcome,
  onExceptionChange,
  onReviewDateChange,
}: {
  decision: DecisionRecordView;
  onRecordOutcome?: DecisionsScreenProps['onRecordOutcome'];
  onExceptionChange?: DecisionsScreenProps['onExceptionChange'];
  onReviewDateChange?: DecisionsScreenProps['onReviewDateChange'];
}) {
  const privateDisplay = usePrivateDisplay();
  return (
    <section aria-label={privateDisplay ? 'Decision' : `Decision ${decision.title}`}>
      <h2><Masked>{decision.title}</Masked></h2>
      <dl>
        <dt>First choice</dt>
        <dd data-testid={`first-choice-${decision.id}`}>{decision.firstChoice}</dd>
        <dt>Final choice</dt>
        <dd data-testid={`final-choice-${decision.id}`}>{decision.finalChoice}</dd>
        <dt>Reason</dt>
        <dd><Masked>{decision.reason}</Masked></dd>
        <dt>Expected result</dt>
        <dd><Masked>{decision.expectedOutcome}</Masked></dd>
        <dt>Observed outcome</dt>
        <dd>{decision.observedOutcome ?? 'Not recorded'}</dd>
      </dl>
      {decision.observedOutcome === null && decision.reviewDate !== null && decision.reviewDate <= localIsoDate(Date.now()) && (
        <p>What happened? Record the outcome.</p>
      )}
      <label htmlFor={`outcome-${decision.id}`}>Outcome for <Masked>{decision.title}</Masked></label>
      <select
        id={`outcome-${decision.id}`}
        value={decision.observedOutcome ?? ''}
        onChange={(event) => {
          const outcome = event.target.value;
          if (outcome === 'Verified' || outcome === 'Owner-reported' || outcome === 'Unknown') {
            onRecordOutcome?.(decision.id, outcome);
          }
        }}
      >
        <option value="" disabled>Choose an outcome</option>
        <option value="Verified">Verified</option>
        <option value="Owner-reported">Owner-reported</option>
        <option value="Unknown">Unknown</option>
      </select>
      <label htmlFor={`exception-${decision.id}`}>This was an exception</label>
      <input
        id={`exception-${decision.id}`}
        type="checkbox"
        checked={decision.isException}
        onChange={(event) => onExceptionChange?.(decision.id, event.target.checked)}
      />
      <label htmlFor={`review-date-${decision.id}`}>Review date</label>
      <input
        id={`review-date-${decision.id}`}
        type="date"
        value={decision.reviewDate ?? ''}
        onChange={(event) => onReviewDateChange?.(decision.id, event.target.value)}
      />
    </section>
  );
}

export function DecisionsScreen({
  status,
  decisions = [],
  onRecordOutcome,
  onExceptionChange,
  onReviewDateChange,
  onRetry,
}: DecisionsScreenProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);

  if (status === 'empty') {
    return (
      <section>
        <h1>Decisions</h1>
        <p>No decisions yet. A saved decision appears here.</p>
      </section>
    );
  }
  if (status === 'loading') {
    return (
      <section>
        <h1>Decisions</h1>
        <p>Loading decisions</p>
      </section>
    );
  }
  if (status === 'error') {
    return (
      <section>
        <h1>Decisions</h1>
        <p>Could not load your decisions. Your data is still on this device.</p>
        <button type="button" onClick={onRetry}>Try again</button>
      </section>
    );
  }

  const selected = decisions.find((decision) => decision.id === selectedId) ?? decisions[0];
  return (
    <section>
      <h1>Decisions</h1>
      {selected === undefined ? (
        <p>No decisions yet. A saved decision appears here.</p>
      ) : (
        <div>
          {decisions.length > 1 && (
            <nav aria-label="Decision list">
              <ul>
                {decisions.map((decision) => (
                  <li key={decision.id}>
                    <button type="button" onClick={() => setSelectedId(decision.id)}><Masked>{decision.title}</Masked></button>
                  </li>
                ))}
              </ul>
            </nav>
          )}
          <DecisionDetail
            decision={selected}
            onRecordOutcome={onRecordOutcome}
            onExceptionChange={onExceptionChange}
            onReviewDateChange={onReviewDateChange}
          />
        </div>
      )}
    </section>
  );
}
