import type { ReactNode } from 'react';
import { Masked } from '../../components/ui/masked.js';
import type { Money } from '@lifeos/contracts';
import { displayMoney } from '../../components/ui/amount.js';
import { Card } from '../../components/ui/card.js';

export type ScreenStatus = 'loading' | 'error' | 'empty' | 'success';

export interface ScreenStateProps {
  status?: ScreenStatus;
  emptyText?: string;
  errorText?: string;
  loadingText?: string;
  onRetry?: () => void;
}

export interface WorkspaceScreenFrameProps extends ScreenStateProps {
  title: string;
  children: ReactNode;
}

export function WorkspaceScreenFrame({
  title,
  status = 'success',
  emptyText = 'Nothing here yet.',
  errorText = 'Could not load this screen. Your data is still on this device.',
  loadingText = 'Loading',
  onRetry,
  children,
}: WorkspaceScreenFrameProps) {
  // On the kit: the page title, then the content on the 24px section rhythm (D-card-sizes).
  return (
    <section aria-label={title} className="flex w-full min-w-0 flex-col">
      <a href="#workspace-content">Skip to content</a>
      <div
        id="workspace-content"
        tabIndex={-1}
        className="flex w-full min-w-0 flex-col items-start gap-6 outline-none"
      >
        <h1 className="m-0">{title}</h1>
        {status === 'loading' ? (
          <div aria-busy="true" data-testid="screen-loading" className="flex w-full flex-col gap-3">
            <span className="text-small text-ink-2">{loadingText}</span>
            <div aria-hidden="true" className="h-16 w-full animate-skeleton rounded-card bg-raised" />
          </div>
        ) : null}
        {status === 'error' ? (
          <Card role="alert" size="standard" className="my-0 flex flex-col items-start gap-3">
            <p className="m-0">{errorText}</p>
            <button type="button" onClick={onRetry}>
              Try again
            </button>
          </Card>
        ) : null}
        {status === 'empty' ? <p className="m-0 text-ink-2">{emptyText}</p> : null}
        {status === 'success' ? children : null}
      </div>
    </section>
  );
}

/** Cards side by side from 288px each, one column on a phone; 16px between them. */
export function CardGrid({ children }: { children: ReactNode }) {
  return (
    <div className="grid w-full min-w-0 grid-cols-[repeat(auto-fit,minmax(min(100%,18rem),1fr))] gap-4">
      {children}
    </div>
  );
}

/** One record group on the kit card: hairline, card shadow, the standard card padding. */
export function DataCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card as="section" aria-label={title} className="my-0 flex min-w-0 flex-col gap-2 [&_p]:my-0 [&_ul]:my-0">
      <h2 className="m-0 text-card-title text-ink">{title}</h2>
      {children}
    </Card>
  );
}
export function EmptyLine({ children }: { children: ReactNode }) {
  return <p data-testid="empty-line">{children}</p>;
}

export function MoneyText({ value }: { value: Money }) {
  return <span><Masked>{displayMoney(value)}</Masked></span>;
}

export function MinorUnits({ value, suffix }: { value: number; suffix: string }) {
  return (
    <span>
      <Masked>{value.toLocaleString('en-US')}</Masked> minor units {suffix}
    </span>
  );
}

export function datePart(iso: string): string {
  return iso.slice(0, 10);
}

export interface WorkspaceMonitor {
  name: string;
  lastImportAt: string | null;
  intervalDays: number;
  nowIso: string;
}

export function monitorIsStale(monitor: WorkspaceMonitor): boolean {
  if (monitor.lastImportAt === null) return true;
  const age = Date.parse(monitor.nowIso) - Date.parse(monitor.lastImportAt);
  if (Number.isNaN(age)) return true;
  return age > monitor.intervalDays * 86_400_000;
}

export function MonitorChip({ monitor }: { monitor: WorkspaceMonitor }) {
  if (monitor.lastImportAt === null) {
    return <p data-testid={`monitor-chip-${monitor.name}`}>No import yet. Add a file to check.</p>;
  }
  const date = datePart(monitor.lastImportAt);
  return (
    <p data-testid={`monitor-chip-${monitor.name}`}>
      Last import: {date}
      {monitorIsStale(monitor) ? ` This import is from ${date}. Add a newer file to check again.` : ''}
    </p>
  );
}
