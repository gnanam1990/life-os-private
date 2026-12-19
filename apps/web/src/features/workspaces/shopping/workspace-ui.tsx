import type { ReactNode } from 'react';
import { add, type Money } from '@lifeos/core';
import { displayMoney } from '../../../components/ui/amount.js';
import './workspace-ui.css';

export type WorkspaceScreenState = 'loading' | 'empty' | 'error' | 'ready';

export interface FileMonitor {
  name: string;
  lastImportAt: string | null;
  intervalDays: number;
  nowIso: string;
}

export interface WorkspaceScreenProps {
  title: string;
  state: WorkspaceScreenState;
  errorMessage?: string | undefined;
  emptyMessage?: string | undefined;
  actions?: ReactNode;
  children?: ReactNode;
}

export function WorkspaceScreen({ title, state, errorMessage, emptyMessage, actions, children }: WorkspaceScreenProps) {
  return (
    <section className="lo-ws" aria-label={title}>
      <header className="lo-ws-header">
        <div>
          <p className="lo-ws-kicker">Workspace</p>
          <h1>{title}</h1>
        </div>
        {actions}
      </header>
      {state === 'loading' ? <p role="status">Loading workspace…</p> : null}
      {state === 'error' ? <p role="alert">{errorMessage ?? 'The workspace could not be read.'}</p> : null}
      {state === 'empty' ? <p>{emptyMessage ?? 'This workspace is empty. Nothing is shared until a grant is accepted.'}</p> : null}
      {state === 'ready' ? children : null}
    </section>
  );
}

function importDate(value: string): string {
  return value.slice(0, 10);
}

export function monitorIsStale(monitor: FileMonitor): boolean {
  if (monitor.lastImportAt === null) return true;
  return Date.parse(monitor.nowIso) - Date.parse(monitor.lastImportAt) > monitor.intervalDays * 86_400_000;
}

export function MonitorChip({ monitor }: { monitor: FileMonitor }) {
  const stale = monitorIsStale(monitor);
  if (monitor.lastImportAt === null) {
    return (
      <p className="lo-ws-chip lo-ws-chip-stale" data-testid={`monitor-chip-${monitor.name}`}>
        No import yet. Add a file to check.
      </p>
    );
  }
  const date = importDate(monitor.lastImportAt);
  return (
    <p className={stale ? 'lo-ws-chip lo-ws-chip-stale' : 'lo-ws-chip'} data-testid={`monitor-chip-${monitor.name}`}>
      Last import: {date}
      {stale ? ` This import is from ${date}. Add a newer file to check again.` : ''}
    </p>
  );
}

export function sumMoney(values: readonly Money[], currency: string): Money | null {
  let total: Money = { amountMinor: 0, currency };
  for (const value of values) {
    const next = add(total, value);
    if (!next.ok) return null;
    total = next.value;
  }
  return total;
}

export function moneyText(value: Money | null): string {
  return value === null ? 'unknown' : displayMoney(value);
}

export function WorkspaceCard({ title, children, testId }: { title: string; children: ReactNode; testId?: string | undefined }) {
  return (
    <section className="lo-ws-card" data-testid={testId}>
      <h2>{title}</h2>
      {children}
    </section>
  );
}

export function formatDateTime(value: string): string {
  return value.includes('T') ? value : value.slice(0, 10);
}

export function isHttpsUrl(value: string): boolean {
  try {
    return new URL(value).protocol === 'https:';
  } catch {
    return false;
  }
}

export function parseMinorUnits(value: string): number | null {
  if (!/^\d+$/.test(value)) return null;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) ? parsed : null;
}
