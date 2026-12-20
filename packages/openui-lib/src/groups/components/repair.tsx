import type { ReactNode } from 'react';
import { defineComponent } from '@openuidev/react-lang';
import type { ComponentRenderProps } from '@openuidev/lang-core';
import { AssetCardProps, DowntimeCardProps, FitCheckProps } from '../props.js';
import { CardState, MoneyFigure, useCardData, useOpenEvidence } from './shared.js';

type In<P> = ComponentRenderProps<P, ReactNode>;

export const AssetCard = defineComponent({
  name: 'AssetCard',
  props: AssetCardProps,
  description: 'One asset: brand, model number, purchase date and its evidence.',
  component: (input: In<{ assetId: string }>) => {
    const result = useCardData((client) => client.asset(input.props.assetId));
    const openEvidence = useOpenEvidence();
    return (
      <CardState result={result} empty="No asset data yet." label="Asset">
        {(asset) => (
          <div>
            <h3>
              {asset.brand} {asset.modelNumber}
            </h3>
            <p>Purchase date: {asset.purchaseDate ?? 'missing'}</p>
            {asset.evidenceId === null ? (
              <p>No evidence linked.</p>
            ) : (
              <button type="button" onClick={() => openEvidence(asset.evidenceId ?? '')}>Open source</button>
            )}
            {!asset.confirmed ? <p>Confirm the model number to continue.</p> : null}
          </div>
        )}
      </CardState>
    );
  },
});

export const DowntimeCard = defineComponent({
  name: 'DowntimeCard',
  props: DowntimeCardProps,
  description: 'Low, base and high downtime cost for a case.',
  component: (input: In<{ caseId: string }>) => {
    const result = useCardData((client) => client.downtime(input.props.caseId));
    return (
      <CardState result={result} empty="No downtime data yet." label="Downtime cost">
        {(data) => {
          if (data.lossPerDay === null) return <p>Add the loss per day to see downtime cost.</p>;
          return (
            <dl>
              <dt>Low</dt>
              <dd>{data.low === null ? 'missing' : <MoneyFigure value={data.low} />}</dd>
              <dt>Base</dt>
              <dd>{data.base === null ? 'missing' : <MoneyFigure value={data.base} />}</dd>
              <dt>High</dt>
              <dd>{data.high === null ? 'missing' : <MoneyFigure value={data.high} />}</dd>
            </dl>
          );
        }}
      </CardState>
    );
  },
});

export const FitCheck = defineComponent({
  name: 'FitCheck',
  props: FitCheckProps,
  description: 'Clearance on each axis, with unknown measurements called out.',
  component: (input: In<{ caseId: string }>) => {
    const result = useCardData((client) => client.fit(input.props.caseId));
    return (
      <CardState result={result} empty="No fit measurements yet." label="Fit check">
        {(data) => (
          <div>
            {data.axes.some((axis) => axis.clearance === null) ? <p>Unknown fit</p> : null}
            <ul>
              {data.axes.map((axis) => (
                <li key={axis.axis}>
                  {axis.axis}: {axis.clearance === null ? 'unknown' : `${axis.clearance} ${axis.unit}`}
                </li>
              ))}
            </ul>
          </div>
        )}
      </CardState>
    );
  },
});
