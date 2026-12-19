import { describe, expect, it } from 'vitest';
import { offersFromListings, parsePriceToMinor } from '../offers.js';

const NOW = '2026-12-19T00:00:00.000Z';
const INPUT = {
  caseId: `case_${'0'.repeat(24)}C1`,
  vaultId: `vault_${'0'.repeat(25)}A`,
  objective: 'Bosch WAT28461IN washing machine',
  currency: 'INR',
  endpointUsed: 'anyapi/amazon.search',
  runId: 'run_1',
  now: NOW,
};

describe('parsePriceToMinor', () => {
  it('parses integers and decimals as minor units with no float', () => {
    expect(parsePriceToMinor('₹42,000')).toBe(4200000);
    expect(parsePriceToMinor('$420.50')).toBe(42050);
    expect(parsePriceToMinor('0.99')).toBe(99);
    expect(parsePriceToMinor('call for price')).toBeNull();
  });
});

describe('offersFromListings', () => {
  it('maps a usable listing to a typed offer and labels what is absent as missing', () => {
    const offers = offersFromListings(
      [{ title: 'Bosch WAT28461IN 8kg washer', url: 'https://amazon.in/dp/B00X', price: '₹42,000', seller: 'Bosch Store', rating: 4.3, reviewCount: 120 }],
      INPUT,
    );
    expect(offers.length).toBe(1);
    const offer = offers[0]!;
    expect(offer.price).toEqual({ value: { amountMinor: 4200000, currency: 'INR' }, label: 'observed', observedAt: NOW });
    expect(offer.delivery.label).toBe('missing');
    expect(offer.match).toBe('exact');
    expect(offer.excluded).toBe(false);
  });

  it('drops listings without a title or URL instead of inventing them', () => {
    const offers = offersFromListings([{ price: '100' }, { title: 'x', url: 'not-a-url' }, 'garbage'], INPUT);
    expect(offers.length).toBe(0);
  });

  it('a listing whose title lacks the model number is a possible match, and an unparseable price is missing', () => {
    const offers = offersFromListings([{ title: 'Washing machine 8kg front load', url: 'https://amazon.in/dp/B00Y', price: 'best price' }], INPUT);
    expect(offers.length).toBe(1);
    expect(offers[0]!.match).toBe('possible');
    expect(offers[0]!.price.label).toBe('missing');
  });
});
