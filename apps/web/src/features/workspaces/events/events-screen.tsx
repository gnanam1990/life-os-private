import type { Money } from '@lifeos/contracts';
import { add, subtract } from '@lifeos/core';
import { CardGrid, DataCard, EmptyLine, MinorUnits, MoneyText, MonitorChip, WorkspaceScreenFrame, type ScreenStateProps, type WorkspaceMonitor } from '../../workspace-setup/screen-state.js';

export interface EventMilestone {
  id: string;
  label: string;
  date: string;
  locked: boolean;
}

export interface VendorQuote {
  id: string;
  vendor: string;
  amount: Money;
  validUntil: string | null;
  isContract: boolean;
}

export interface EventDependency {
  id: string;
  label: string;
}

export interface EventScenario {
  id: string;
  label: string;
  capacity: number;
}

export interface EventsWorkspaceScreenProps extends ScreenStateProps {
  monitor: WorkspaceMonitor;
  milestones: readonly EventMilestone[];
  vendorQuotes: readonly VendorQuote[];
  budget: Money;
  dependencies: readonly EventDependency[];
  scenarios: readonly EventScenario[];
  nowIso: string;
  onAddFiles?: () => void;
  onCompareQuotes?: () => void;
  onLockCommitment?: (quoteId: string) => void;
  onAttachContract?: () => void;
}

function committedTotal(quotes: readonly VendorQuote[], currency: string): { ok: true; value: Money } | { ok: false } {
  let total: Money = { amountMinor: 0, currency };
  for (const quote of quotes.filter((item) => item.isContract)) {
    const next = add(total, quote.amount);
    if (!next.ok) return { ok: false };
    total = next.value;
  }
  return { ok: true, value: total };
}

function quoteExpired(quote: VendorQuote, nowIso: string): boolean {
  return quote.validUntil !== null && quote.validUntil < nowIso.slice(0, 10);
}

function QuoteList({ quotes, nowIso, onLockCommitment }: { quotes: readonly VendorQuote[]; nowIso: string; onLockCommitment?: (quoteId: string) => void }) {
  if (quotes.length === 0) return <EmptyLine>No vendor quotes stored.</EmptyLine>;
  return (
    <ul>
      {quotes.map((quote) => (
        <li key={quote.id}>
          <strong>{quote.isContract ? 'Contract' : 'Estimate'}</strong> — {quote.vendor}: <MoneyText value={quote.amount} />{' '}
          {quote.validUntil !== null ? `valid until ${quote.validUntil}` : 'no expiry recorded'} {quoteExpired(quote, nowIso) ? '— expired' : ''}{' '}
          {!quote.isContract ? <button type="button" onClick={() => onLockCommitment?.(quote.id)}>Lock a commitment</button> : null}
        </li>
      ))}
    </ul>
  );
}

function MilestonesList({ milestones }: { milestones: readonly EventMilestone[] }) {
  if (milestones.length === 0) return <EmptyLine>No milestones entered.</EmptyLine>;
  return (
    <ol>
      {milestones.map((milestone) => (
        <li key={milestone.id}>
          {milestone.date} — {milestone.label} {milestone.locked ? <strong>Locked</strong> : null}
        </li>
      ))}
    </ol>
  );
}

function BudgetRemaining({ budget, quotes }: { budget: Money; quotes: readonly VendorQuote[] }) {
  const committed = committedTotal(quotes, budget.currency);
  if (!committed.ok) return <p>Currency mismatch in event commitments.</p>;
  const remaining = subtract(budget, committed.value);
  if (!remaining.ok) return <p>Currency mismatch in event commitments.</p>;
  return <p><MinorUnits value={remaining.value.amountMinor} suffix="remaining" /> after signed contracts; estimates are not commitments.</p>;
}

export function EventsWorkspaceScreen({
  monitor,
  milestones,
  vendorQuotes,
  budget,
  dependencies,
  scenarios,
  nowIso,
  onAddFiles,
  onCompareQuotes,
  onLockCommitment,
  onAttachContract,
  status = 'success',
  emptyText = 'Nothing is stored in Events and long-term plans.',
  errorText,
  onRetry,
}: EventsWorkspaceScreenProps) {
  return (
    <WorkspaceScreenFrame title="Events and long-term plans" status={status} emptyText={emptyText} {...(errorText !== undefined ? { errorText } : {})} {...(onRetry !== undefined ? { onRetry } : {})}>
      <p>Estimate and Contract are tracked apart, and each carries its label. A locked commitment is kept.</p>
      <MonitorChip monitor={monitor} />
      <button type="button" onClick={onAddFiles}>Add quote files, contracts and milestones</button>{' '}
      <button type="button" onClick={onCompareQuotes}>Compare vendor quotes</button>{' '}
      <button type="button" onClick={onAttachContract}>Attach a signed contract</button>
      <CardGrid>
        <DataCard title="Milestones"><MilestonesList milestones={milestones} /></DataCard>
        <DataCard title="Vendor quotes"><QuoteList quotes={vendorQuotes} nowIso={nowIso} {...(onLockCommitment !== undefined ? { onLockCommitment } : {})} /></DataCard>
        <DataCard title="Capacity and scenarios">
          {scenarios.length === 0 ? <EmptyLine>No scenarios entered.</EmptyLine> : <ul>{scenarios.map((scenario) => <li key={scenario.id}>{scenario.label}: capacity {scenario.capacity}</li>)}</ul>}
        </DataCard>
        <DataCard title="Dependencies">
          {dependencies.length === 0 ? <EmptyLine>No dependencies entered.</EmptyLine> : <ul>{dependencies.map((dependency) => <li key={dependency.id}>{dependency.label}</li>)}</ul>}
        </DataCard>
        <DataCard title="Budget"><BudgetRemaining budget={budget} quotes={vendorQuotes} /></DataCard>
      </CardGrid>
    </WorkspaceScreenFrame>
  );
}
