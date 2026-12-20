import type { ReactNode } from 'react';
import { defineComponent } from '@openuidev/react-lang';
import type { ComponentRenderProps } from '@openuidev/lang-core';
import { FollowUpDraftProps, LedgerMatchProps, OpenAmountProps } from '../props.js';
import { CardState, MoneyFigure, useCardData, useOpenEvidence, useTemplateClient } from './shared.js';

type In<P> = ComponentRenderProps<P, ReactNode>;

export const LedgerMatch = defineComponent({
  name: 'LedgerMatch',
  props: LedgerMatchProps,
  description: 'An obligation, its allocations and candidate ledger rows, with unconfirmed rows only possible matches.',
  component: (input: In<{ obligationId: string }>) => {
    const result = useCardData((client) => client.ledgerMatch(input.props.obligationId));
    const openEvidence = useOpenEvidence();
    return (
      <CardState result={result} empty="No ledger candidates yet." label="Ledger match">
        {(data) => (
          <div>
            <h3>{data.obligationLabel}</h3>
            <ul>
              {data.allocations.map((allocation) => (
                <li key={allocation.id}>{allocation.label}: <MoneyFigure value={allocation.amount} /></li>
              ))}
            </ul>
            <ul aria-label="Candidate rows">
              {data.candidates.map((candidate) => (
                <li key={candidate.id}>
                  {candidate.referenceConfirmed ? 'Confirmed by reference' : candidate.repeatedCharge ? 'Possible duplicate' : 'Possible match'}: {candidate.label}{' '}
                  {candidate.evidenceId !== null ? (
                    <button type="button" onClick={() => openEvidence(candidate.evidenceId ?? '')}>Open source</button>
                  ) : null}
                </li>
              ))}
            </ul>
          </div>
        )}
      </CardState>
    );
  },
});

export const OpenAmount = defineComponent({
  name: 'OpenAmount',
  props: OpenAmountProps,
  description: 'Amount due, allocated credits, open amount and the closure state.',
  component: (input: In<{ obligationId: string }>) => {
    const result = useCardData((client) => client.openAmount(input.props.obligationId));
    return (
      <CardState result={result} empty="No open amount yet." label="Open amount">
        {(data) => (
          <dl>
            <dt>Amount due</dt>
            <dd><MoneyFigure value={data.amountDue} /></dd>
            <dt>Allocated credits</dt>
            <dd><MoneyFigure value={data.allocatedCredits} /></dd>
            <dt>Open amount</dt>
            <dd><MoneyFigure value={data.openAmount} /></dd>
            {data.closure !== 'open' ? (
              <>
                <dt>Closed</dt>
                <dd>{data.closure}</dd>
              </>
            ) : null}
          </dl>
        )}
      </CardState>
    );
  },
});

export const FollowUpDraft = defineComponent({
  name: 'FollowUpDraft',
  props: FollowUpDraftProps,
  description: 'Whether a follow-up draft exists and whether it is paused or handed off.',
  component: (input: In<{ caseId: string }>) => {
    const client = useTemplateClient();
    const result = useCardData((c) => c.followUpDraft(input.props.caseId));
    return (
      <CardState result={result} empty="No draft yet." label="Follow-up draft">
        {(data) => {
          if (data.state === 'none') return <p>No draft yet.</p>;
          if (data.state === 'paused') return <p>Paused: a reply arrived. Review before you continue.</p>;
          if (data.state === 'handed_off') {
            return <p>Handed off on {data.handedOffDate ?? 'unknown date'}. Not confirmed as sent.</p>;
          }
          return (
            <button type="button" onClick={() => void client.openFollowUpDraft(input.props.caseId)}>
              Open draft
            </button>
          );
        }}
      </CardState>
    );
  },
});
