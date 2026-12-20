import type { Money } from '@lifeos/contracts';
import { Masked } from '../../../components/ui/masked.js';
import { availableCash, runwayMonths } from '@lifeos/core';
import { CardGrid, DataCard, EmptyLine, MinorUnits, MoneyText, MonitorChip, WorkspaceScreenFrame, type ScreenStateProps, type WorkspaceMonitor } from '../../workspace-setup/screen-state.js';

export interface StartupInvoice {
  id: string;
  amount: Money;
  dueDate: string;
  paidMinor: number;
}

export interface PayrollItem {
  id: string;
  date: string;
  amount: Money;
}

export interface VendorOffer {
  id: string;
  vendor: string;
  specification: string;
  amount: Money;
  leadTimeDays: number;
}

export interface StartupWorkspaceScreenProps extends ScreenStateProps {
  monitor: WorkspaceMonitor;
  postedBalance: Money;
  committed: readonly Money[];
  invoices: readonly StartupInvoice[];
  payroll: readonly PayrollItem[];
  runwayRows: readonly { month: string; netOutflowMinor: number }[];
  nowIso: string;
  vendors?: readonly VendorOffer[];
  onImportInvoices?: () => void;
  onImportStatement?: () => void;
  onEnterPayroll?: () => void;
  onDraftReminder?: (invoiceId: string) => void;
  onRecordDecision?: () => void;
}

function openInvoiceMinor(invoice: StartupInvoice): number {
  return invoice.amount.amountMinor - invoice.paidMinor;
}

function CashScenarioCard({ postedBalance, committed, runwayRows }: { postedBalance: Money; committed: readonly Money[]; runwayRows: readonly { month: string; netOutflowMinor: number }[] }) {
  const cash = availableCash(postedBalance, committed);
  if (!cash.ok) return <p>Currency mismatch in cash inputs.</p>;
  const averageOutflow = runwayRows.length === 0 ? 0 : runwayRows.reduce((sum, row) => sum + row.netOutflowMinor, 0) / runwayRows.length;
  const months = runwayMonths(cash.value, averageOutflow);
  return (
    <>
      <p><MinorUnits value={cash.value.amountMinor} suffix="available" /></p>
      <p>Runway: {months === null ? 'not computable' : `${Math.round(months * 10) / 10} months`}</p>
      {runwayRows.length > 0 ? <p>Period: {runwayRows[0]?.month} to {runwayRows[runwayRows.length - 1]?.month}</p> : null}
      <ul>{runwayRows.map((row) => <li key={row.month}><span>{row.month}</span>: net outflow <Masked>{row.netOutflowMinor}</Masked> minor units</li>)}</ul>
    </>
  );
}

function InvoiceQueue({ invoices, nowIso, onDraftReminder }: { invoices: readonly StartupInvoice[]; nowIso: string; onDraftReminder?: (invoiceId: string) => void }) {
  const overdue = invoices.filter((invoice) => nowIso.slice(0, 10) >= invoice.dueDate && openInvoiceMinor(invoice) > 0);
  if (overdue.length === 0) return <EmptyLine>No overdue invoices.</EmptyLine>;
  return (
    <ul>
      {overdue.map((invoice) => (
        <li key={invoice.id}>
          Invoice {invoice.id}: <Masked>{openInvoiceMinor(invoice).toLocaleString('en-US')}</Masked> minor units open since {invoice.dueDate}{' '}
          <button type="button" onClick={() => onDraftReminder?.(invoice.id)}>Draft a reminder</button>
        </li>
      ))}
    </ul>
  );
}

function VendorComparison({ vendors }: { vendors: readonly VendorOffer[] }) {
  if (vendors.length === 0) return <EmptyLine>No vendor quotes imported.</EmptyLine>;
  return (
    <ul>
      {vendors.map((vendor) => (
        <li key={vendor.id}>
          {vendor.vendor}: {vendor.specification}, <MoneyText value={vendor.amount} />, lead time {vendor.leadTimeDays} days
        </li>
      ))}
    </ul>
  );
}

export function StartupWorkspaceScreen({
  monitor,
  postedBalance,
  committed,
  invoices,
  payroll,
  runwayRows,
  nowIso,
  vendors = [],
  onImportInvoices,
  onImportStatement,
  onEnterPayroll,
  onDraftReminder,
  onRecordDecision,
  status = 'success',
  emptyText = 'Nothing is stored in Startup and founder.',
  errorText,
  onRetry,
}: StartupWorkspaceScreenProps) {
  return (
    <WorkspaceScreenFrame title="Startup and founder" status={status} emptyText={emptyText} {...(errorText !== undefined ? { errorText } : {})} {...(onRetry !== undefined ? { onRetry } : {})}>
      <p>Outstanding invoices sit under Not counted as cash. Payroll is released outside the app.</p>
      <MonitorChip monitor={monitor} />
      <button type="button" onClick={onImportInvoices}>Import issued invoices</button>{' '}
      <button type="button" onClick={onImportStatement}>Import a statement CSV</button>{' '}
      <button type="button" onClick={onEnterPayroll}>Enter payroll dates and amounts</button>
      <CardGrid>
        <DataCard title="Cash scenarios"><CashScenarioCard postedBalance={postedBalance} committed={committed} runwayRows={runwayRows} /></DataCard>
        <DataCard title="Not counted as cash"><InvoiceQueue invoices={invoices} nowIso={nowIso} {...(onDraftReminder !== undefined ? { onDraftReminder } : {})} /></DataCard>
        <DataCard title="Vendor comparison"><VendorComparison vendors={vendors} /></DataCard>
        <DataCard title="Milestone decision">
          {payroll.length === 0 ? <EmptyLine>No payroll obligations entered.</EmptyLine> : <ul>{payroll.map((item) => <li key={item.id}>{item.date}: <MoneyText value={item.amount} /></li>)}</ul>}
          <button type="button" onClick={onRecordDecision}>Record a decision</button>
        </DataCard>
      </CardGrid>
    </WorkspaceScreenFrame>
  );
}
