import { describe, expect, it } from 'vitest';
import type { LabeledMoney } from '@lifeos/contracts';
import {
  allocateCredits,
  availableCash,
  contributionTotals,
  downtimeCost,
  exposure,
  fitCheck,
  horizonComparison,
  landedCost,
  positionResult,
  receivedTotal,
  runwayMonths,
  runningCostPerDistance,
  subscriptionCost,
} from '../calc.js';
import { TEMPLATES, WORKSPACE_TEMPLATES, templateFor } from '../../templates/templates.js';
import { buildScenarios, type EngineInput } from '../../engine/engine.js';

function usd(minor: number) {
  return { amountMinor: minor, currency: 'USD' };
}

function observed(minor: number): LabeledMoney {
  return { value: usd(minor), label: 'observed' };
}

const missingL: LabeledMoney = { value: null, label: 'missing' };

describe('landed cost', () => {
  it('adds price, delivery, installation and fees, subtracts confirmed discounts', () => {
    const result = landedCost({ currency: 'USD', price: observed(64000), delivery: observed(6000), installation: observed(5000), discounts: [observed(2000)] });
    expect(result).toEqual({ kind: 'ok', amount: usd(73000) });
  });

  it('an unknown part makes the total incomplete', () => {
    const result = landedCost({ currency: 'USD', price: observed(64000), delivery: missingL, installation: missingL });
    expect(result.kind).toBe('incomplete');
    if (result.kind === 'incomplete') expect(result.missing).toEqual(['delivery', 'installation']);
  });

  it('rejects mixed currencies', () => {
    const result = landedCost({ currency: 'USD', price: observed(64000), delivery: { value: { amountMinor: 1, currency: 'EUR' }, label: 'observed' }, installation: missingL });
    expect(result.kind).toBe('currency_mismatch');
  });
});

describe('open amount', () => {
  it('5,000 due with 2,000 posted leaves 3,000 open', () => {
    const result = allocateCredits(usd(500000), [{ id: 'c1', posted: usd(200000), allocatedMinor: 200000 }]);
    expect(result.ok && result.value.open.amountMinor).toBe(300000);
  });

  it('allocations cannot exceed their entry', () => {
    const result = allocateCredits(usd(500000), [{ id: 'c1', posted: usd(100000), allocatedMinor: 150000 }]);
    expect(!result.ok && result.error).toBe('ALLOCATION_EXCEEDS_ENTRY');
  });

  it('rejects a credit in another currency', () => {
    const result = allocateCredits(usd(500000), [{ id: 'c1', posted: { amountMinor: 1, currency: 'EUR' }, allocatedMinor: 1 }]);
    expect(!result.ok && result.error).toBe('CURRENCY_MISMATCH');
  });
});

describe('available cash and runway', () => {
  it('posted balance minus committed obligations; pending income never counted (W16)', () => {
    const result = availableCash(usd(1000000), [usd(300000), usd(100000)]);
    expect(result.ok && result.value.amountMinor).toBe(600000);
  });

  it('only received contributions raise available funds', () => {
    const entries = [
      { person: 'a', promised: usd(50000), received: usd(20000) },
      { person: 'b', promised: usd(50000), received: null },
    ];
    const totals = contributionTotals(entries);
    expect(totals[1]?.receivedMinor).toBe(0);
    const received = receivedTotal(entries, 'USD');
    expect(received.ok && received.value.amountMinor).toBe(20000);
  });

  it('runway is cash over average monthly net outflow', () => {
    expect(runwayMonths(usd(600000), 200000)).toBe(3);
    expect(runwayMonths(usd(600000), 0)).toBeNull();
  });
});

describe('downtime, horizon, subscription, running cost', () => {
  it('downtime cost as low, base and high', () => {
    const cost = downtimeCost(usd(100000), { low: 1, base: 3, high: 7 });
    expect(cost.low.amountMinor).toBe(100000);
    expect(cost.base.amountMinor).toBe(300000);
    expect(cost.high.amountMinor).toBe(700000);
  });

  it('horizon comparison over one horizon', () => {
    const result = horizonComparison(usd(42000), usd(10000), usd(5000));
    expect(result.ok && result.value.amountMinor).toBe(57000);
    const mixed = horizonComparison(usd(1), { amountMinor: 1, currency: 'EUR' }, usd(1));
    expect(!mixed.ok && mixed.error).toBe('CURRENCY_MISMATCH');
  });

  it('subscription cost over periods', () => {
    expect(subscriptionCost(usd(1000), 12).amountMinor).toBe(12000);
  });

  it('running cost per unit distance', () => {
    const result = runningCostPerDistance(usd(100000), usd(50000), usd(50000), 20000);
    expect(result.ok && result.value.perUnit).toBe(10);
    expect(!runningCostPerDistance(usd(1), usd(1), usd(1), 0).ok).toBe(true);
  });
});

describe('exposure, result, fit', () => {
  it('exposure and position result', () => {
    expect(exposure(usd(25000), usd(100000))).toBe(0.25);
    expect(exposure(usd(1), usd(0))).toBeNull();
    const result = positionResult(usd(15000), usd(10000), 2, usd(500));
    expect(result.ok && result.value.amountMinor).toBe(9500);
  });

  it('an unknown measurement gives unknown_fit', () => {
    expect(fitCheck([{ space: 100, item: null, margin: 5 }])).toBe('unknown_fit');
    expect(fitCheck([{ space: 100, item: 90, margin: 5 }])).toBe('fits');
    expect(fitCheck([{ space: 100, item: 98, margin: 5 }])).toBe('does_not_fit');
  });

  it('no measurements at all give unknown_fit, never fits', () => {
    expect(fitCheck([])).toBe('unknown_fit');
  });

  it('a fractional position result is rounded once to whole minor units', () => {
    // Half a share, one cent gain per share: 0.5 cents rounds half away from zero.
    const gain = positionResult(usd(101), usd(100), 0.5, usd(0));
    expect(gain.ok && gain.value.amountMinor).toBe(1);
    const loss = positionResult(usd(100), usd(101), 0.5, usd(0));
    expect(loss.ok && loss.value.amountMinor).toBe(-1);
    const withCommission = positionResult(usd(10033), usd(10000), 0.3, usd(2));
    expect(withCommission.ok && withCommission.value.amountMinor).toBe(8);
    for (const r of [gain, loss, withCommission]) expect(r.ok && Number.isInteger(r.value.amountMinor)).toBe(true);
  });
});

describe('templates', () => {
  it('seven templates are data with fixed fields, options and end states', () => {
    expect(TEMPLATES).toHaveLength(7);
    for (const t of TEMPLATES) {
      expect(typeof t.name).toBe('string');
      expect(t.requiredFields.length).toBeGreaterThan(0);
      expect(t.options.length).toBeGreaterThan(0);
    }
    expect(templateFor('buy_or_wait').endStates).toContain('dropped');
  });

  it('the map covers all seventeen workspaces', () => {
    expect(Object.keys(WORKSPACE_TEMPLATES)).toHaveLength(17);
    expect(WORKSPACE_TEMPLATES.travel).toContain('book_or_hold');
  });

  it('a buy_or_wait case runs end to end through the shared engine (P3 exit)', () => {
    const input: EngineInput = {
      currency: 'USD',
      envelope: usd(300000),
      tightMargin: usd(22000),
      trip: [{ id: 'comp_trip', amount: usd(223000), locked: true, enabled: true, refundableUntil: null }],
      repairQuote: null,
      replacement: { price: observed(64000), delivery: observed(6000), installation: missingL, discount: missingL },
      now: '2026-12-19T00:00:00.000Z',
    };
    const scenarios = buildScenarios(input);
    const wait = scenarios.find((s) => s.optionId === 'wait');
    expect(wait?.state).toBe('fits');
    const replace = scenarios.find((s) => s.optionId === 'replace');
    expect(replace?.state).toBe('fits_tight');
    expect(replace?.remaining?.amountMinor).toBe(7000);
  });
});
