import type { ReactNode } from 'react';
import { defineComponent } from '@openuidev/react-lang';
import type { ComponentRenderProps } from '@openuidev/lang-core';
import { CashScenarioProps, ContradictionsProps, DiffSummaryProps, ThesisCardProps } from '../props.js';
import { CardState, MoneyFigure, useCardData, useOpenEvidence } from './shared.js';

type In<P> = ComponentRenderProps<P, ReactNode>;

export const DiffSummary = defineComponent({
  name: 'DiffSummary',
  props: DiffSummaryProps,
  description: 'A proposal and the changed files of a read-only local repository.',
  component: (input: In<{ caseId: string }>) => {
    const result = useCardData((client) => client.diffSummary(input.props.caseId));
    const openEvidence = useOpenEvidence();
    return (
      <CardState result={result} empty="No diff summary yet." label="Diff summary">
        {(data) => {
          if (!data.repositoryChosen) return <p>Choose a local repository. It is read only.</p>;
          return (
            <div>
              <p>{data.proposal}</p>
              {data.evidenceId !== null ? (
                <button type="button" onClick={() => openEvidence(data.evidenceId ?? '')}>Open source</button>
              ) : null}
              <ul>
                {data.changedFiles.map((file) => (
                  <li key={file}>{file}</li>
                ))}
              </ul>
            </div>
          );
        }}
      </CardState>
    );
  },
});

export const Contradictions = defineComponent({
  name: 'Contradictions',
  props: ContradictionsProps,
  description: 'Pairs of stored evidence that disagree, with both sides shown.',
  component: (input: In<{ caseId: string }>) => {
    const result = useCardData((client) => client.contradictions(input.props.caseId));
    const openEvidence = useOpenEvidence();
    return (
      <CardState result={result} empty="No contradiction data yet." label="Contradictions">
        {(data) => {
          if (data.pairs.length === 0) return <p>No contradiction found in the stored evidence.</p>;
          return (
            <ul>
              {data.pairs.map((pair) => (
                <li key={pair.id} data-evidence-ids={`${pair.firstEvidenceId},${pair.secondEvidenceId}`}>
                  {pair.label}{' '}
                  <button type="button" onClick={() => openEvidence(pair.firstEvidenceId)}>Open first source</button>{' '}
                  <button type="button" onClick={() => openEvidence(pair.secondEvidenceId)}>Open second source</button>
                </li>
              ))}
            </ul>
          );
        }}
      </CardState>
    );
  },
});

export const ThesisCard = defineComponent({
  name: 'ThesisCard',
  props: ThesisCardProps,
  description: "The owner's written thesis, its conditions, and which conditions are met with source times.",
  component: (input: In<{ caseId: string }>) => {
    const result = useCardData((client) => client.thesis(input.props.caseId));
    const openEvidence = useOpenEvidence();
    return (
      <CardState result={result} empty="Write your thesis and its conditions first." label="Thesis">
        {(data) => {
          if (data.thesis === null) return <p>Write your thesis and its conditions first.</p>;
          return (
            <div>
              <p>{data.thesis}</p>
              <ul>
                {data.conditions.map((condition) => (
                  <li key={condition.id}>
                    {condition.label}: {condition.met ? 'met' : 'not met'}
                    {condition.sourceTime !== null ? ` — source time ${condition.sourceTime}` : ''}{' '}
                    {condition.evidenceId !== null ? (
                      <button type="button" onClick={() => openEvidence(condition.evidenceId ?? '')}>Open source</button>
                    ) : null}
                  </li>
                ))}
              </ul>
            </div>
          );
        }}
      </CardState>
    );
  },
});

export const CashScenario = defineComponent({
  name: 'CashScenario',
  props: CashScenarioProps,
  description: 'Available cash, runway, the chosen period, and rows that make up the calculation.',
  component: (input: In<{ caseId: string }>) => {
    const result = useCardData((client) => client.cashScenario(input.props.caseId));
    return (
      <CardState result={result} empty="Choose a period to see runway." label="Cash scenario">
        {(data) => {
          if (data.period === null) return <p>Choose a period to see runway.</p>;
          return (
            <div>
              <p>Period: {data.period}</p>
              <p>Available cash: {data.availableCash === null ? 'missing' : <MoneyFigure value={data.availableCash} />}</p>
              <p>Runway: {data.runwayMonths === null ? 'not computable' : `${data.runwayMonths} months`}</p>
              <ul>
                {data.rows.map((row) => (
                  <li key={row.id}>{row.label}: <MoneyFigure value={row.amount} /></li>
                ))}
              </ul>
              <h3>Not counted as cash</h3>
              <ul>
                {data.outstandingInvoices.map((invoice) => (
                  <li key={invoice.id}>{invoice.label}: <MoneyFigure value={invoice.amount} /></li>
                ))}
              </ul>
            </div>
          );
        }}
      </CardState>
    );
  },
});
