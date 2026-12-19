import { describe, expect, it } from 'vitest';
import { displayMoney } from '../amount.js';

describe('displayMoney', () => {
  it('groups whole units in thousands and shows a true minus sign', () => {
    expect(displayMoney({ amountMinor: -250000, currency: 'INR' })).toBe('\u22122,500.00 INR');
    expect(displayMoney({ amountMinor: 1800000, currency: 'INR' })).toBe('18,000.00 INR');
    expect(displayMoney({ amountMinor: 99900, currency: 'USD' })).toBe('999.00 USD');
  });
});