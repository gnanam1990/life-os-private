import { useState, type ReactNode } from 'react';
import { Masked } from '../../components/ui/masked.js';
import { usePrivateDisplay } from '../../private-display.js';
import { caseTitle } from '@lifeos/core';
import { Card } from '../../components/ui/card.js';
import { controlClass } from '../../components/ui/input.js';

const CHOICE_LABELS: Record<string, string> = { repair: 'Repair', replace: 'Replace', wait: 'Wait', not_now: 'Not now' };
/** The option id as the owner saw it on Decide ("wait" reads "Wait"). */
function choiceLabel(choice: string): string {
  return CHOICE_LABELS[choice] ?? choice;
}
const fieldLabel = 'text-small font-medium text-ink-2';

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
  const title = caseTitle(decision.title);
  const row = (label: string, value: ReactNode, testId?: string) => (
    <div className="flex flex-col gap-0.5">
      <dt className={fieldLabel}>{label}</dt>
      <dd className="text-body text-ink" data-testid={testId}>{value}</dd>
    </div>
  );
  return (
    <Card as="section" aria-label={privateDisplay ? 'Decision' : `Decision ${title}`} className="flex flex-col gap-4">
      <h2 className="text-card-title"><Masked>{title}</Masked></h2>
      <dl className="grid gap-3 sm:grid-cols-2">
        {row('First choice', choiceLabel(decision.firstChoice), `first-choice-${decision.id}`)}
        {row('Final choice', choiceLabel(decision.finalChoice), `final-choice-${decision.id}`)}
        {row('Reason', <Masked>{decision.reason}</Masked>)}
        {row('Expected result', <Masked>{decision.expectedOutcome}</Masked>)}
        {row('Observed outcome', decision.observedOutcome ?? 'Not recorded')}
      </dl>
      {decision.observedOutcome === null && decision.reviewDate !== null && decision.reviewDate <= localIsoDate(Date.now()) && (
        <p>What happened? Record the outcome.</p>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <label className={fieldLabel} htmlFor={`outcome-${decision.id}`}>Outcome for <Masked>{title}</Masked></label>
          <select
            id={`outcome-${decision.id}`}
            className={controlClass}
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
        </div>
        <div className="flex flex-col gap-1.5">
          <label className={fieldLabel} htmlFor={`review-date-${decision.id}`}>Review date</label>
          <input
            id={`review-date-${decision.id}`}
            className={controlClass}
            type="date"
            value={decision.reviewDate ?? ''}
            onChange={(event) => onReviewDateChange?.(decision.id, event.target.value)}
          />
        </div>
      </div>
      <div className="flex items-center gap-2">
        <input
          id={`exception-${decision.id}`}
          type="checkbox"
          className="size-4"
          checked={decision.isException}
          onChange={(event) => onExceptionChange?.(decision.id, event.target.checked)}
        />
        <label htmlFor={`exception-${decision.id}`}>This was an exception</label>
      </div>
    </Card>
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
        <div className="flex flex-col gap-4">
          {decisions.length > 1 && (
            <nav aria-label="Decision list">
              <ul>
                {decisions.map((decision) => (
                  <li key={decision.id}>
                    <button type="button" onClick={() => setSelectedId(decision.id)}><Masked>{caseTitle(decision.title)}</Masked></button>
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
