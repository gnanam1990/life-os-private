import type { ReactNode } from 'react';
import { defineComponent } from '@openuidev/react-lang';
import type { ComponentRenderProps } from '@openuidev/lang-core';
import { CostTimelineProps, OfficialLinkProps, RenewalCardProps } from '../props.js';
import { CardState, moneyText, useCardData, useOpenEvidence } from './shared.js';

type In<P> = ComponentRenderProps<P, ReactNode>;

function safeWebUrl(value: string): string | null {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.toString() : null;
  } catch {
    return null;
  }
}

export const RenewalCard = defineComponent({
  name: 'RenewalCard',
  props: RenewalCardProps,
  description: 'Renewal date, price, term and usage evidence for a subscription.',
  component: (input: In<{ caseId: string }>) => {
    const result = useCardData((client) => client.renewal(input.props.caseId));
    const openEvidence = useOpenEvidence();
    return (
      <CardState result={result} empty="No renewal data yet." label="Renewal">
        {(data) => (
          <div>
            <p>Renews on {data.renewalDate}</p>
            <p>{moneyText(data.price)} per {data.term}</p>
            {data.usageEvidence.length === 0 ? (
              <p>No usage evidence. Email silence does not prove the plan is unused.</p>
            ) : (
              <ul>
                {data.usageEvidence.map((item) => (
                  <li key={item.id}>
                    {item.label}{' '}
                    <button type="button" onClick={() => openEvidence(item.id)}>Open source</button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </CardState>
    );
  },
});

export const CostTimeline = defineComponent({
  name: 'CostTimeline',
  props: CostTimelineProps,
  description: 'Subscription cost over the chosen horizon, with the next renewal date and term.',
  component: (input: In<{ caseId: string }>) => {
    const result = useCardData((client) => client.costTimeline(input.props.caseId));
    return (
      <CardState result={result} empty="No cost timeline yet." label="Cost timeline">
        {(data) => {
          if (data.horizon === null) return <p>Choose a period to see the cost.</p>;
          return (
            <div>
              <p>Period: {data.horizon}</p>
              <p>Cost: {data.cost === null ? 'missing' : moneyText(data.cost)}</p>
              <p>Next renewal: {data.nextRenewalDate}</p>
              <p>Term: {data.term}</p>
            </div>
          );
        }}
      </CardState>
    );
  },
});

export const OfficialLink = defineComponent({
  name: 'OfficialLink',
  props: OfficialLinkProps,
  description: 'The official provider page supplied in an evidence record. The model never writes the address.',
  component: (input: In<{ evidenceId: string; label: string }>) => {
    const result = useCardData((client) => client.officialLink(input.props.evidenceId));
    const openEvidence = useOpenEvidence();
    return (
      <CardState result={result} empty="Add the provider's official page." label="Official link">
        {(data) => {
          if (data.url === null) return <p>Add the provider's official page.</p>;
          const url = safeWebUrl(data.url);
          return (
            <p data-evidence-id={input.props.evidenceId}>
              {input.props.label}:{' '}
              {url === null ? data.linkLabel : <a href={url}>{data.linkLabel}</a>}{' '}
              <button type="button" onClick={() => openEvidence(input.props.evidenceId)}>Open source</button>
            </p>
          );
        }}
      </CardState>
    );
  },
});
