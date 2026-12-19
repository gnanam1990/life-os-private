import { expect, it } from 'vitest';
import { isMissing, isStale, labeled, missing, sumLabeled } from '../labels.js';

const usd = (minor: number) => ({ amountMinor: minor, currency: 'USD' });

it('missing label and null value both count as missing', () => {
  expect(isMissing(missing())).toBe(true);
  expect(isMissing({ value: null, label: 'observed' })).toBe(true);
  expect(isMissing(labeled(usd(1), 'observed'))).toBe(false);
});

it('a total with a missing part is incomplete', () => {
  const total = sumLabeled([labeled(usd(100), 'observed'), missing()], 'USD');
  expect(total.state).toBe('incomplete');
  expect(total.money?.amountMinor).toBe(100);
});

it('a total with a stale part is stale', () => {
  const total = sumLabeled([labeled(usd(100), 'stale'), labeled(usd(50), 'observed')], 'USD');
  expect(total.state).toBe('stale');
  expect(total.money?.amountMinor).toBe(150);
});

it('missing beats stale in precedence', () => {
  const total = sumLabeled([labeled(usd(100), 'stale'), missing()], 'USD');
  expect(total.state).toBe('incomplete');
});

it('a complete total sums observed parts', () => {
  const total = sumLabeled([labeled(usd(100), 'observed'), labeled(usd(50), 'owner_entered')], 'USD');
  expect(total.state).toBe('complete');
  expect(total.money?.amountMinor).toBe(150);
});

it('all-missing input has no money and is incomplete', () => {
  const total = sumLabeled([missing(), missing()], 'USD');
  expect(total.money).toBeNull();
  expect(total.state).toBe('incomplete');
});

it('mixed currency parts yield no money', () => {
  const total = sumLabeled(
    [labeled(usd(100), 'observed'), labeled({ amountMinor: 5, currency: 'INR' }, 'observed')],
    'USD',
  );
  expect(total.money).toBeNull();
});

it('labels carry observedAt and evidenceId when given', () => {
  const l = labeled(usd(1), 'observed', '2030-03-01T09:00:00Z', 'ev_01J00000000000000000000001');
  expect(l.observedAt).toBe('2030-03-01T09:00:00Z');
  expect(l.evidenceId).toBe('ev_01J00000000000000000000001');
  expect(isStale(l)).toBe(false);
});
