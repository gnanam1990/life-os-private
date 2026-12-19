import type { Money, Result } from '@lifeos/contracts';

// Events and long-term plans (plan §21 #16): milestones, vendor quotes,
// capacity, dependencies. Estimates and contracts are tracked separately.
// Locked commitments are preserved.

export interface VendorQuote {
  vendor: string;
  amount: Money;
  validUntil: string | null;
  isContract: boolean;
}

export function quoteExpired(quote: VendorQuote, nowIso: string): boolean {
  return quote.validUntil !== null && nowIso > quote.validUntil;
}

// A signed contract replaces the estimate.
export function eventsClosure(signedContractAttached: boolean): 'open' | 'closed' {
  return signedContractAttached ? 'closed' : 'open';
}

export function budgetRemaining(budget: Money, contracted: readonly Money[]): Result<Money, 'CURRENCY_MISMATCH'> {
  let remaining = budget.amountMinor;
  for (const c of contracted) {
    if (c.currency !== budget.currency) return { ok: false, error: 'CURRENCY_MISMATCH' };
    remaining -= c.amountMinor;
  }
  return { ok: true, value: { amountMinor: remaining, currency: budget.currency } };
}

