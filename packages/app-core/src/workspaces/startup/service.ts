import type { Money } from '@lifeos/contracts';

// Startup and founder (plan §21 #8): receivables, cash scenarios, runway with
// the period and its rows. Outstanding invoices are not cash. No invented
// revenue. Payroll release stays outside the app.

export interface IssuedInvoice {
  id: string;
  amount: Money;
  dueDate: string;
  paidMinor: number;
}

export function overdueInvoices(invoices: readonly IssuedInvoice[], nowIso: string): readonly IssuedInvoice[] {
  return invoices.filter((i) => nowIso.slice(0, 10) >= i.dueDate && i.paidMinor < i.amount.amountMinor);
}

// Outstanding invoices are never counted as cash.
export function cashPosition(postedBalance: Money, invoices: readonly IssuedInvoice[]): Money {
  void invoices;
  return postedBalance;
}

export interface RunwayReport {
  months: number | null;
  periodStart: string;
  periodEnd: string;
  rows: readonly { month: string; netOutflowMinor: number }[];
}

export function runwayReport(cash: Money, periodStart: string, periodEnd: string, rows: readonly { month: string; netOutflowMinor: number }[]): RunwayReport {
  const avg = rows.length === 0 ? 0 : rows.reduce((s, r) => s + r.netOutflowMinor, 0) / rows.length;
  return { months: avg <= 0 ? null : cash.amountMinor / avg, periodStart, periodEnd, rows };
}

export function startupClosure(settlementMatched: boolean): 'open' | 'closed' {
  return settlementMatched ? 'closed' : 'open';
}
