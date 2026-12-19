import type { Money } from '@lifeos/contracts';

// Shopping and procurement (plan §21 #5). Ranking requires same model,
// condition, warranty, currency and fees.

export interface ComparableOffer {
  id: string;
  modelNumber: string;
  condition: string;
  warrantyMonths: number;
  price: Money;
  delivered: Money | null;
}

export type OfferRankability = { rankable: true } | { rankable: false; reason: string };

export function rankableAgainst(reference: ComparableOffer, candidate: ComparableOffer): OfferRankability {
  if (candidate.modelNumber !== reference.modelNumber) return { rankable: false, reason: 'different model' };
  if (candidate.condition !== reference.condition) return { rankable: false, reason: 'different condition' };
  if (candidate.warrantyMonths !== reference.warrantyMonths) return { rankable: false, reason: 'different warranty' };
  if (candidate.price.currency !== reference.price.currency) return { rankable: false, reason: 'different currency' };
  if (candidate.delivered === null) return { rankable: false, reason: 'delivered price unknown' };
  return { rankable: true };
}

export function rankOffers(reference: ComparableOffer, offers: readonly ComparableOffer[]): readonly ComparableOffer[] {
  return offers
    .filter((o) => rankableAgainst(reference, o).rankable)
    .sort((a, b) => (a.delivered as Money).amountMinor - (b.delivered as Money).amountMinor);
}

// Closes when an order confirmation is attached or the item is dropped.
export type ShoppingCaseState = 'open' | 'watching' | 'closed';
export function shoppingClosure(orderConfirmationAttached: boolean, dropped: boolean): ShoppingCaseState {
  if (orderConfirmationAttached || dropped) return 'closed';
  return 'open';
}
