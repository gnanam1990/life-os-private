import { useState, type ReactNode } from 'react';
import { defineComponent } from '@openuidev/react-lang';
import type { ComponentRenderProps } from '@openuidev/lang-core';
import { ItineraryBoardProps, RefundTermsProps } from '../props.js';
import { CardState, useCardData, useOpenEvidence, useTemplateClient } from './shared.js';

type In<P> = ComponentRenderProps<P, ReactNode>;

export const ItineraryBoard = defineComponent({
  name: 'ItineraryBoard',
  props: ItineraryBoardProps,
  description: 'Day cards, conflict markers and change history. Locked days cannot be moved by a suggestion.',
  component: (input: In<{ caseId: string }>) => {
    const client = useTemplateClient();
    const result = useCardData((c) => c.itinerary(input.props.caseId));
    const [pendingMove, setPendingMove] = useState<{ dayId: string; direction: 'earlier' | 'later'; itemCount: number } | null>(null);
    return (
      <CardState result={result} empty="No itinerary yet." label="Itinerary">
        {(data) => (
          <div>
            <ol>
              {data.days.map((day) => (
                <li key={day.id} data-day-id={day.id}>
                  <h3>{day.label}</h3>
                  <p>{day.date}</p>
                  {day.locked ? <p>Locked</p> : null}
                  {day.conflicts.map((conflict) => (
                    <p key={conflict}>{conflict}</p>
                  ))}
                  <button
                    type="button"
                    disabled={day.locked}
                    onClick={() => setPendingMove({ dayId: day.id, direction: 'earlier', itemCount: day.itemCount })}
                  >
                    Move earlier
                  </button>
                  <button
                    type="button"
                    disabled={day.locked}
                    onClick={() => setPendingMove({ dayId: day.id, direction: 'later', itemCount: day.itemCount })}
                  >
                    Move later
                  </button>
                </li>
              ))}
            </ol>
            {pendingMove !== null ? (
              <section aria-label="Move preview">
                <p>This change affects {pendingMove.itemCount} items.</p>
                <button
                  type="button"
                  onClick={() => {
                    void client.moveItineraryDay(input.props.caseId, pendingMove.dayId, pendingMove.direction);
                    setPendingMove(null);
                  }}
                >
                  Apply
                </button>
                <button type="button" onClick={() => setPendingMove(null)}>Undo</button>
              </section>
            ) : null}
            <h3>Change history</h3>
            <ul>
              {data.changeHistory.map((change) => (
                <li key={change}>{change}</li>
              ))}
            </ul>
          </div>
        )}
      </CardState>
    );
  },
});


function localIsoDate(time: number): string {
  const value = new Date(time);
  const month = String(value.getMonth() + 1).padStart(2, '0');
  const day = String(value.getDate()).padStart(2, '0');
  return `${value.getFullYear()}-${month}-${day}`;
}

function refundEndText(refundEndDate: string): string {
  const today = localIsoDate(Date.now());
  return `${refundEndDate < today ? 'Refund ended' : 'Refund ends'} on ${refundEndDate}`;
}

export const RefundTerms = defineComponent({
  name: 'RefundTerms',
  props: RefundTermsProps,
  description: 'The refund terms of one trip component and their source.',
  component: (input: In<{ componentId: string }>) => {
    const result = useCardData((client) => client.refundTerms(input.props.componentId));
    const openEvidence = useOpenEvidence();
    return (
      <CardState result={result} empty="No refund terms on file." label="Refund terms">
        {(data) => {
          if (data.terms === null) return <p>No refund terms on file.</p>;
          return (
            <div>
              <p>{data.terms}</p>
              {data.refundEndDate !== null ? <p>{refundEndText(data.refundEndDate)}</p> : null}
              {data.sourceId !== null ? (
                <button type="button" data-evidence-id={data.sourceId} onClick={() => openEvidence(data.sourceId ?? '')}>Open source</button>
              ) : null}
            </div>
          );
        }}
      </CardState>
    );
  },
});
