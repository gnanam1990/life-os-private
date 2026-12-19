import { describe, expect, it } from 'vitest';
import { formPrefill } from '../prefill.js';

// Form cards start from the values the owner typed, found by code (extractSlots), never by a
// model. The owner checks them and saves; nothing is stored until then.

const TODAY = '2026-12-19';

describe('formPrefill', () => {
  it('takes the first amount and its currency from the owner text', () => {
    expect(formPrefill('the repair quote is 180 EUR, valid until 2027-01-15', TODAY)).toEqual({
      amount: { value: '180', currency: 'EUR' },
      date: '2027-01-15',
    });
    expect(formPrefill('Quote €1,240.50 from the shop', TODAY).amount).toEqual({ value: '1240.50', currency: 'EUR' });
    expect(formPrefill('budget of 5000', TODAY).amount).toEqual({ value: '5000', currency: null });
    expect(formPrefill('Rs. 12,000 for the hotel', TODAY).amount).toEqual({ value: '12000', currency: 'INR' });
  });

  it('reads dates written with a month name, and picks the next one when the year is left out', () => {
    expect(formPrefill('valid until 15 January 2027', TODAY).date).toBe('2027-01-15');
    expect(formPrefill('valid until Jan 5', TODAY).date).toBe('2027-01-05');
    expect(formPrefill('refundable until December 24', TODAY).date).toBe('2026-12-24');
  });

  it('leaves out what it cannot read for sure', () => {
    // 03/04/2027 could be March or April: the owner types it in the form.
    expect(formPrefill('valid until 03/04/2027', TODAY).date).toBeNull();
    expect(formPrefill('valid until 31 February 2027', TODAY).date).toBeNull();
    expect(formPrefill('add a repair quote', TODAY)).toEqual({ amount: null, date: null });
    // A model number is not an amount.
    expect(formPrefill('model WM14N200 needs a quote', TODAY).amount).toBeNull();
  });
});
