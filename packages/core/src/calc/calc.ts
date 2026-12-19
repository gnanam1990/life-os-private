import type { LabeledMoney, Money, Result } from '@lifeos/contracts';
import { add, subtract } from '../money/money.js';

// Calculations of plan §22. Integer minor units, one currency per calculation,
// "incomplete" when a part is missing.

export type CalcResult =
  | { kind: 'ok'; amount: Money }
  | { kind: 'incomplete'; missing: readonly string[] }
  | { kind: 'currency_mismatch' };

function total(parts: readonly (LabeledMoney | null)[], names: readonly string[], currency: string): CalcResult {
  const missing: string[] = [];
  let sum = 0;
  for (let i = 0; i < parts.length; i += 1) {
    const part = parts[i] ?? null;
    if (part === null || part.value === null) {
      missing.push(names[i] as string);
      continue;
    }
    if (part.value.currency !== currency) return { kind: 'currency_mismatch' };
    if (part.label === 'stale') missing.push(names[i] as string);
    else sum += part.value.amountMinor;
  }
  if (missing.length > 0) return { kind: 'incomplete', missing };
  return { kind: 'ok', amount: { amountMinor: sum, currency } };
}

// Landed cost = price + delivery + installation + fees − confirmed discounts.
// An unknown part makes the total incomplete.
export function landedCost(input: {
  currency: string;
  price: LabeledMoney | null;
  delivery: LabeledMoney | null;
  installation: LabeledMoney | null;
  fees?: readonly LabeledMoney[];
  discounts?: readonly LabeledMoney[];
}): CalcResult {
  const positive = total([input.price, input.delivery, input.installation], ['price', 'delivery', 'installation'], input.currency);
  if (positive.kind !== 'ok') return positive;
  let sum = positive.amount.amountMinor;
  for (const fee of input.fees ?? []) {
    if (fee.value === null || fee.label === 'stale') return { kind: 'incomplete', missing: ['fee'] };
    if (fee.value.currency !== input.currency) return { kind: 'currency_mismatch' };
    sum += fee.value.amountMinor;
  }
  for (const discount of input.discounts ?? []) {
    if (discount.value !== null) {
      if (discount.value.currency !== input.currency) return { kind: 'currency_mismatch' };
      if (discount.label === 'observed' || discount.label === 'owner_entered') sum -= discount.value.amountMinor;
    }
  }
  return { kind: 'ok', amount: { amountMinor: sum, currency: input.currency } };
}

// Open amount = amount due − sum of allocated credits.
// Each credit is allocated once and cannot exceed its entry.
export interface CreditEntry {
  id: string;
  posted: Money;
  allocatedMinor: number;
}

export function allocateCredits(due: Money, credits: readonly CreditEntry[]): Result<{ open: Money; allocations: readonly { creditId: string; amountMinor: number }[] }, 'CURRENCY_MISMATCH' | 'ALLOCATION_EXCEEDS_ENTRY'> {
  let open = due.amountMinor;
  const allocations: { creditId: string; amountMinor: number }[] = [];
  for (const credit of credits) {
    if (credit.posted.currency !== due.currency) return { ok: false, error: 'CURRENCY_MISMATCH' };
    if (credit.allocatedMinor > credit.posted.amountMinor) return { ok: false, error: 'ALLOCATION_EXCEEDS_ENTRY' };
    open -= credit.allocatedMinor;
    allocations.push({ creditId: credit.id, amountMinor: credit.allocatedMinor });
  }
  return { ok: true, value: { open: { amountMinor: open, currency: due.currency }, allocations } };
}

// Available cash = posted balance − committed obligations.
// Outstanding invoices and promised contributions are excluded (W16).
export function availableCash(postedBalance: Money, committed: readonly Money[]): Result<Money, 'CURRENCY_MISMATCH'> {
  let result: Result<Money, 'CURRENCY_MISMATCH'> = { ok: true, value: postedBalance };
  for (const obligation of committed) {
    if (!result.ok) return result;
    result = subtract(result.value, obligation);
  }
  return result;
}

// Runway = available cash ÷ average monthly net outflow.
export function runwayMonths(cash: Money, monthlyNetOutflowMinor: number): number | null {
  if (monthlyNetOutflowMinor <= 0) return null;
  return cash.amountMinor / monthlyNetOutflowMinor;
}

export interface DowntimeCost {
  low: Money;
  base: Money;
  high: Money;
}

export function downtimeCost(lossPerDay: Money, days: { low: number; base: number; high: number }): DowntimeCost {
  const scale = (d: number) => ({ amountMinor: lossPerDay.amountMinor * d, currency: lossPerDay.currency });
  return { low: scale(days.low), base: scale(days.base), high: scale(days.high) };
}

// Horizon comparison = upfront + running + service over one shared horizon.
export function horizonComparison(upfront: Money, running: Money, service: Money): Result<Money, 'CURRENCY_MISMATCH'> {
  const first = add(upfront, running);
  if (!first.ok) return first;
  return add(first.value, service);
}

// Subscription cost = price × periods in the horizon.
export function subscriptionCost(price: Money, periods: number): Money {
  return { amountMinor: price.amountMinor * periods, currency: price.currency };
}

// Running cost per unit distance = (fuel + service + insurance) ÷ distance.
export function runningCostPerDistance(fuel: Money, service: Money, insurance: Money, distance: number): Result<{ perUnit: number; currency: string }, 'CURRENCY_MISMATCH' | 'ZERO_DISTANCE'> {
  const sum = horizonComparison(fuel, service, insurance);
  if (!sum.ok) return { ok: false, error: 'CURRENCY_MISMATCH' };
  if (distance <= 0) return { ok: false, error: 'ZERO_DISTANCE' };
  return { ok: true, value: { perUnit: sum.value.amountMinor / distance, currency: sum.value.currency } };
}

// Contribution plan: only received money raises available funds.
export function contributionTotals(entries: readonly { person: string; promised: Money; received: Money | null }[]): readonly { person: string; promisedMinor: number; receivedMinor: number }[] {
  return entries.map((e) => ({
    person: e.person,
    promisedMinor: e.promised.amountMinor,
    receivedMinor: e.received?.amountMinor ?? 0,
  }));
}

export function receivedTotal(entries: readonly { received: Money | null }[], currency: string): Result<Money, 'CURRENCY_MISMATCH'> {
  let sum = 0;
  for (const e of entries) {
    if (e.received === null) continue;
    if (e.received.currency !== currency) return { ok: false, error: 'CURRENCY_MISMATCH' };
    sum += e.received.amountMinor;
  }
  return { ok: true, value: { amountMinor: sum, currency } };
}

// Exposure = position value ÷ total value. Result = (price − basis) × qty − commissions.
export function exposure(positionValue: Money, totalValue: Money): number | null {
  if (totalValue.amountMinor <= 0) return null;
  if (positionValue.currency !== totalValue.currency) return null;
  return positionValue.amountMinor / totalValue.amountMinor;
}

export function positionResult(price: Money, costBasis: Money, quantity: number, commissions: Money): Result<Money, 'CURRENCY_MISMATCH'> {
  if (price.currency !== costBasis.currency || price.currency !== commissions.currency) {
    return { ok: false, error: 'CURRENCY_MISMATCH' };
  }
  // A fractional quantity can leave a part of a minor unit. Round the gross once,
  // half away from zero, so gains and losses round symmetrically.
  const exact = (price.amountMinor - costBasis.amountMinor) * quantity;
  const gross = Math.sign(exact) * Math.round(Math.abs(exact));
  return { ok: true, value: { amountMinor: gross - commissions.amountMinor, currency: price.currency } };
}

// Fit check = space − item − margin on each axis; unknown measurement → unknown_fit.
// With no axes nothing was measured, so the fit is unknown too.
export type FitAxis = { space: number; item: number | null; margin: number };
export type FitResult = 'fits' | 'does_not_fit' | 'unknown_fit';

export function fitCheck(axes: readonly FitAxis[]): FitResult {
  if (axes.length === 0) return 'unknown_fit';
  for (const axis of axes) {
    if (axis.item === null) return 'unknown_fit';
  }
  for (const axis of axes) {
    const item = axis.item as number;
    if (axis.space - item - axis.margin < 0) return 'does_not_fit';
  }
  return 'fits';
}
