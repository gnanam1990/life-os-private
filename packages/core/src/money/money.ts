import { MoneySchema, type Money } from '@lifeos/contracts';
import type { Result } from '@lifeos/contracts';

export { MoneySchema };
export type { Money };

export function money(amountMinor: number, currency: string): Money {
  return MoneySchema.parse({ amountMinor, currency });
}

export function add(a: Money, b: Money): Result<Money, 'CURRENCY_MISMATCH'> {
  if (a.currency !== b.currency) {
    return { ok: false, error: 'CURRENCY_MISMATCH', detail: `${a.currency} vs ${b.currency}` };
  }
  return { ok: true, value: { amountMinor: a.amountMinor + b.amountMinor, currency: a.currency } };
}

export function subtract(a: Money, b: Money): Result<Money, 'CURRENCY_MISMATCH'> {
  if (a.currency !== b.currency) {
    return { ok: false, error: 'CURRENCY_MISMATCH', detail: `${a.currency} vs ${b.currency}` };
  }
  return { ok: true, value: { amountMinor: a.amountMinor - b.amountMinor, currency: a.currency } };
}

export function compare(a: Money, b: Money): Result<number, 'CURRENCY_MISMATCH'> {
  if (a.currency !== b.currency) {
    return { ok: false, error: 'CURRENCY_MISMATCH', detail: `${a.currency} vs ${b.currency}` };
  }
  return { ok: true, value: Math.sign(a.amountMinor - b.amountMinor) };
}

export function negate(m: Money): Money {
  return { amountMinor: -m.amountMinor, currency: m.currency };
}

export function isZero(m: Money): boolean {
  return m.amountMinor === 0;
}

export function isNegative(m: Money): boolean {
  return m.amountMinor < 0;
}

export function min(a: Money, b: Money): Result<Money, 'CURRENCY_MISMATCH'> {
  const cmp = compare(a, b);
  if (!cmp.ok) return cmp;
  return { ok: true, value: cmp.value <= 0 ? a : b };
}

export function max(a: Money, b: Money): Result<Money, 'CURRENCY_MISMATCH'> {
  const cmp = compare(a, b);
  if (!cmp.ok) return cmp;
  return { ok: true, value: cmp.value >= 0 ? a : b };
}

export function sumAll(items: readonly Money[]): Result<Money, 'CURRENCY_MISMATCH'> {
  const first = items[0];
  if (!first) return { ok: false, error: 'CURRENCY_MISMATCH', detail: 'no items' };
  let total = first.amountMinor;
  for (const item of items.slice(1)) {
    if (item.currency !== first.currency) {
      return { ok: false, error: 'CURRENCY_MISMATCH', detail: `${item.currency} vs ${first.currency}` };
    }
    total += item.amountMinor;
  }
  return { ok: true, value: { amountMinor: total, currency: first.currency } };
}

/** Rounding exists only here. Integer math only; assumes two decimal places (minor units). */
export function formatMoney(m: Money): string {
  const sign = m.amountMinor < 0 ? '-' : '';
  const abs = Math.abs(m.amountMinor);
  const whole = Math.trunc(abs / 100);
  const fraction = abs % 100;
  return `${sign}${whole}.${String(fraction).padStart(2, '0')} ${m.currency}`;
}
