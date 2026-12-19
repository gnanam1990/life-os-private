import type { Money, Result } from '@lifeos/contracts';

// Travel (plan §21 #11): components with refund terms, quote validity,
// repricing only of permitted options, confirmed bookings protected.

export interface BookingComponent {
  id: string;
  name: string;
  amount: Money;
  locked: boolean;
  confirmed: boolean;
  refundableUntil: string | null;
}

// A locked booking is never repriced. Confirmed bookings are protected.
export function repriceable(component: BookingComponent, nowIso: string): Result<true, 'LOCKED' | 'CONFIRMED' | 'PAST_REFUND'> {
  if (component.locked) return { ok: false, error: 'LOCKED' };
  if (component.confirmed) return { ok: false, error: 'CONFIRMED' };
  if (component.refundableUntil !== null && nowIso.slice(0, 10) > component.refundableUntil.slice(0, 10)) {
    return { ok: false, error: 'PAST_REFUND' };
  }
  return { ok: true, value: true };
}

export function cancellationCost(component: BookingComponent, nowIso: string): Money | null {
  if (component.refundableUntil === null) return component.amount;
  if (nowIso.slice(0, 10) <= component.refundableUntil.slice(0, 10)) return { amountMinor: 0, currency: component.amount.currency };
  return component.amount;
}

// Quote validity: a quote is unusable after valid-until.
export function quoteUsable(validUntil: string | null, nowIso: string): boolean {
  if (validUntil === null) return true;
  return nowIso <= validUntil;
}

// Closes when confirmation documents are attached.
export function travelClosure(confirmationDocumentsAttached: boolean): 'open' | 'closed' {
  return confirmationDocumentsAttached ? 'closed' : 'open';
}
