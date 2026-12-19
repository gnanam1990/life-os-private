import { LabeledMoneySchema, type LabeledMoney, type Money } from '@lifeos/contracts';
import { sumAll } from '../money/money.js';

export { LabeledMoneySchema };
export type { LabeledMoney };

export type LabelKind = 'observed' | 'owner_entered' | 'estimated' | 'missing' | 'stale';

export function labeled(value: Money, label: LabelKind, observedAt?: string, evidenceId?: string): LabeledMoney {
  const base: LabeledMoney = { value, label };
  if (observedAt !== undefined) base.observedAt = observedAt;
  if (evidenceId !== undefined) base.evidenceId = evidenceId;
  return base;
}

export function missing(): LabeledMoney {
  return { value: null, label: 'missing' };
}

export function isMissing(l: LabeledMoney): boolean {
  return l.label === 'missing' || l.value === null;
}

export function isStale(l: LabeledMoney): boolean {
  return l.label === 'stale';
}

export type TotalState = 'complete' | 'incomplete' | 'stale';

export interface LabeledTotal {
  money: Money | null;
  state: TotalState;
}

/**
 * Sum labeled parts. A missing part makes the total incomplete; a stale part makes it stale.
 * A currency clash inside the parts makes it incomplete (the mismatched part is left out by callers).
 */
export function sumLabeled(parts: readonly LabeledMoney[], currency: string): LabeledTotal {
  let state: TotalState = 'complete';
  const values: Money[] = [];
  for (const part of parts) {
    if (isMissing(part)) {
      state = 'incomplete';
      continue;
    }
    if (isStale(part) && state === 'complete') {
      state = 'stale';
    }
    if (part.value !== null) values.push(part.value);
  }
  if (values.length === 0) {
    return { money: null, state: parts.every(isMissing) ? 'incomplete' : state };
  }
  const total = sumAll(values);
  if (!total.ok) {
    return { money: null, state: 'incomplete' };
  }
  if (total.value.currency !== currency) {
    return { money: null, state: 'incomplete' };
  }
  return { money: total.value, state };
}
