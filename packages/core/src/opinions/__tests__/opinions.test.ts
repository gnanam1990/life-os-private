import { describe, expect, it } from 'vitest';
import { buildScenarios, type EngineInput } from '../../engine/engine.js';
import { advisorStance, challengerStance, mirrorStance, opinionRecord } from '../opinions.js';
import { buildCaseDescription, deepScanForLeaks } from '../../case-description/case-description.js';

const NOW = '2026-12-19T00:00:00.000Z';

function usd(minor: number) {
  return { amountMinor: minor, currency: 'USD' };
}

function observed(minor: number) {
  return { value: usd(minor), label: 'observed' as const };
}

function missing() {
  return { value: null, label: 'missing' as const };
}

function stale(minor: number) {
  return { value: usd(minor), label: 'stale' as const };
}

// Worked example = engine vector A (02-TDD.md §7.1).
function vectorA(): EngineInput {
  return {
    currency: 'USD',
    envelope: usd(300000),
    tightMargin: usd(22000),
    trip: [{ id: 'comp_trip', amount: usd(223000), locked: true, enabled: true, refundableUntil: null }],
    repairQuote: { amount: usd(42000), validUntil: null },
    replacement: { price: observed(64000), delivery: observed(6000), installation: missing(), discount: missing() },
    now: NOW,
  };
}

describe('advisor', () => {
  it('the worked example gives stance repair', () => {
    const scenarios = buildScenarios(vectorA());
    const result = advisorStance(scenarios, []);
    expect(result.stance).toBe('repair');
    expect(result.abstained).toBe(false);
  });

  it('a stale quote drops repair; with nothing left the stance is wait with the reason', () => {
    const input = vectorA();
    input.replacement = { price: stale(64000), delivery: stale(6000), installation: missing(), discount: missing() };
    const scenarios = buildScenarios(input);
    const dropped = advisorStance(scenarios, []);
    expect(dropped.stance).toBe('repair');

    input.repairQuote = null;
    const onlyStale = buildScenarios(input);
    const result = advisorStance(onlyStale, []);
    expect(result.stance).toBe('wait');
    expect(result.reasons.join(' ')).toContain('stale');
    // with repair missing and replacement stale there is nothing to compare:
    // the wait is an abstention, not a recommendation
    expect(result.abstained).toBe(true);
    expect(result.reasons.some((r) => r.startsWith('replace is'))).toBe(true);
  });

  it('options touching locked items are removed', () => {
    const scenarios = buildScenarios(vectorA());
    const removal = scenarios.find((s) => s.removedComponentIds.includes('comp_trip'));
    expect(removal).toBeUndefined();
    const result = advisorStance(
      scenarios.filter((s) => s.optionId !== 'repair'),
      ['comp_trip'],
    );
    expect(result.stance).toBe('replace');
  });
});

describe('challenger', () => {
  it('picks the missing delivery fee first', () => {
    const result = challengerStance({
      missing: ['delivery_fee', 'warranty'],
      expiringTerms: [],
      conflictingEvidence: [],
      ruleOfThumbGap: false,
    });
    expect(result.stance).toBe('ask_delivery_fee');
  });

  it('abstains with nothing missing and no conflict', () => {
    const result = challengerStance({
      missing: [],
      expiringTerms: [],
      conflictingEvidence: [],
      ruleOfThumbGap: false,
    });
    expect(result.abstained).toBe(true);
    // QA: it said "Not enough evidence" beside this reason. With nothing to challenge the
    // stance says so; it is not a lack of evidence.
    expect(result.stance).toBe('nothing_to_challenge');
    expect(result.reasons).toEqual(['nothing is missing and nothing conflicts']);
  });

  it('ranks expiry after missing and conflict before the rule-of-thumb gap', () => {
    const expiry = challengerStance({ missing: [], expiringTerms: ['quote_valid_until'], conflictingEvidence: ['ev1'], ruleOfThumbGap: true });
    expect(expiry.stance).toBe('check_quote_valid_until');
    const conflict = challengerStance({ missing: [], expiringTerms: [], conflictingEvidence: ['ev1'], ruleOfThumbGap: true });
    expect(conflict.stance).toBe('resolve_conflict');
    const gap = challengerStance({ missing: [], expiringTerms: [], conflictingEvidence: [], ruleOfThumbGap: true });
    expect(gap.stance).toBe('review_judgement');
  });
});

describe('mirror', () => {
  const decision = {
    type: 'repair_or_replace',
    urgencyBand: 'soon',
    priceToBudgetBand: 'small',
    choice: 'repair',
    confirmed: true,
  };

  it('abstains with insufficient history (T18)', () => {
    const result = mirrorStance([decision, decision], { type: 'repair_or_replace', urgencyBand: 'soon', priceToBudgetBand: 'small' }, 3);
    expect(result.status).toBe('insufficient_history');
    expect(result.abstained).toBe(true);
    expect(result.comparableCount).toBe(2);
  });

  it('uses real decisions once the threshold is met and returns the count (T30)', () => {
    const result = mirrorStance([decision, decision, decision], { type: 'repair_or_replace', urgencyBand: 'soon', priceToBudgetBand: 'small' }, 3);
    expect(result.status).toBe('ok');
    expect(result.stance).toBe('repair');
    expect(result.comparableCount).toBe(3);
  });

  it('ignores unconfirmed and mismatched decisions', () => {
    const other = { ...decision, urgencyBand: 'later' };
    const unconfirmed = { ...decision, confirmed: false };
    const result = mirrorStance([other, unconfirmed, other, other], { type: 'repair_or_replace', urgencyBand: 'soon', priceToBudgetBand: 'small' }, 3);
    expect(result.status).toBe('insufficient_history');
    expect(result.comparableCount).toBe(0);
  });
});

describe('case description', () => {
  it('carries no amount-like key, no number and no planted owner name', () => {
    const description = buildCaseDescription({
      caseId: `case_${'0'.repeat(26)}`,
      type: 'repair_or_replace',
      market: 'US',
      asset: { kind: 'washing machine', brand: 'brandx', model: 'X200' },
      options: [
        { id: 'repair', state: 'fits' },
        { id: 'replace', state: 'shortfall' },
      ],
      ruleOfThumb: 'replace',
      offers: [{ id: `offer_${'0'.repeat(25)}1`, source: 'amazon', match: 'exact', label: 'observed' }],
      shops: [{ id: `shop_${'0'.repeat(25)}1`, ratingBand: 'high' }],
      evidence: [{ id: `ev_${'0'.repeat(25)}1`, kind: 'review_theme', text: 'return visit often needed', untrusted: true }],
      missing: ['delivery_fee'],
      locked: ['trip_dates'],
      mirrorStatus: 'insufficient_history',
      advisorStance: 'repair',
      challengerStance: 'ask_delivery_fee',
    });
    expect(deepScanForLeaks(description)).toEqual([]);
    expect(JSON.stringify(description)).not.toContain('Gnanam');
    expect(JSON.stringify(description)).not.toContain('64000');
  });

  it('rejects currency symbols in evidence text at the boundary', () => {
    expect(() =>
      buildCaseDescription({
        caseId: `case_${'0'.repeat(26)}`,
        type: 'repair_or_replace',
        market: 'US',
        asset: { kind: 'washing machine', brand: 'b', model: 'm' },
        options: [],
        offers: [],
        shops: [],
        evidence: [{ id: `ev_${'0'.repeat(25)}1`, kind: 'manual', text: 'costs $50', untrusted: true }],
        missing: [],
        locked: [],
        mirrorStatus: 'insufficient_history',
        advisorStance: 'repair',
        challengerStance: 'abstain',
      }),
    ).toThrow();
  });
});

describe('advisor branches', () => {
  it('waits when no options exist at all', () => {
    const result = advisorStance([], []);
    expect(result.stance).toBe('wait');
    expect(result.reasons.join(' ')).toContain('no options exist');
  });

  it('waits when every remaining option touches a locked item', () => {
    const removing = {
      optionId: 'replace',
      removedComponentIds: ['comp_trip'],
      free: usd(1000),
      cost: usd(100),
      remaining: usd(900),
      state: 'fits' as const,
      withdrawnReason: null,
    };
    const result = advisorStance([removing], ['comp_trip']);
    expect(result.stance).toBe('wait');
    expect(result.reasons.join(' ')).toContain('locked item');
  });

  it('treats an unknown remaining amount as worse than any known one', () => {
    const nullRemaining = {
      optionId: 'repair',
      removedComponentIds: [],
      free: usd(1000),
      cost: usd(100),
      remaining: null,
      state: 'shortfall' as const,
      withdrawnReason: null,
    };
    const knownRemaining = { ...nullRemaining, optionId: 'replace', remaining: usd(50) };
    const result = advisorStance([nullRemaining, knownRemaining], []);
    expect(result.stance).toBe('replace');
  });

  it('notes the shortfall when even the best option is a shortfall', () => {
    const input = vectorA();
    input.envelope = usd(250000);
    const scenarios = buildScenarios(input);
    const result = advisorStance(scenarios, []);
    expect(result.stance).toBe('repair');
    if (scenarios.find((s) => s.optionId === 'repair')?.state === 'shortfall') {
      expect(result.reasons.join(' ')).toContain('shortfall');
    }
  });

  it('opinionRecord caps reasons at three', () => {
    const opinion = opinionRecord(
      { caseId: `case_${'0'.repeat(26)}`, vaultId: `vault_${'0'.repeat(26)}` },
      'advisor',
      'repair',
      ['a', 'b', 'c', 'd'],
      false,
      0,
    );
    expect(opinion.reasons).toEqual(['a', 'b', 'c']);
    expect(opinion.evidenceIds).toEqual([]);
  });
});
