import { describe, expect, it } from 'vitest';
import { rankableAgainst, rankOffers, shoppingClosure } from '../workspaces/shopping/service.js';
import { closeRenewalCase, findRecurring, inactivityProvenBySilence, openRenewalCase } from '../workspaces/subscriptions/service.js';
import { closeObligation, needsReview, reconcile, replyArrived, type Obligation } from '../workspaces/finance/service.js';
import { availableFunds, contributionClosed, promisedTotal, visibleEntries, type Contribution } from '../workspaces/family/service.js';
import { cancellationCost, quoteUsable, repriceable, travelClosure, type BookingComponent } from '../workspaces/travel/service.js';

const NOW = '2026-12-19T00:00:00.000Z';

function usd(minor: number) {
  return { amountMinor: minor, currency: 'USD' };
}

describe('shopping', () => {
  const ref = { id: 'o0', modelNumber: 'X200', condition: 'new', warrantyMonths: 12, price: usd(64000), delivered: usd(70000) };

  it('ranking requires same model, condition, warranty, currency and fees', () => {
    expect(rankableAgainst(ref, { ...ref, id: 'o1' }).rankable).toBe(true);
    expect(rankableAgainst(ref, { ...ref, id: 'o1', modelNumber: 'X201' })).toEqual({ rankable: false, reason: 'different model' });
    expect(rankableAgainst(ref, { ...ref, id: 'o1', condition: 'used' })).toEqual({ rankable: false, reason: 'different condition' });
    expect(rankableAgainst(ref, { ...ref, id: 'o1', warrantyMonths: 6 })).toEqual({ rankable: false, reason: 'different warranty' });
    expect(rankableAgainst(ref, { ...ref, id: 'o1', price: { amountMinor: 1, currency: 'EUR' } })).toEqual({ rankable: false, reason: 'different currency' });
    expect(rankableAgainst(ref, { ...ref, id: 'o1', delivered: null })).toEqual({ rankable: false, reason: 'delivered price unknown' });
  });

  it('ranks by delivered price and closes on confirmation or drop', () => {
    const ranked = rankOffers(ref, [
      { ...ref, id: 'expensive', delivered: usd(80000) },
      { ...ref, id: 'cheap', delivered: usd(65000) },
      { ...ref, id: 'other-model', modelNumber: 'X201' },
    ]);
    expect(ranked.map((r) => r.id)).toEqual(['cheap', 'expensive']);
    expect(shoppingClosure(true, false)).toBe('closed');
    expect(shoppingClosure(false, true)).toBe('closed');
    expect(shoppingClosure(false, false)).toBe('open');
  });
});

describe('subscriptions', () => {
  it('P4 exit: a renewal found in an imported statement opens a case, and an attached confirmation closes it', () => {
    const rows = [
      { date: '2026-10-19', description: 'Streamly', amountMinor: 1299 },
      { date: '2026-11-19', description: 'Streamly', amountMinor: 1299 },
      { date: '2026-11-20', description: 'Grocery', amountMinor: 5000 },
    ];
    const recurring = findRecurring(rows);
    expect(recurring).toHaveLength(1);
    expect(recurring[0]?.merchant).toBe('streamly');
    const opened = openRenewalCase(recurring[0] as never, '2026-12-19');
    expect(opened.state).toBe('open');
    const closed = closeRenewalCase(opened, 'ev_confirm_1');
    expect(closed.state).toBe('closed');
    expect(closed.closureEvidence).toBe('ev_confirm_1');
  });

  it('email silence cannot prove inactivity', () => {
    expect(inactivityProvenBySilence()).toBe(false);
  });
});

describe('finance', () => {
  const obligation: Obligation = {
    id: 'ob1',
    due: usd(500000),
    counterparty: 'Employer',
    expectedDate: '2026-12-10T00:00:00.000Z',
    state: 'open',
    closure: null,
  };
  const postedCredit = {
    id: 'e1',
    amount: usd(200000),
    state: 'posted' as const,
    direction: 'credit' as const,
    providerReference: null,
    merchant: 'Employer',
    at: '2026-12-10T01:00:00.000Z',
    accountId: 'acct1',
    transferPairId: null,
    hasReceipt: true,
  };

  it('W04: a 2,000 credit against 5,000 due leaves exactly 3,000 open', () => {
    const result = reconcile(obligation, [postedCredit], []);
    expect(result.verdicts[0]?.verdict).toBe('match');
    expect(result.openMinor).toBe(300000);
    expect(result.newAllocations).toHaveLength(1);
  });

  it('W22: a repeated bank row cannot be allocated twice', () => {
    const first = reconcile(obligation, [postedCredit], []);
    const again = reconcile(obligation, [postedCredit], [...first.newAllocations]);
    expect(again.newAllocations).toHaveLength(0);
    expect(again.openMinor).toBe(300000);
  });

  it('an over-large or unreceipted credit goes to review and never closes the case', () => {
    const similar = { ...postedCredit, amount: usd(600000) };
    const result = reconcile(obligation, [similar], []);
    expect(result.verdicts[0]?.verdict).toBe('candidate');
    expect(needsReview('candidate')).toBe(true);
    const closed = closeObligation(obligation, { matchedAmount: true, providerConfirmed: false, ownerConfirmed: false });
    expect(closed.state).toBe('open');
  });

  it('W05: a reply after a queued follow-up pauses the draft', () => {
    const followUp = { obligationId: 'ob1', state: 'queued' as const };
    expect(replyArrived(followUp).state).toBe('paused');
  });

  it('closure states are verified, owner_reported, denied, withdrawn or unresolved', () => {
    expect(closeObligation(obligation, { matchedAmount: true, providerConfirmed: true, ownerConfirmed: false }).closure).toBe('verified');
    expect(closeObligation(obligation, { matchedAmount: true, providerConfirmed: false, ownerConfirmed: true }).closure).toBe('owner_reported');
    expect(closeObligation(obligation, { matchedAmount: false, providerConfirmed: false, ownerConfirmed: false, denied: true }).closure).toBe('denied');
    expect(closeObligation(obligation, { matchedAmount: false, providerConfirmed: false, ownerConfirmed: false, withdrawn: true }).closure).toBe('withdrawn');
  });
});

describe('family', () => {
  const contributions: Contribution[] = [
    { member: 'a', promised: usd(50000), received: usd(20000), matchedStatementRowId: null },
    { member: 'b', promised: usd(50000), received: null, matchedStatementRowId: null },
  ];

  it('W16: promised contributions never raise available funds', () => {
    expect(availableFunds(contributions, 'USD').amountMinor).toBe(20000);
    expect(promisedTotal(contributions, 'USD').amountMinor).toBe(100000);
  });

  it('W12: a contribution closes when matched to a statement row or owner-confirmed', () => {
    expect(contributionClosed(contributions[0] as Contribution, false)).toBe(false);
    expect(contributionClosed({ ...contributions[0]!, matchedStatementRowId: 'row1' }, false)).toBe(true);
    expect(contributionClosed(contributions[0] as Contribution, true)).toBe(true);
  });

  it('visibility by role: a viewer without view_amounts sees no amounts', () => {
    const entries = [{ id: 'w1', member: 'a', item: 'bike', targetPrice: usd(99900) }];
    const owner = { id: `prof_${'0'.repeat(25)}1`, displayName: 'o', role: 'owner' as const, isChild: false };
    const nobody = { id: `prof_${'0'.repeat(25)}2`, displayName: 'n', role: 'auditor' as const, isChild: false };
    expect(visibleEntries(entries, owner)[0]?.targetPrice?.amountMinor).toBe(99900);
    expect(visibleEntries(entries, nobody)[0]?.targetPrice).toBeNull();
  });
});

describe('travel', () => {
  const component: BookingComponent = {
    id: 'c1',
    name: 'flight',
    amount: usd(100000),
    locked: false,
    confirmed: false,
    refundableUntil: '2026-12-25',
  };

  it('a locked booking is never repriced', () => {
    expect(!repriceable({ ...component, locked: true }, NOW).ok).toBe(true);
    expect(repriceable({ ...component, locked: true }, NOW)).toEqual({ ok: false, error: 'LOCKED' });
    expect(repriceable(component, NOW)).toEqual({ ok: true, value: true });
    expect(repriceable({ ...component, confirmed: true }, NOW)).toEqual({ ok: false, error: 'CONFIRMED' });
    expect(repriceable(component, '2027-01-01T00:00:00.000Z')).toEqual({ ok: false, error: 'PAST_REFUND' });
  });

  it('cancellation cost and quote validity', () => {
    expect(cancellationCost(component, NOW)?.amountMinor).toBe(0);
    expect(cancellationCost(component, '2027-01-01T00:00:00.000Z')?.amountMinor).toBe(100000);
    expect(cancellationCost({ ...component, refundableUntil: null }, NOW)?.amountMinor).toBe(100000);
    expect(quoteUsable('2026-12-20T00:00:00.000Z', NOW)).toBe(true);
    expect(quoteUsable('2026-12-18T00:00:00.000Z', NOW)).toBe(false);
    expect(quoteUsable(null, NOW)).toBe(true);
  });

  it('closes when confirmation documents are attached', () => {
    expect(travelClosure(true)).toBe('closed');
    expect(travelClosure(false)).toBe('open');
  });
});
