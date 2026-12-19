import type { Case, Envelope, Offer, Quote, TripComponent } from '@lifeos/contracts';
import type { EngineInput } from '@lifeos/core';

// The one mapping from stored case records to the calculation input. The core
// uses it for previews and the page uses it for sliders and toggles, so both
// compute from the same figures. Pure: no ports, no storage.
export interface CaseRecords {
  theCase: Pick<Case, 'id' | 'currency'>;
  envelope: Pick<Envelope, 'amount' | 'tightMargin'> | null;
  tripComponents: readonly Pick<TripComponent, 'id' | 'caseId' | 'amount' | 'locked' | 'enabled' | 'refundableUntil'>[];
  quotes: readonly Pick<Quote, 'caseId' | 'amount' | 'validUntil'>[];
  offers: readonly Pick<Offer, 'caseId' | 'excluded' | 'match' | 'price' | 'delivery' | 'installation' | 'discount'>[];
  nowIso: string;
}

export function engineInputFromRecords(records: CaseRecords): EngineInput {
  const { theCase } = records;
  const components = records.tripComponents.filter((c) => c.caseId === theCase.id);
  const quote = records.quotes.find((q) => q.caseId === theCase.id);
  const offers = records.offers.filter((o) => o.caseId === theCase.id && !o.excluded);
  const offer = offers.find((o) => o.match === 'exact') ?? offers[0];
  const missing = { value: null, label: 'missing' as const };
  return {
    currency: theCase.currency,
    // No stored budget is unknown, not zero, so no surface shows a cost as a shortfall.
    envelope: records.envelope?.amount ?? null,
    tightMargin: records.envelope?.tightMargin ?? null,
    trip: components.map((c) => ({
      id: c.id,
      amount: c.amount,
      locked: c.locked,
      enabled: c.enabled,
      refundableUntil: c.refundableUntil,
    })),
    repairQuote: quote ? { amount: quote.amount, validUntil: quote.validUntil } : null,
    replacement: offer
      ? { price: offer.price, delivery: offer.delivery, installation: offer.installation, discount: offer.discount }
      : { price: missing, delivery: missing, installation: missing, discount: missing },
    now: records.nowIso,
  };
}
