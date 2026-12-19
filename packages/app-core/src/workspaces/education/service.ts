import type { Money } from '@lifeos/contracts';

// Education (plan §21 #15): fee against a funding plan, course comparison.
// Confirm dates with the source. Student records stay private.

export interface FundingPlan {
  target: Money;
  saved: Money;
}

export function fundingGap(plan: FundingPlan): Money {
  return { amountMinor: plan.target.amountMinor - plan.saved.amountMinor, currency: plan.target.currency };
}

export function feeDue(dueDate: string, nowIso: string): boolean {
  return nowIso.slice(0, 10) >= dueDate;
}

export function educationClosure(feeReceiptAttached: boolean): 'open' | 'closed' {
  return feeReceiptAttached ? 'closed' : 'open';
}
