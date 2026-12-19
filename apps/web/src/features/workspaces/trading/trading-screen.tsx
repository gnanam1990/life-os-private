import type { Money } from '@lifeos/contracts';
import { ValueLabel, type LabelKind } from '../../../components/value-label.js';
import { exposure, positionResult } from '@lifeos/core';
import { CardGrid, DataCard, EmptyLine, MoneyText, MonitorChip, WorkspaceScreenFrame, type ScreenStateProps, type WorkspaceMonitor } from '../../workspace-setup/screen-state.js';

export interface ThesisCondition {
  text: string;
  met: boolean;
}

export interface TradingHolding {
  symbol: string;
  quantity: number;
  costBasis: Money;
  price: Money;
  priceLabel: LabelKind;
  priceSourceTime: string;
  commissions: Money | null;
  thesis: string;
  conditions: readonly ThesisCondition[];
}

export interface TradingJournalEntry {
  id: string;
  text: string;
  at: string;
}

export interface TradingAlert {
  holding: string;
  conditionsMet: readonly string[];
  sourceTime: string;
}

export interface TradingWorkspaceScreenProps extends ScreenStateProps {
  monitor: WorkspaceMonitor;
  totalValue: Money;
  holdings: readonly TradingHolding[];
  journal: readonly TradingJournalEntry[];
  alerts: readonly TradingAlert[];
  onImportCsv?: () => void;
  onWriteThesis?: (symbol: string) => void;
  onEnterPrice?: (symbol: string) => void;
  onRecordReview?: (symbol: string) => void;
}

function holdingPositionValue(holding: TradingHolding): Money {
  return { amountMinor: holding.price.amountMinor * holding.quantity, currency: holding.price.currency };
}

function HoldingCard({ holding, totalValue, onWriteThesis, onEnterPrice, onRecordReview }: { holding: TradingHolding; totalValue: Money; onWriteThesis?: (symbol: string) => void; onEnterPrice?: (symbol: string) => void; onRecordReview?: (symbol: string) => void }) {
  const positionValue = holdingPositionValue(holding);
  const positionExposure = exposure(positionValue, totalValue);
  const result = holding.commissions === null ? null : positionResult(holding.price, holding.costBasis, holding.quantity, holding.commissions);
  return (
    <article aria-label={`Holding ${holding.symbol}`}>
      <h3>{holding.symbol}</h3>
      <p>Thesis: <span>{holding.thesis}</span></p>
      <p>
        Price <MoneyText value={holding.price} /> <ValueLabel label={holding.priceLabel} /> — source time {holding.priceSourceTime}
      </p>
      <p>Exposure: {positionExposure === null ? 'Unknown' : `${Math.round(positionExposure * 1000) / 10}%`}</p>
      <p>Profit and loss: {result === null ? 'Unknown until commissions are entered' : result.ok ? <MoneyText value={result.value} /> : 'Currency mismatch'}</p>
      <h4>Advisor</h4>
      <ul>
        {holding.conditions.map((condition) => (
          <li key={condition.text}>
            {condition.text}: <span>{condition.met ? 'Met' : 'Not met'}</span> — source time {holding.priceSourceTime}
          </li>
        ))}
      </ul>
      <button type="button" onClick={() => onWriteThesis?.(holding.symbol)}>
        Write thesis and conditions
      </button>{' '}
      <button type="button" onClick={() => onEnterPrice?.(holding.symbol)}>
        Enter a price
      </button>{' '}
      <button type="button" onClick={() => onRecordReview?.(holding.symbol)}>
        Record thesis review
      </button>
    </article>
  );
}

function JournalList({ journal }: { journal: readonly TradingJournalEntry[] }) {
  if (journal.length === 0) return <EmptyLine>No thesis journal entries.</EmptyLine>;
  return (
    <ul>
      {journal.map((entry) => (
        <li key={entry.id}>
          {entry.at} — <span>{entry.text}</span>
        </li>
      ))}
    </ul>
  );
}

function AlertList({ alerts, holdings }: { alerts: readonly TradingAlert[]; holdings: readonly TradingHolding[] }) {
  if (alerts.length === 0) return <EmptyLine>No thesis alerts.</EmptyLine>;
  return (
    <ul>
      {alerts.map((alert) => {
        const thesis = holdings.find((holding) => holding.symbol === alert.holding)?.thesis ?? 'Thesis not stored';
        return (
          <li key={`${alert.holding}-${alert.sourceTime}`}>
            {alert.holding}: {alert.conditionsMet.join(', ')} met — source time {alert.sourceTime}; original thesis: <span>{thesis}</span>
          </li>
        );
      })}
    </ul>
  );
}

export function TradingWorkspaceScreen({
  monitor,
  totalValue,
  holdings,
  journal,
  alerts,
  onImportCsv,
  onWriteThesis,
  onEnterPrice,
  onRecordReview,
  status = 'success',
  emptyText = 'Nothing is stored in Trading and investments.',
  errorText,
  onRetry,
}: TradingWorkspaceScreenProps) {
  return (
    <WorkspaceScreenFrame title="Trading and investments" status={status} emptyText={emptyText} {...(errorText !== undefined ? { errorText } : {})} {...(onRetry !== undefined ? { onRetry } : {})}>
      <div data-testid="trading-workspace">
        <p>Holdings come from a read-only CSV or owner-entered prices. No order control exists. Reasoning accuracy and return are separate records.</p>
        <MonitorChip monitor={monitor} />
        <button type="button" onClick={onImportCsv}>
          Import holdings CSV
        </button>
        <CardGrid>
          <DataCard title="Exposure, profit and loss">
            {holdings.length === 0 ? (
              <EmptyLine>No positions yet.</EmptyLine>
            ) : (
              holdings.map((holding) => (
                <HoldingCard
                  key={holding.symbol}
                  holding={holding}
                  totalValue={totalValue}
                  {...(onWriteThesis !== undefined ? { onWriteThesis } : {})}
                  {...(onEnterPrice !== undefined ? { onEnterPrice } : {})}
                  {...(onRecordReview !== undefined ? { onRecordReview } : {})}
                />
              ))
            )}
          </DataCard>
          <DataCard title="Journal and alerts">
            <p>Alerts show the source time and the original thesis. Reasoning accuracy is tracked apart from return.</p>
            <JournalList journal={journal} />
            <AlertList alerts={alerts} holdings={holdings} />
          </DataCard>
        </CardGrid>
      </div>
    </WorkspaceScreenFrame>
  );
}
