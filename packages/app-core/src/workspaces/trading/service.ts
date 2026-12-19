import type { Money } from '@lifeos/contracts';
import { exposure, positionResult } from '@lifeos/core';

// Trading and investments (plan §21 #10): holdings from a read-only CSV,
// owner-set thresholds, thesis journal. No action type for an order exists in
// the contracts. Reasoning accuracy is tracked separately from return.

export interface Holding {
  symbol: string;
  quantity: number;
  costBasis: Money;
  thesis: string;
  threshold: Money | null;
}

export interface ThesisEntry {
  id: string;
  holding: string;
  text: string;
  at: string;
}

// W17/W21: an alert reports which written conditions are met, with the source
// time. It never says buy or sell, and no order action exists.
export interface ThesisAlert {
  holding: string;
  conditionsMet: readonly string[];
  sourceTime: string;
  actions: readonly ['review'];
}

export function thresholdAlert(holding: Holding, price: Money, sourceTime: string): ThesisAlert | null {
  if (holding.threshold === null) return null;
  if (price.currency !== holding.threshold.currency) return null;
  if (price.amountMinor > holding.threshold.amountMinor) return null;
  return { holding: holding.symbol, conditionsMet: ['price_at_or_below_threshold'], sourceTime, actions: ['review'] };
}

export function holdingExposure(positionValue: Money, totalValue: Money): number | null {
  return exposure(positionValue, totalValue);
}

export function holdingResult(price: Money, costBasis: Money, quantity: number, commissions: Money) {
  return positionResult(price, costBasis, quantity, commissions);
}

export function tradingClosure(reviewRecorded: boolean): 'open' | 'closed' {
  return reviewRecorded ? 'closed' : 'open';
}
