import { describe, expect, it } from 'vitest';
import {
  allocate,
  canClose,
  canonicalMerchant,
  countsTowardCash,
  matchEntry,
  onReply,
  postedTotals,
  type LedgerEntry,
} from '../ledger.js';

function usd(minor: number) {
  return { amountMinor: minor, currency: 'USD' };
}

function entry(overrides: Partial<LedgerEntry> = {}): LedgerEntry {
  return {
    id: 'e1',
    amount: usd(200000),
    state: 'posted',
    direction: 'credit',
    providerReference: null,
    merchant: 'Acme Payroll',
    at: '2026-12-10T00:00:00.000Z',
    accountId: 'acct1',
    transferPairId: null,
    hasReceipt: true,
    ...overrides,
  };
}

describe('W04: allocation', () => {
  it('5,000 due with a 2,000 credit leaves exactly 3,000 open; a repeated row cannot allocate twice', () => {
    const result = allocate({ id: 'ob1', due: usd(500000) }, [entry()], []);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.openMinor).toBe(300000);
    expect(result.value.allocations).toHaveLength(1);
    const again = allocate({ id: 'ob1', due: usd(500000) }, [entry()], result.value.allocations);
    expect(!again.ok && again.error).toBe('CREDIT_REUSED');
  });

  it('partial credits allocate only up to what is open', () => {
    const credits = [entry({ id: 'c1', amount: usd(400000) }), entry({ id: 'c2', amount: usd(400000) })];
    const result = allocate({ id: 'ob1', due: usd(500000) }, credits, []);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.allocations[0]?.amountMinor).toBe(400000);
    expect(result.value.allocations[1]?.amountMinor).toBe(100000);
    expect(result.value.openMinor).toBe(0);
  });

  it('stops allocating once the obligation is fully covered', () => {
    const credits = [entry({ id: 'c1', amount: usd(600000) }), entry({ id: 'c2', amount: usd(100000) })];
    const result = allocate({ id: 'ob1', due: usd(500000) }, credits, []);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.allocations).toHaveLength(1);
    expect(result.value.openMinor).toBe(0);
  });

  it('rejects mixed currencies and ignores non-posted or debit entries', () => {
    expect(!allocate({ id: 'ob1', due: usd(1) }, [entry({ amount: { amountMinor: 1, currency: 'EUR' } })], []).ok).toBe(true);
    const result = allocate({ id: 'ob1', due: usd(500000) }, [entry({ state: 'pending' }), entry({ direction: 'debit' })], []);
    expect(result.ok && result.value.allocations).toHaveLength(0);
    expect(result.ok && result.value.openMinor).toBe(500000);
  });
});

describe('posted totals and transfers', () => {
  it('only posted counts; a transfer between own accounts is never counted twice', () => {
    const entries = [
      entry({ id: 'in', amount: usd(100000), direction: 'credit' }),
      entry({ id: 'out', amount: usd(30000), direction: 'debit' }),
      entry({ id: 'pend', state: 'pending' }),
      entry({ id: 'rev', state: 'reversed' }),
      entry({ id: 'ref', state: 'refunded' }),
      entry({ id: 't1', direction: 'debit', amount: usd(50000), transferPairId: 'tp1', accountId: 'acct1' }),
      entry({ id: 't2', direction: 'credit', amount: usd(50000), transferPairId: 'tp1', accountId: 'acct2' }),
    ];
    const totals = postedTotals(entries, 'USD');
    expect(totals.ok).toBe(true);
    if (!totals.ok) return;
    expect(totals.value.inflow.amountMinor).toBe(100000);
    expect(totals.value.outflow.amountMinor).toBe(30000);
    expect(countsTowardCash(entry({ transferPairId: 'tp1' }))).toBe(false);
  });

  it('rejects mixed currencies', () => {
    const totals = postedTotals([entry({ amount: { amountMinor: 1, currency: 'EUR' } })], 'USD');
    expect(!totals.ok && totals.error).toBe('CURRENCY_MISMATCH');
  });
});

describe('W16 and W05', () => {
  it('a promised contribution does not raise available cash', () => {
    // pending entries never count toward cash
    const totals = postedTotals([entry({ state: 'pending', direction: 'credit', amount: usd(999999) })], 'USD');
    expect(totals.ok && totals.value.inflow.amountMinor).toBe(0);
  });

  it('a reply after a queued follow-up pauses the draft', () => {
    const queued = { obligationId: 'ob1', state: 'queued' as const };
    expect(onReply(queued).state).toBe('paused');
    expect(onReply(onReply(queued)).state).toBe('paused');
    expect(onReply({ obligationId: 'ob1', state: 'sent' }).state).toBe('paused');
  });
});

describe('matching', () => {
  const query = { amount: usd(200000), providerReference: 'ref-9', at: '2026-12-10T12:00:00.000Z', hasReceipt: true };

  it('provider reference wins outright', () => {
    expect(matchEntry(entry({ providerReference: 'ref-9', amount: usd(1) }), query)).toBe('match');
  });

  it('exact amount + currency + inside the window + receipt is a match', () => {
    expect(matchEntry(entry({ providerReference: null }), query)).toBe('match');
  });

  it('a similar charge is a candidate, never a match', () => {
    expect(matchEntry(entry({ amount: usd(190000) }), { ...query, providerReference: null })).toBe('candidate');
    expect(matchEntry(entry({ amount: usd(100000) }), { ...query, providerReference: null })).toBe('no_match');
  });

  it('outside the time window or without receipts is a candidate', () => {
    expect(matchEntry(entry({ at: '2026-12-20T00:00:00.000Z' }), { ...query, providerReference: null })).toBe('candidate');
    expect(matchEntry(entry({ hasReceipt: false }), { ...query, providerReference: null })).toBe('candidate');
  });

  it('non-posted and foreign-currency entries never match', () => {
    expect(matchEntry(entry({ state: 'reversed', providerReference: 'ref-9' }), query)).toBe('no_match');
    expect(matchEntry(entry({ amount: { amountMinor: 200000, currency: 'EUR' } }), { ...query, providerReference: null })).toBe('no_match');
  });
});

describe('closure and aliases', () => {
  it('a matching amount alone cannot close a case', () => {
    expect(canClose({ matchedAmount: true, providerConfirmed: false, ownerConfirmed: false })).toBeNull();
    expect(canClose({ matchedAmount: true, providerConfirmed: true, ownerConfirmed: false })).toBe('verified');
    expect(canClose({ matchedAmount: true, providerConfirmed: false, ownerConfirmed: true })).toBe('owner_reported');
    expect(canClose({ matchedAmount: false, providerConfirmed: true, ownerConfirmed: true })).toBeNull();
  });

  it('merchant aliases keep where each alias came from', () => {
    const aliases = [{ alias: 'acme payroll inc', canonical: 'Acme Payroll', source: 'import' as const }];
    const hit = canonicalMerchant('ACME PAYROLL INC', aliases);
    expect(hit.canonical).toBe('Acme Payroll');
    expect(hit.matchedAlias?.source).toBe('import');
    const miss = canonicalMerchant('Other Shop', aliases);
    expect(miss.canonical).toBe('Other Shop');
    expect(miss.matchedAlias).toBeNull();
  });
});
