import type { LabeledMoney, Money } from '@lifeos/contracts';
import { subtract } from '../money/money.js';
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
  /** The budget; null when none is stored. A missing budget is unknown, never zero. */
  envelope: Money | null;
  /** Below this a fit is tight; null when no budget is stored. */
  tightMargin: Money | null;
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

export function expired(deadline: string, now: string): boolean {
  // A date-only deadline lasts to the end of that day; a datetime deadline ends at its exact time.
  if (deadline.length === 10) return asDay(now) > deadline;
  return deadline < now;
}

export function repairCost(quote: RepairQuoteInput | null, now: string): CostResult {
  if (quote === null) return { kind: 'missing' };
  if (quote.validUntil !== null && expired(quote.validUntil, now)) return { kind: 'stale' };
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
  if (costParts.some(isStale) || isStale(parts.discount) || isStale(parts.installation))
    return { kind: 'stale' };
  let amount = costTotal.money;
  // Currencies are equal here per the guard above; integer minor-unit arithmetic, no floating point.
  if (!isMissing(parts.installation) && parts.installation.value !== null) {
    amount = { amountMinor: amount.amountMinor + parts.installation.value.amountMinor, currency };
  }
  // Only confirmed discounts count: observed or owner-entered, never estimated.
  if (
    !isMissing(parts.discount) &&
    parts.discount.value !== null &&
    (parts.discount.label === 'observed' || parts.discount.label === 'owner_entered')
  ) {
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
  free: Money | null,
  tightMargin: Money | null,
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
  // No budget: the cost is known, what is left over is not. Unknown, never a shortfall.
  if (free === null || tightMargin === null) {
    return {
      optionId,
      removedComponentIds,
      free: null,
      cost: cost.amount,
      remaining: null,
      state: 'incomplete',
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
  const remaining: Money = {
    amountMinor: free.amountMinor - cost.amount.amountMinor,
    currency: free.currency,
  };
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
  const total = tripTotal(input.trip);
  const selectedCount = input.trip.filter((c) => c.locked || c.enabled).length;
  // Mixed currencies cannot be totalled: no scenario may make a trip look free.
  if (selectedCount > 0 && total === null) return [];
  const tripCost = total ?? { amountMinor: 0, currency: input.currency };
  // A trip in another currency than the case cannot be set against any budget.
  if (tripCost.currency !== input.currency) return [];
  let baseFree: Money | null = null;
  if (input.envelope !== null) {
    const baseFreeResult = subtract(input.envelope, tripCost);
    if (!baseFreeResult.ok) return [];
    baseFree = baseFreeResult.value;
  }

  const scenarios: ScenarioOutput[] = [];

  const repCost = repairCost(input.repairQuote, input.now);
  scenarios.push(scenarioFor('repair', repCost, baseFree, input.tightMargin, []));

  if (input.replacement !== null) {
    const replCost = replacementDelivered(input.replacement, input.currency);
    scenarios.push(scenarioFor('replace', replCost, baseFree, input.tightMargin, []));
  }

  scenarios.push(
    scenarioFor(
      'wait',
      { kind: 'ok', amount: { amountMinor: 0, currency: input.currency } },
      baseFree,
      input.tightMargin,
      [],
    ),
  );

  // Removal scenarios are replacement variants: with no replacement offer there is nothing to replace with.
  if (input.replacement !== null) {
    for (const component of input.trip) {
      if (component.locked || !component.enabled) continue;
      // Every component here shares the envelope currency: mixed trips returned [] above.
      const removalFree: Money | null =
        baseFree === null
          ? null
          : { amountMinor: baseFree.amountMinor + component.amount.amountMinor, currency: baseFree.currency };
      // A removal credits a refund only when its terms exist and have not expired.
      if (component.refundableUntil === null || expired(component.refundableUntil, input.now)) {
        scenarios.push({
          optionId: 'replace',
          removedComponentIds: [component.id],
          free: removalFree,
          cost: null,
          remaining: null,
          state: 'incomplete',
          withdrawnReason: component.refundableUntil === null ? 'refund_unconfirmed' : 'refund_expired',
        });
        continue;
      }
      const replCost = replacementDelivered(input.replacement, input.currency);
      scenarios.push(scenarioFor('replace', replCost, removalFree, input.tightMargin, [component.id]));
    }
  }

  return scenarios;
}

// buy_or_wait compares the landed cost of the offer against the budget:
// buy pays now, wait defers, watch defers with a price watch, drop spends nothing.
export function buildPurchaseScenarios(input: EngineInput): readonly ScenarioOutput[] {
  const zero: Money = { amountMinor: 0, currency: input.currency };
  // Subtracting a zero amount in the same currency is the envelope itself.
  const baseFree = input.envelope;
  const landed = input.replacement === null ? ({ kind: 'missing' } as CostResult) : replacementDelivered(input.replacement, input.currency);
  return [
    scenarioFor('buy', landed, baseFree, input.tightMargin, []),
    scenarioFor('wait', { kind: 'ok', amount: zero }, baseFree, input.tightMargin, []),
    scenarioFor('watch', { kind: 'ok', amount: zero }, baseFree, input.tightMargin, []),
    scenarioFor('drop', { kind: 'ok', amount: zero }, baseFree, input.tightMargin, []),
  ];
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
