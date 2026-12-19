import type { ReactNode } from 'react';
import type { Money } from '@lifeos/contracts';
import { displayMoney } from '../../components/ui/amount.js';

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

const frameStyle = {
  display: 'grid',
  gap: '1rem',
  justifyItems: 'start',
  maxWidth: '100%',
} as const;

export function WorkspaceScreenFrame({
  title,
  status = 'success',
  emptyText = 'Nothing here yet.',
  errorText = 'Could not load this screen. Your data is still on this device.',
  loadingText = 'Loading',
  onRetry,
  children,
}: WorkspaceScreenFrameProps) {
  return (
    <section aria-label={title} style={frameStyle}>
      <a href="#workspace-content">Skip to content</a>
      <div id="workspace-content" tabIndex={-1} style={{ display: 'grid', gap: '1rem', justifyItems: 'start', width: '100%', maxWidth: '100%' }}>
        <h1>{title}</h1>
        {status === 'loading' ? (
          <div aria-busy="true" data-testid="screen-loading">
            <span>{loadingText}</span>
            <div aria-hidden="true" style={{ minHeight: '4rem', border: '1px solid currentColor', borderRadius: '0.75rem', opacity: 0.35 }} />
          </div>
        ) : null}
        {status === 'error' ? (
          <div role="alert">
            <p>{errorText}</p>
            <button type="button" onClick={onRetry}>
              Try again
            </button>
          </div>
        ) : null}
        {status === 'empty' ? <p>{emptyText}</p> : null}
        {status === 'success' ? children : null}
      </div>
    </section>
  );
}

export function CardGrid({ children }: { children: ReactNode }) {
  return (
    <div
      style={{
        display: 'grid',
        gap: '1rem',
        gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 18rem), 1fr))',
        width: '100%',
        maxWidth: '100%',
      }}
    >
      {children}
    </div>
  );
}

export function DataCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title} style={{ border: '1px solid currentColor', borderRadius: '0.75rem', padding: '1rem', maxWidth: '100%' }}>
      <h2>{title}</h2>
      {children}
    </section>
  );
}

export function EmptyLine({ children }: { children: ReactNode }) {
  return <p data-testid="empty-line">{children}</p>;
}

export function MoneyText({ value }: { value: Money }) {
  return <span>{displayMoney(value)}</span>;
}

export function MinorUnits({ value, suffix }: { value: number; suffix: string }) {
  return (
    <span>
      {value.toLocaleString('en-US')} minor units {suffix}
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
