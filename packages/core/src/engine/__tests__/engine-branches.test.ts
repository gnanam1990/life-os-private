import { expect, it } from 'vitest';
import { missing, labeled } from '../../labels/labels.js';
import type { EngineInput } from '../engine.js';
import {
  asDay,
  buildScenarios,
  compareStates,
  preview,
  repairCost,
  replacementDelivered,
  stateFor,
  ruleOfThumbRatio,
  tripTotal,
} from '../engine.js';

const USD = 'USD';
const usd = (minor: number) => ({ amountMinor: minor, currency: USD });
const observed = (minor: number) => labeled(usd(minor), 'observed');

function baseInput(): EngineInput {
  return {
    currency: USD,
    envelope: usd(300000),
    tightMargin: usd(10000),
    trip: [{ id: 'comp_trip', amount: usd(223000), locked: true, enabled: true, refundableUntil: null }],
    repairQuote: { amount: usd(42000), validUntil: null },
    replacement: null,
    now: '2030-03-01',
  };
}

it('tripTotal is null for no selected components or mixed currencies', () => {
  expect(tripTotal([])).toBeNull();
  expect(
    tripTotal([
      { id: 'a', amount: usd(1), locked: false, enabled: false, refundableUntil: null },
    ]),
  ).toBeNull();
  expect(
    tripTotal([
      { id: 'a', amount: usd(1), locked: true, enabled: true, refundableUntil: null },
      { id: 'b', amount: { amountMinor: 2, currency: 'INR' }, locked: true, enabled: true, refundableUntil: null },
    ]),
  ).toBeNull();
});

it('tripTotal sums locked and enabled optional components', () => {
  expect(
    tripTotal([
      { id: 'a', amount: usd(100), locked: true, enabled: true, refundableUntil: null },
      { id: 'b', amount: usd(50), locked: false, enabled: true, refundableUntil: null },
      { id: 'c', amount: usd(25), locked: false, enabled: false, refundableUntil: null },
    ])?.amountMinor,
  ).toBe(150);
});

it('repairCost: null quote is missing; valid quote is ok; datetime validUntil compares by day', () => {
  expect(repairCost(null, '2030-03-01').kind).toBe('missing');
  expect(repairCost({ amount: usd(1), validUntil: null }, '2030-03-01').kind).toBe('ok');
  expect(repairCost({ amount: usd(1), validUntil: '2030-03-01' }, '2030-03-01T10:00:00Z').kind).toBe('ok');
  expect(repairCost({ amount: usd(1), validUntil: '2030-02-28' }, '2030-03-01').kind).toBe('stale');
});

it('replacementDelivered: all-missing is missing; price missing is incomplete; stale part is stale', () => {
  const allMissing = { price: missing(), delivery: missing(), installation: missing(), discount: missing() };
  expect(replacementDelivered(allMissing, USD).kind).toBe('missing');

  const noPrice = { price: missing(), delivery: observed(6000), installation: missing(), discount: missing() };
  expect(replacementDelivered(noPrice, USD).kind).toBe('incomplete');

  const stalePrice = {
    price: labeled(usd(64000), 'stale'),
    delivery: observed(6000),
    installation: missing(),
    discount: missing(),
  };
  expect(replacementDelivered(stalePrice, USD).kind).toBe('stale');
});

it('replacementDelivered adds installation and subtracts confirmed discounts', () => {
  const parts = {
    price: observed(64000),
    delivery: observed(6000),
    installation: observed(5000),
    discount: observed(2000),
  };
  const result = replacementDelivered(parts, USD);
  expect(result.kind).toBe('ok');
  if (result.kind === 'ok') expect(result.amount.amountMinor).toBe(73000);
});

it('replacementDelivered rejects mismatched installation or discount currency', () => {
  const inr = labeled({ amountMinor: 100, currency: 'INR' }, 'observed');
  const base = { price: observed(64000), delivery: observed(6000) };
  expect(replacementDelivered({ ...base, installation: inr, discount: missing() }, USD).kind).toBe('currency_mismatch');
  expect(replacementDelivered({ ...base, installation: missing(), discount: inr }, USD).kind).toBe('currency_mismatch');
});

it('buildScenarios with no replacement yields repair and wait only', () => {
  const scenarios = buildScenarios(baseInput());
  expect(scenarios.map((s) => s.optionId).sort()).toEqual(['repair', 'wait']);
});

it('disabled optional components produce no removal scenario', () => {
  const input = baseInput();
  input.trip = [
    ...input.trip,
    { id: 'comp_off', amount: usd(22000), locked: false, enabled: false, refundableUntil: '2030-04-01' },
  ];
  const scenarios = buildScenarios(input);
  expect(scenarios.some((s) => s.removedComponentIds.includes('comp_off'))).toBe(false);
});

it('a removal scenario recomputes free and remaining', () => {
  const input = baseInput();
  input.replacement = { price: observed(64000), delivery: observed(6000), installation: missing(), discount: missing() };
  input.trip = [
    ...input.trip,
    { id: 'comp_up', amount: usd(22000), locked: false, enabled: true, refundableUntil: '2030-04-01' },
  ];
  const scenarios = buildScenarios(input);
  const removal = scenarios.find((s) => s.removedComponentIds.includes('comp_up'));
  expect(removal?.free?.amountMinor).toBe(77000);
  expect(removal?.remaining?.amountMinor).toBe(7000);
});

it('a mixed-currency optional component is skipped in removal scenarios', () => {
  const input = baseInput();
  input.replacement = { price: observed(64000), delivery: observed(6000), installation: missing(), discount: missing() };
  input.trip = [
    ...input.trip,
    {
      id: 'comp_inr',
      amount: { amountMinor: 22000, currency: 'INR' },
      locked: false,
      enabled: true,
      refundableUntil: '2030-04-01',
    },
  ];
  const scenarios = buildScenarios(input);
  expect(scenarios.some((s) => s.removedComponentIds.includes('comp_inr'))).toBe(false);
});

it('compareStates ranks fits before fits_tight before shortfall before stale before incomplete', () => {
  expect(compareStates('fits', 'fits_tight')).toBeLessThan(0);
  expect(compareStates('fits_tight', 'shortfall')).toBeLessThan(0);
  expect(compareStates('shortfall', 'stale')).toBeLessThan(0);
  expect(compareStates('stale', 'incomplete')).toBeLessThan(0);
  expect(compareStates('fits', 'fits')).toBe(0);
});

it('a foreign-currency repair quote leaves repair out of the comparison', () => {
  const input = baseInput();
  input.repairQuote = { amount: { amountMinor: 42000, currency: 'INR' }, validUntil: null };
  const scenarios = buildScenarios(input);
  const repair = scenarios.find((s) => s.optionId === 'repair');
  expect(repair?.state).toBe('incomplete');
  expect(repair?.remaining).toBeNull();
});

it('ruleOfThumbRatio is null across currencies and for a non-positive replacement', () => {
  expect(ruleOfThumbRatio(usd(100), { amountMinor: 200, currency: 'INR' })).toBeNull();
  expect(ruleOfThumbRatio(usd(100), usd(0))).toBeNull();
  expect(ruleOfThumbRatio(usd(100), usd(-5))).toBeNull();
  expect(ruleOfThumbRatio(usd(100), usd(200))).toBe(5000);
});

it('a missing repair quote makes repair incomplete', () => {
  const input = baseInput();
  input.repairQuote = null;
  const scenarios = buildScenarios(input);
  expect(scenarios.find((s) => s.optionId === 'repair')?.state).toBe('incomplete');
});

it('stateFor at exact zero is fits_tight, at negative is shortfall', () => {
  expect(stateFor(usd(0), usd(10000))).toBe('fits_tight');
  expect(stateFor(usd(-1), usd(10000))).toBe('shortfall');
});

it('preview propagates a stale override', () => {
  const scenarios = preview(baseInput(), {
    repairQuote: { amount: usd(42000), validUntil: '2029-01-01' },
  });
  expect(scenarios.find((s) => s.optionId === 'repair')?.state).toBe('stale');
});

it('engine internals: envelope currency mismatch empties the scenario list', () => {
  const input = baseInput();
  input.trip = [
    { id: 'a', amount: { amountMinor: 100, currency: 'INR' }, locked: true, enabled: true, refundableUntil: null },
  ];
  expect(buildScenarios(input)).toEqual([]);
  expect(asDay('2030-03-01T10:00:00Z')).toBe('2030-03-01');
});

it('a missing budget leaves every remaining amount unknown, never a shortfall, and keeps the costs', () => {
  const input = { ...baseInput(), envelope: null, tightMargin: null };
  const scenarios = buildScenarios(input);
  expect(scenarios.length).toBeGreaterThan(0);
  for (const s of scenarios) {
    expect(s.remaining).toBeNull();
    expect(s.free).toBeNull();
    expect(s.state).toBe('incomplete');
  }
  expect(scenarios.find((s) => s.optionId === 'repair')?.cost).toEqual(usd(42000));
});

it('a missing budget keeps a stale cost stale', () => {
  const input = { ...baseInput(), envelope: null, tightMargin: null, repairQuote: { amount: usd(42000), validUntil: '2029-01-01' } };
  expect(buildScenarios(input).find((s) => s.optionId === 'repair')?.state).toBe('stale');
});

it('buy_or_wait with a missing budget: costs known, remaining unknown', async () => {
  const { buildPurchaseScenarios } = await import('../engine.js');
  const input = { ...baseInput(), envelope: null, tightMargin: null, replacement: { price: observed(50000), delivery: observed(0), installation: missing(), discount: missing() } };
  const scenarios = buildPurchaseScenarios(input);
  expect(scenarios.map((s) => s.state)).toEqual(['incomplete', 'incomplete', 'incomplete', 'incomplete']);
  expect(scenarios[0]?.cost).toEqual(usd(50000));
  expect(scenarios.every((s) => s.remaining === null)).toBe(true);
});

it('a missing budget leaves removal scenarios unknown too, and a budget without a tight margin is unknown', () => {
  const replacement = { price: observed(64000), delivery: observed(6000), installation: observed(0), discount: missing() };
  const trip = [{ id: 'comp_upgrade', amount: usd(22000), locked: false, enabled: true, refundableUntil: '2030-04-01' }];
  const noBudget = buildScenarios({ ...baseInput(), envelope: null, tightMargin: null, replacement, trip });
  const removal = noBudget.find((s) => s.removedComponentIds.length > 0);
  expect(removal).toMatchObject({ free: null, remaining: null, state: 'incomplete', cost: usd(70000) });
  const noMargin = buildScenarios({ ...baseInput(), tightMargin: null, replacement, trip });
  expect(noMargin.every((s) => s.remaining === null)).toBe(true);
});

it('a budget in another currency than the case gives no scenarios', () => {
  expect(buildScenarios({ ...baseInput(), envelope: { amountMinor: 300000, currency: 'EUR' } })).toEqual([]);
});
