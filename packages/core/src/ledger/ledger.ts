import type { Money, Result } from '@lifeos/contracts';

// Ledger entries keep pending, posted, reversed and refunded apart.
// Only posted counts.

export type EntryState = 'pending' | 'posted' | 'reversed' | 'refunded';

export interface LedgerEntry {
  id: string;
  amount: Money;
  state: EntryState;
  direction: 'debit' | 'credit';
  providerReference: string | null;
  merchant: string;
  at: string;
  accountId: string;
  transferPairId: string | null;
  hasReceipt: boolean;
}

export function countsTowardCash(entry: LedgerEntry): boolean {
  return entry.state === 'posted' && entry.transferPairId === null;
}

// A transfer between the owner's own accounts is never counted twice: both
// legs carry the same transfer pair id and neither counts.
export function postedTotals(entries: readonly LedgerEntry[], currency: string): Result<{ inflow: Money; outflow: Money }, 'CURRENCY_MISMATCH'> {
  let inflow = 0;
  let outflow = 0;
  for (const entry of entries) {
    if (!countsTowardCash(entry)) continue;
    if (entry.amount.currency !== currency) return { ok: false, error: 'CURRENCY_MISMATCH' };
    if (entry.direction === 'credit') inflow += entry.amount.amountMinor;
    else outflow += entry.amount.amountMinor;
  }
  return { ok: true, value: { inflow: { amountMinor: inflow, currency }, outflow: { amountMinor: outflow, currency } } };
}

// Allocations: each credit is allocated once and never beyond its entry.
export interface Allocation {
  creditEntryId: string;
  obligationId: string;
  amountMinor: number;
}

export function allocate(
  obligation: { id: string; due: Money },
  credits: readonly LedgerEntry[],
  existing: readonly Allocation[],
): Result<{ allocations: readonly Allocation[]; openMinor: number }, 'CURRENCY_MISMATCH' | 'CREDIT_REUSED'> {
  if (credits.some((c) => c.amount.currency !== obligation.due.currency)) return { ok: false, error: 'CURRENCY_MISMATCH' };
  const used = new Set(existing.map((a) => a.creditEntryId));
  const alreadyOnObligation = existing
    .filter((a) => a.obligationId === obligation.id)
    .reduce((sum, a) => sum + a.amountMinor, 0);
  let open = obligation.due.amountMinor - alreadyOnObligation;
  const next: Allocation[] = [];
  for (const credit of credits) {
    if (credit.state !== 'posted' || credit.direction !== 'credit') continue;
    if (used.has(credit.id)) return { ok: false, error: 'CREDIT_REUSED' };
    if (open <= 0) break;
    // min() guarantees the allocation never exceeds the credit entry.
    const amount = Math.min(credit.amount.amountMinor, open);
    next.push({ creditEntryId: credit.id, obligationId: obligation.id, amountMinor: amount });
    // A credit allocated in this batch is spent: a repeated copy in the same
    // batch is rejected instead of reducing the balance twice.
    used.add(credit.id);
    open -= amount;
  }
  return { ok: true, value: { allocations: next, openMinor: open } };
}

// Matching order: provider reference first, then amount + currency + time
// window + receipt. A similar charge is a candidate, never a match.
export type MatchVerdict = 'match' | 'candidate' | 'no_match';

export interface MatchQuery {
  amount: Money;
  providerReference: string | null;
  at: string;
  hasReceipt: boolean;
}

const TIME_WINDOW_MS = 72 * 3_600_000;

export function matchEntry(entry: LedgerEntry, query: MatchQuery): MatchVerdict {
  if (entry.state !== 'posted') return 'no_match';
  if (query.providerReference !== null && entry.providerReference === query.providerReference) return 'match';
  if (entry.amount.currency !== query.amount.currency) return 'no_match';
  if (entry.amount.amountMinor !== query.amount.amountMinor) {
    // A similar charge (same currency, within ten percent) is a candidate.
    const diff = Math.abs(entry.amount.amountMinor - query.amount.amountMinor);
    if (query.amount.amountMinor > 0 && diff / query.amount.amountMinor <= 0.1) return 'candidate';
    return 'no_match';
  }
  if (Math.abs(Date.parse(entry.at) - Date.parse(query.at)) > TIME_WINDOW_MS) return 'candidate';
  if (!entry.hasReceipt || !query.hasReceipt) return 'candidate';
  return 'match';
}

// Merchant alias clean-up that keeps where each alias came from.
export interface MerchantAlias {
  alias: string;
  canonical: string;
  source: 'owner' | 'import' | 'rule';
}

export function canonicalMerchant(raw: string, aliases: readonly MerchantAlias[]): { canonical: string; matchedAlias: MerchantAlias | null } {
  const normalized = raw.trim().toLowerCase();
  for (const alias of aliases) {
    if (alias.alias.toLowerCase() === normalized) return { canonical: alias.canonical, matchedAlias: alias };
  }
  return { canonical: raw.trim(), matchedAlias: null };
}

// Closure states. A matching amount alone cannot close a case.
export type ClosureState = 'verified' | 'owner_reported' | 'denied' | 'withdrawn' | 'unresolved';

export function canClose(state: { matchedAmount: boolean; providerConfirmed: boolean; ownerConfirmed: boolean }): ClosureState | null {
  if (state.providerConfirmed && state.matchedAmount) return 'verified';
  if (state.ownerConfirmed && state.matchedAmount) return 'owner_reported';
  return null;
}

// One follow-up per obligation, paused on any reply.
export interface FollowUp {
  obligationId: string;
  state: 'queued' | 'sent' | 'paused';
}

export function onReply(followUp: FollowUp): FollowUp {
  if (followUp.state === 'paused') return followUp;
  return { ...followUp, state: 'paused' };
}
