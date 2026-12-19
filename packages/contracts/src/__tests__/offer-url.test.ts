import { describe, expect, it } from 'vitest';
import { OfferSchema, OWNER_ENTERED_SOURCE } from '../index.js';

// D-offer-url-optional: an owner-entered offer (a shop's spoken quote) may have no link;
// a fetched listing always keeps it, because its source is opened from the link.
const STAMP = '2026-12-19T10:00:00Z';
const missing = { value: null, label: 'missing' as const };

function offer(overrides: Record<string, unknown>) {
  return {
    id: `offer_${'1'.repeat(26)}`,
    caseId: `case_${'2'.repeat(26)}`,
    title: 'Drum bearing replacement',
    price: { value: { amountMinor: 650000, currency: 'INR' }, label: 'owner_entered', observedAt: STAMP },
    delivery: missing,
    installation: missing,
    discount: missing,
    seller: 'Corner repair shop',
    condition: 'unknown',
    rating: null,
    reviewCount: null,
    url: null,
    match: 'exact',
    excluded: false,
    sourceEndpoint: OWNER_ENTERED_SOURCE,
    fetchedAt: STAMP,
    runId: 'owner_1',
    vaultId: `vault_${'3'.repeat(26)}`,
    revision: 1,
    createdAt: STAMP,
    updatedAt: STAMP,
    ...overrides,
  };
}

describe('Offer.url', () => {
  it('may be null for an owner-entered offer', () => {
    expect(OfferSchema.safeParse(offer({})).success).toBe(true);
  });

  it('is required for a fetched listing', () => {
    const fetched = OfferSchema.safeParse(offer({ sourceEndpoint: 'amazon_search' }));
    expect(fetched.success).toBe(false);
    expect(fetched.error?.issues[0]?.path).toEqual(['url']);
    expect(OfferSchema.safeParse(offer({ sourceEndpoint: 'amazon_search', url: 'https://shop.example/x' })).success).toBe(true);
  });

  it('must still be an http(s) link when given', () => {
    expect(OfferSchema.safeParse(offer({ url: 'ftp://shop.example/x' })).success).toBe(false);
  });
});
