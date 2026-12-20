import { describe, expect, it } from 'vitest';
import { caseFigures, formPrefill, itemOf } from '../prefill.js';

// Form cards start from the values the owner typed, found by code (extractSlots), never by a
// model. The owner checks them and saves; nothing is stored until then.

const TODAY = '2026-12-19';

describe('formPrefill', () => {
  it('takes the first amount and its currency from the owner text', () => {
    expect(formPrefill('the repair quote is 180 EUR, valid until 2027-01-15', TODAY)).toMatchObject({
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
    expect(formPrefill('add a repair quote', TODAY)).toEqual({ amount: null, date: null, offer: null, budget: null, item: null });
    // A model number is not an amount.
    expect(formPrefill('model WM14N200 needs a quote', TODAY).amount).toBeNull();
  });
});

describe('caseFigures', () => {
  it('reads a repair figure and a replacement figure by the words written before each', () => {
    expect(caseFigures('Washing machine stopped spinning. Repair quote 4500, new one 32000. Repair or replace?')).toEqual({
      repair: { value: '4500', currency: null },
      replace: { value: '32000', currency: null },
      budget: null,
    });
    expect(caseFigures('the repair costs 180 EUR, a replacement is 640 EUR')).toEqual({
      repair: { value: '180', currency: 'EUR' },
      replace: { value: '640', currency: 'EUR' },
      budget: null,
    });
    expect(caseFigures('my dishwasher is broken')).toEqual({ repair: null, replace: null, budget: null });
    expect(caseFigures('it costs 300')).toEqual({ repair: null, replace: null, budget: null });
  });

  it('reads the budget the owner names, apart from the repair and replacement figures', () => {
    const text = 'Our washing machine stopped draining. The repair shop quoted ₹6,500 to replace the drain pump. A new front-loader costs ₹32,000. My budget this month is ₹40,000.';
    expect(caseFigures(text)).toEqual({
      repair: { value: '6500', currency: 'INR' },
      replace: { value: '32000', currency: 'INR' },
      budget: { value: '40000', currency: 'INR' },
    });
    expect(formPrefill(text, TODAY).budget).toEqual({ value: '40000', currency: 'INR' });
    expect(caseFigures('I can spend 25000 on this').budget).toEqual({ value: '25000', currency: null });
    expect(formPrefill('Repair quote 4500', TODAY).budget).toBeNull();
  });

  it('gives the quote form the repair figure when the message names both', () => {
    expect(formPrefill('Repair quote 4500, new one 32000', TODAY).amount).toEqual({ value: '4500', currency: null });
    expect(formPrefill('new one 32000, repair quote 4500', TODAY).amount).toEqual({ value: '4500', currency: null });
    expect(formPrefill('new one 32000, repair quote 4500', TODAY).offer).toEqual({ value: '32000', currency: null });
  });
});

describe('itemOf', () => {
  it('reads the thing the owner names at the start of the message', () => {
    expect(itemOf('Washing machine stopped spinning. Repair quote 4500, new one 32000. Repair or replace?')).toBe('Washing machine');
    expect(itemOf('Washing machine makes a grinding sound. Quote 4500, new one 32000.')).toBe('Washing machine');
    expect(itemOf('Washing machine is noisy, repair quote 240')).toBe('Washing machine');
    expect(formPrefill('Washing machine stopped spinning. New one 32000', TODAY).item).toBe('Washing machine');
  });

  it('reads "my ..." and "a new ..." anywhere, keeping brand and model words', () => {
    expect(itemOf('Should I repair my LG fridge? quote 3000')).toBe('LG fridge');
    expect(itemOf('Open a case: our dishwasher keeps leaking')).toBe('dishwasher');
    expect(itemOf('thinking of buying a new Bosch WAT28461IN washer for 42000')).toBe('Bosch WAT28461IN washer');
  });

  it('leaves the field for the owner when no item can be read for sure', () => {
    expect(itemOf('Repair or replace? Quote 4500, new one 32000')).toBeNull();
    expect(itemOf('add a repair quote')).toBeNull();
    expect(itemOf('should I buy it now')).toBeNull();
    expect(itemOf('')).toBeNull();
  });
});