import fc from 'fast-check';
import { expect, it } from 'vitest';
import { add, compare, formatMoney, isNegative, isZero, max, min, money, negate, subtract, sumAll } from '../money.js';

const arbMoney = fc.record({
  amountMinor: fc.integer({ min: -100000000, max: 100000000 }),
  currency: fc.constantFrom('USD', 'INR', 'EUR'),
});

it('add and subtract are inverse within one currency', () => {
  fc.assert(
    fc.property(arbMoney, arbMoney, (a, b) => {
      if (a.currency !== b.currency) return;
      const s = add(a, b);
      expect(s.ok).toBe(true);
      if (s.ok) {
        const back = subtract(s.value, b);
        expect(back.ok && back.value.amountMinor).toBe(a.amountMinor);
      }
    }),
  );
});

it('different currencies always error', () => {
  fc.assert(
    fc.property(arbMoney, arbMoney, (a, b) => {
      if (a.currency === b.currency) return;
      expect(add(a, b).ok).toBe(false);
      expect(subtract(a, b).ok).toBe(false);
      expect(compare(a, b).ok).toBe(false);
      expect(min(a, b).ok).toBe(false);
      expect(max(a, b).ok).toBe(false);
    }),
  );
});

it('compare matches integer ordering', () => {
  fc.assert(
    fc.property(
      fc.integer({ min: -1000000, max: 1000000 }),
      fc.integer({ min: -1000000, max: 1000000 }),
      (x, y) => {
        const c = compare(money(x, 'USD'), money(y, 'USD'));
        expect(c.ok).toBe(true);
        if (c.ok) expect(c.value).toBe(Math.sign(x - y));
      },
    ),
  );
});

it('sumAll errors on mixed currencies and on empty input', () => {
  expect(sumAll([]).ok).toBe(false);
  expect(sumAll([money(1, 'USD'), money(2, 'INR')]).ok).toBe(false);
  const ok = sumAll([money(1, 'USD'), money(2, 'USD'), money(-3, 'USD')]);
  expect(ok.ok && ok.value.amountMinor).toBe(0);
});

it('negate, isZero, isNegative, min, max behave', () => {
  expect(negate(money(5, 'USD')).amountMinor).toBe(-5);
  expect(isZero(money(0, 'USD'))).toBe(true);
  expect(isZero(money(1, 'USD'))).toBe(false);
  expect(isNegative(money(-1, 'USD'))).toBe(true);
  expect(isNegative(money(0, 'USD'))).toBe(false);
  const lo = min(money(1, 'USD'), money(2, 'USD'));
  const hi = max(money(1, 'USD'), money(2, 'USD'));
  expect(lo.ok && lo.value.amountMinor).toBe(1);
  expect(hi.ok && hi.value.amountMinor).toBe(2);
  const loRev = min(money(2, 'USD'), money(1, 'USD'));
  const hiRev = max(money(2, 'USD'), money(1, 'USD'));
  expect(loRev.ok && loRev.value.amountMinor).toBe(1);
  expect(hiRev.ok && hiRev.value.amountMinor).toBe(2);
  const loEq = min(money(1, 'USD'), money(1, 'USD'));
  const hiEq = max(money(1, 'USD'), money(1, 'USD'));
  expect(loEq.ok && loEq.value.amountMinor).toBe(1);
  expect(hiEq.ok && hiEq.value.amountMinor).toBe(1);
});

it('formatMoney renders minor units with two decimals, integer math only', () => {
  expect(formatMoney(money(300000, 'USD'))).toBe('3000.00 USD');
  expect(formatMoney(money(42005, 'USD'))).toBe('420.05 USD');
  expect(formatMoney(money(-15000, 'USD'))).toBe('-150.00 USD');
  expect(formatMoney(money(5, 'USD'))).toBe('0.05 USD');
  expect(formatMoney(money(0, 'USD'))).toBe('0.00 USD');
});

it('money() validates the shape', () => {
  expect(money(100, 'USD').amountMinor).toBe(100);
  expect(() => money(100, 'usd')).toThrow();
  expect(() => money(1.5, 'USD')).toThrow();
});
