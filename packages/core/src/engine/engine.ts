import type { LabeledMoney, Money } from '@lifeos/contracts';
import { add, subtract } from '../money/money.js';
import { isMissing, isStale, sumLabeled } from '../labels/labels.js';

export interface TripComponentInput {
  id: string;
  amount: Money;
  locked: boolean;
  enabled: boolean;
  refundableUntil: string | null;
}

export interface RepairQuoteInput {
  amount: Money;
  validUntil: string | null;
}

export interface ReplacementInput {
  price: LabeledMoney;
  delivery: LabeledMoney;
  installation: LabeledMoney;
  discount: LabeledMoney;
}

export interface EngineInput {
  currency: string;
  envelope: Money;
  tightMargin: Money;
  trip: readonly TripComponentInput[];
  repairQuote: RepairQuoteInput | null;
  replacement: ReplacementInput | null;
  now: string;
}

export type ScenarioState = 'fits' | 'fits_tight' | 'shortfall' | 'incomplete' | 'stale';

export interface ScenarioOutput {
  optionId: string;
  removedComponentIds: readonly string[];
  free: Money | null;
  cost: Money | null;
  remaining: Money | null;
  state: ScenarioState;
  withdrawnReason: string | null;
}

export type CostResult =
  | { kind: 'ok'; amount: Money }
  | { kind: 'missing' }
  | { kind: 'stale' }
  | { kind: 'incomplete' }
  | { kind: 'currency_mismatch' };

export function asDay(value: string): string {
  return value.slice(0, 10);
}

export function tripTotal(components: readonly TripComponentInput[]): Money | null {
  const selected = components.filter((c) => c.locked || c.enabled);
  const first = selected[0];
  if (!first) return null;
  let total = first.amount.amountMinor;
  for (const c of selected.slice(1)) {
    if (c.amount.currency !== first.amount.currency) return null;
    total += c.amount.amountMinor;
  }
  return { amountMinor: total, currency: first.amount.currency };
}

export function repairCost(quote: RepairQuoteInput | null, now: string): CostResult {
  if (quote === null) return { kind: 'missing' };
  if (quote.validUntil !== null && asDay(quote.validUntil) < asDay(now)) return { kind: 'stale' };
  return { kind: 'ok', amount: quote.amount };
}

export function replacementDelivered(parts: ReplacementInput, currency: string): CostResult {
  // Price and delivery are required; installation and discount are optional (zero when absent).
  const costParts = [parts.price, parts.delivery];
  for (const part of [...costParts, parts.installation, parts.discount]) {
    if (part.value !== null && part.value.currency !== currency) return { kind: 'currency_mismatch' };
  }
  const costTotal = sumLabeled(costParts, currency);
  if (costTotal.money === null) return { kind: 'missing' };
  if (costTotal.state === 'incomplete') return { kind: 'incomplete' };
  if (costParts.some(isStale) || isStale(parts.discount) || isStale(parts.installation)) return { kind: 'stale' };
  let amount = costTotal.money;
  // Currencies are equal here per the guard above; integer minor-unit arithmetic, no floating point.
  if (!isMissing(parts.installation) && parts.installation.value !== null) {
    amount = { amountMinor: amount.amountMinor + parts.installation.value.amountMinor, currency };
  }
  if (!isMissing(parts.discount) && parts.discount.value !== null) {
    amount = { amountMinor: amount.amountMinor - parts.discount.value.amountMinor, currency };
  }
  return { kind: 'ok', amount };
}

export function stateFor(remaining: Money, tightMargin: Money): ScenarioState {
  if (remaining.amountMinor < 0) return 'shortfall';
  if (remaining.amountMinor < tightMargin.amountMinor) return 'fits_tight';
  return 'fits';
}

export function ruleOfThumbRatio(repair: Money, replacement: Money): number | null {
  if (repair.currency !== replacement.currency) return null;
  if (replacement.amountMinor <= 0) return null;
  return Math.trunc((repair.amountMinor * 10000) / replacement.amountMinor);
}

export function watchMet(input: {
  delivered: Money;
  target: Money;
  modelExact: boolean;
  conditionMatch: boolean;
  inStock: boolean;
}): boolean {
  if (!input.modelExact || !input.conditionMatch || !input.inStock) return false;
  if (input.delivered.currency !== input.target.currency) return false;
  return input.delivered.amountMinor <= input.target.amountMinor;
}

function costState(cost: Exclude<CostResult, { kind: 'ok' }>): ScenarioState {
  switch (cost.kind) {
    case 'missing':
    case 'incomplete':
    case 'currency_mismatch':
      return 'incomplete';
    case 'stale':
      return 'stale';
  }
}

function scenarioFor(
  optionId: string,
  cost: CostResult,
  free: Money,
  tightMargin: Money,
  removedComponentIds: readonly string[],
): ScenarioOutput {
  if (cost.kind !== 'ok') {
    return {
      optionId,
      removedComponentIds,
      free,
      cost: null,
      remaining: null,
      state: costState(cost),
      withdrawnReason: null,
    };
  }
  if (cost.amount.currency !== free.currency) {
    return {
      optionId,
      removedComponentIds,
      free,
      cost: null,
      remaining: null,
      state: 'incomplete',
      withdrawnReason: null,
    };
  }
  // Currencies are equal here per the guard above; integer minor-unit subtraction, no floating point.
  const remaining: Money = { amountMinor: free.amountMinor - cost.amount.amountMinor, currency: free.currency };
  return {
    optionId,
    removedComponentIds,
    free,
    cost: cost.amount,
    remaining,
    state: stateFor(remaining, tightMargin),
    withdrawnReason: null,
  };
}

export function buildScenarios(input: EngineInput): readonly ScenarioOutput[] {
  const baseFreeResult = subtract(input.envelope, tripTotal(input.trip) ?? { amountMinor: 0, currency: input.currency });
  const baseFree = baseFreeResult.ok ? baseFreeResult.value : null;
  if (baseFree === null) return [];

  const scenarios: ScenarioOutput[] = [];

  const repCost = repairCost(input.repairQuote, input.now);
  scenarios.push(scenarioFor('repair', repCost, baseFree, input.tightMargin, []));

  if (input.replacement !== null) {
    const replCost = replacementDelivered(input.replacement, input.currency);
    scenarios.push(scenarioFor('replace', replCost, baseFree, input.tightMargin, []));
  }

  scenarios.push(
    scenarioFor('wait', { kind: 'ok', amount: { amountMinor: 0, currency: input.currency } }, baseFree, input.tightMargin, []),
  );

  for (const component of input.trip) {
    if (component.locked || !component.enabled) continue;
    const removalFreeResult = add(baseFree, component.amount);
    if (!removalFreeResult.ok) continue;
    if (component.refundableUntil !== null && asDay(component.refundableUntil) < asDay(input.now)) {
      scenarios.push({
        optionId: 'replace',
        removedComponentIds: [component.id],
        free: removalFreeResult.value,
        cost: null,
        remaining: null,
        state: 'incomplete',
        withdrawnReason: 'refund_expired',
      });
      continue;
    }
    if (input.replacement !== null) {
      const replCost = replacementDelivered(input.replacement, input.currency);
      scenarios.push(scenarioFor('replace', replCost, removalFreeResult.value, input.tightMargin, [component.id]));
    }
  }

  return scenarios;
}

export function preview(input: EngineInput, overrides: Partial<EngineInput>): readonly ScenarioOutput[] {
  const merged: EngineInput = { ...input, ...overrides };
  return buildScenarios(merged);
}

export function undo<T>(savedPlan: T): T {
  return structuredClone(savedPlan);
}

export function compareStates(a: ScenarioState, b: ScenarioState): number {
  const rank: Record<ScenarioState, number> = {
    fits: 0,
    fits_tight: 1,
    shortfall: 2,
    stale: 3,
    incomplete: 4,
  };
  return rank[a] - rank[b];
}
