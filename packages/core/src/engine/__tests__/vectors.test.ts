import { describe, expect, it } from 'vitest';
import { missing, labeled } from '../../labels/labels.js';
import type { EngineInput, ReplacementInput } from '../engine.js';
import { buildScenarios, preview, repairCost, replacementDelivered, ruleOfThumbRatio, undo, watchMet } from '../engine.js';

const USD = 'USD';
const NOW = '2030-03-01';

function usd(minor: number) {
  return { amountMinor: minor, currency: USD };
}

function observed(minor: number) {
  return labeled(usd(minor), 'observed', '2030-03-01T09:00:00Z');
}

// Engine vector A (plan section 08): envelope 3,000.00; trip 2,230.00 locked + 220.00 optional;
// repair 420.00; replace 640.00 + 60.00 delivery.
function vectorA(): EngineInput {
  return {
    currency: USD,
    envelope: usd(300000),
    tightMargin: usd(10000),
    trip: [
      { id: 'comp_trip', amount: usd(223000), locked: true, enabled: true, refundableUntil: null },
      { id: 'comp_upgrade', amount: usd(22000), locked: false, enabled: true, refundableUntil: '2030-04-01' },
    ],
    repairQuote: { amount: usd(42000), validUntil: '2030-03-15' },
    replacement: {
      price: observed(64000),
      delivery: observed(6000),
      installation: missing(),
      discount: missing(),
    },
    now: NOW,
  };
}

function byOption(scenarios: ReturnType<typeof buildScenarios>, optionId: string, removed: readonly string[] = []) {
  return scenarios.find(
    (s) => s.optionId === optionId && s.removedComponentIds.join(',') === removed.join(','),
  );
}

it('vector A: free is 550.00; repair fits with 130.00; replace shortfall at -150.00; without the upgrade fits_tight at 70.00; ratio 6000bp', () => {
  const scenarios = buildScenarios(vectorA());

  const repair = byOption(scenarios, 'repair');
  expect(repair?.remaining?.amountMinor).toBe(13000);
  expect(repair?.state).toBe('fits');

  const replace = byOption(scenarios, 'replace');
  expect(replace?.remaining?.amountMinor).toBe(-15000);
  expect(replace?.state).toBe('shortfall');

  const replaceNoUpgrade = byOption(scenarios, 'replace', ['comp_upgrade']);
  expect(replaceNoUpgrade?.remaining?.amountMinor).toBe(7000);
  expect(replaceNoUpgrade?.state).toBe('fits_tight');

  expect(ruleOfThumbRatio(usd(42000), usd(70000))).toBe(6000);
});

it('vector B: repair 10,000.00; replace -6,500.00; without the optional part 500.00', () => {
  const input: EngineInput = {
    currency: USD,
    envelope: usd(10000000),
    tightMargin: usd(10000),
    trip: [
      { id: 'comp_trip', amount: usd(7500000), locked: true, enabled: true, refundableUntil: null },
      { id: 'comp_opt', amount: usd(700000), locked: false, enabled: true, refundableUntil: '2030-04-01' },
    ],
    repairQuote: { amount: usd(800000), validUntil: '2030-03-15' },
    replacement: {
      price: observed(2450000),
      delivery: observed(0),
      installation: missing(),
      discount: missing(),
    },
    now: NOW,
  };
  const scenarios = buildScenarios(input);
  expect(byOption(scenarios, 'repair')?.remaining?.amountMinor).toBe(1000000);
  expect(byOption(scenarios, 'replace')?.remaining?.amountMinor).toBe(-650000);
  expect(byOption(scenarios, 'replace', ['comp_opt'])?.remaining?.amountMinor).toBe(50000);
});

it('vector C: delivery missing makes replace incomplete and unranked', () => {
  const input = vectorA();
  const replacement: ReplacementInput = {
    price: observed(64000),
    delivery: missing(),
    installation: missing(),
    discount: missing(),
  };
  const scenarios = buildScenarios({ ...input, replacement });
  const replace = byOption(scenarios, 'replace');
  expect(replace?.state).toBe('incomplete');
  expect(replace?.remaining).toBeNull();
});

it('vector D: expired refund withdraws the removal scenario with a reason', () => {
  const input = vectorA();
  const trip = input.trip.map((c) =>
    c.id === 'comp_upgrade' ? { ...c, refundableUntil: '2030-02-01' } : c,
  );
  const scenarios = buildScenarios({ ...input, trip });
  const withdrawn = byOption(scenarios, 'replace', ['comp_upgrade']);
  expect(withdrawn?.withdrawnReason).toBe('refund_expired');
});

it('vector E: expired repair quote makes repair stale', () => {
  const input = vectorA();
  input.repairQuote = { amount: usd(42000), validUntil: '2030-02-15' };
  const scenarios = buildScenarios(input);
  expect(byOption(scenarios, 'repair')?.state).toBe('stale');
  expect(repairCost(input.repairQuote, NOW).kind).toBe('stale');
});

it('vector F: a foreign-currency replacement yields no usable result', () => {
  const input = vectorA();
  const replacement: ReplacementInput = {
    price: labeled({ amountMinor: 64000, currency: 'INR' }, 'observed'),
    delivery: observed(6000),
    installation: missing(),
    discount: missing(),
  };
  const scenarios = buildScenarios({ ...input, replacement });
  const replace = byOption(scenarios, 'replace');
  expect(replace?.state).toBe('incomplete');
  expect(replace?.remaining).toBeNull();
  expect(replacementDelivered(replacement, USD).kind).toBe('currency_mismatch');
});

it('watch met requires delivered at or under target, exact model, wanted condition, in stock', () => {
  const base = {
    delivered: usd(70000),
    target: usd(70000),
    modelExact: true,
    conditionMatch: true,
    inStock: true,
  };
  expect(watchMet(base)).toBe(true);
  expect(watchMet({ ...base, delivered: usd(70001) })).toBe(false);
  expect(watchMet({ ...base, modelExact: false })).toBe(false);
  expect(watchMet({ ...base, conditionMatch: false })).toBe(false);
  expect(watchMet({ ...base, inStock: false })).toBe(false);
  expect(watchMet({ ...base, target: { amountMinor: 70000, currency: 'INR' } })).toBe(false);
});

it('wait costs nothing and fits when free is above margin', () => {
  const scenarios = buildScenarios(vectorA());
  const wait = byOption(scenarios, 'wait');
  expect(wait?.cost?.amountMinor).toBe(0);
  expect(wait?.remaining?.amountMinor).toBe(55000);
  expect(wait?.state).toBe('fits');
});

it('preview applies overrides without mutating the input', () => {
  const input = vectorA();
  const originalEnvelope = input.envelope?.amountMinor;
  const scenarios = preview(input, { envelope: usd(310000) });
  expect(input.envelope?.amountMinor).toBe(originalEnvelope);
  expect(byOption(scenarios, 'repair')?.remaining?.amountMinor).toBe(23000);
});

it('undo returns exactly the saved plan', () => {
  const plan = buildScenarios(vectorA());
  const copy = undo(plan);
  expect(copy).toEqual(plan);
  expect(copy).not.toBe(plan);
});

it('mixed currencies in selected components yield no scenario rather than a free trip', () => {
  const input = vectorA();
  input.trip = [
    { id: 'comp_trip', amount: usd(223000), locked: true, enabled: true, refundableUntil: null },
    { id: 'comp_inr', amount: { amountMinor: 22000, currency: 'INR' }, locked: true, enabled: true, refundableUntil: null },
  ];
  expect(buildScenarios(input)).toEqual([]);
});

it('a refund or quote expired earlier today does not count', () => {
  const input = vectorA();
  input.now = '2030-03-01T15:00:00Z';
  input.repairQuote = { amount: usd(42000), validUntil: '2030-03-01T09:00:00Z' };
  input.trip = input.trip.map((c) =>
    c.id === 'comp_upgrade' ? { ...c, refundableUntil: '2030-03-01T09:00:00Z' } : c,
  );
  const scenarios = buildScenarios(input);
  expect(byOption(scenarios, 'repair')?.state).toBe('stale');
  expect(byOption(scenarios, 'replace', ['comp_upgrade'])?.withdrawnReason).toBe('refund_expired');
});

it('an estimated discount does not reduce the replacement cost', () => {
  const input = vectorA();
  input.replacement = {
    price: observed(64000),
    delivery: observed(6000),
    installation: missing(),
    discount: labeled(usd(5000), 'estimated'),
  };
  const replace = byOption(buildScenarios(input), 'replace');
  expect(replace?.cost?.amountMinor).toBe(70000);
});

it('a removable component with no refund terms is withdrawn as unconfirmed', () => {
  const input = vectorA();
  input.trip = input.trip.map((c) => (c.id === 'comp_upgrade' ? { ...c, refundableUntil: null } : c));
  const withdrawn = byOption(buildScenarios(input), 'replace', ['comp_upgrade']);
  expect(withdrawn?.withdrawnReason).toBe('refund_unconfirmed');
});

it('with no replacement offer, no removal scenario is produced', () => {
  const input = vectorA();
  input.replacement = null;
  const scenarios = buildScenarios(input);
  expect(scenarios.every((s) => s.removedComponentIds.length === 0)).toBe(true);
  expect(scenarios.map((s) => s.optionId).sort()).toEqual(['repair', 'wait']);
});

it('a trip that is entirely foreign-currency yields no scenario against a USD envelope', () => {
  const input = vectorA();
  input.trip = [
    { id: 'comp_trip', amount: { amountMinor: 223000, currency: 'INR' }, locked: true, enabled: true, refundableUntil: null },
    { id: 'comp_opt', amount: { amountMinor: 22000, currency: 'INR' }, locked: false, enabled: true, refundableUntil: '2030-04-01' },
  ];
  expect(buildScenarios(input)).toEqual([]);
});

describe('purchase scenarios', () => {
  it('buy_or_wait compares the landed cost against the budget', async () => {
    const { buildPurchaseScenarios } = await import('../engine.js');
    const input = vectorA();
    const scenarios = buildPurchaseScenarios(input);
    expect(scenarios.map((s) => s.optionId)).toEqual(['buy', 'wait', 'watch', 'drop']);
    const buy = scenarios[0];
    if (buy === undefined) throw new Error('expected a buy scenario');
    // vector A: price 64000 + delivery 6000 = 70000 minor units
    expect(buy.cost?.amountMinor).toBe(70000);
    expect(buy.state).not.toBe('incomplete');
  });

  it('a missing offer makes buy incomplete, never free', async () => {
    const { buildPurchaseScenarios } = await import('../engine.js');
    const input = { ...vectorA(), replacement: null };
    const scenarios = buildPurchaseScenarios(input);
    expect(scenarios[0]?.state).not.toBe('fits');
    expect(scenarios[0]?.cost).toBeNull();
  });
});
