// Turns provider listings into typed offers. Provider shapes are only partly
// documented (S1 in the digest), so extraction is conservative: anything not
// present in the listing is labelled missing, never invented, and a listing
// without a usable title or URL is dropped.
import type { LabeledMoney, Offer } from '@lifeos/contracts';
import { ulid } from '@lifeos/monid';

function pickText(item: Record<string, unknown>, keys: readonly string[]): string | null {
  for (const key of keys) {
    const v = item[key];
    if (typeof v === 'string' && v.length > 0) return v;
  }
  return null;
}

function pickNumber(item: Record<string, unknown>, keys: readonly string[]): number | null {
  for (const key of keys) {
    const v = item[key];
    if (typeof v === 'number' && Number.isFinite(v)) return v;
  }
  return null;
}

// Integer minor units only: the price string is split on its decimal point,
// never passed through a float.
export function parsePriceToMinor(text: string): number | null {
  const match = /(\d[\d,]*)(?:\.(\d{1,2}))?/.exec(text);
  if (!match || match[1] === undefined) return null;
  const whole = Number.parseInt(match[1].replaceAll(',', ''), 10);
  const frac = (match[2] ?? '').padEnd(2, '0');
  if (!/^\d{0,2}$/.test(frac)) return null;
  return whole * 100 + Number.parseInt(frac === '' ? '0' : frac, 10);
}

function labeledPrice(item: Record<string, unknown>, currency: string, observedAt: string): LabeledMoney {
  const raw = pickText(item, ['price', 'priceText', 'priceRaw', 'currentPrice']) ?? null;
  const numeric = pickNumber(item, ['price', 'priceValue', 'currentPrice']);
  let minor: number | null = null;
  if (raw !== null) minor = parsePriceToMinor(raw);
  if (minor === null && numeric !== null) minor = parsePriceToMinor(String(numeric));
  if (minor === null) return { value: null, label: 'missing' };
  return { value: { amountMinor: minor, currency }, label: 'observed', observedAt };
}

const MISSING: LabeledMoney = { value: null, label: 'missing' };

// A token with a digit and at least five upper-case/dash characters counts as
// a model number; a listing whose title contains it is an exact match.
function modelTokens(objective: string): string[] {
  return objective.split(/\s+/).filter((t) => t.length >= 5 && /[0-9]/.test(t) && /^[A-Za-z0-9-]+$/.test(t));
}

export function offersFromListings(
  items: readonly unknown[],
  input: { caseId: string; vaultId: string; objective: string; currency: string; endpointUsed: string; runId: string; now: string },
): Offer[] {
  const offers: Offer[] = [];
  const tokens = modelTokens(input.objective).map((t) => t.toLowerCase());
  for (const raw of items) {
    if (raw === null || typeof raw !== 'object') continue;
    const item = raw as Record<string, unknown>;
    const title = pickText(item, ['title', 'name', 'productTitle']);
    const url = pickText(item, ['url', 'link', 'productUrl', 'product_url']);
    if (title === null || url === null || !/^https?:\/\//.test(url)) continue;
    const stamp = input.now;
    const lower = title.toLowerCase();
    offers.push({
      id: `offer_${ulid(Date.parse(stamp) + offers.length)}`,
      caseId: input.caseId,
      title,
      price: labeledPrice(item, input.currency, stamp),
      delivery: MISSING,
      installation: MISSING,
      discount: MISSING,
      seller: pickText(item, ['seller', 'merchant', 'store', 'brand']) ?? 'unknown seller',
      condition: 'unknown',
      rating: pickNumber(item, ['rating', 'stars']),
      reviewCount: pickNumber(item, ['reviewCount', 'reviewsCount', 'ratingsCount']),
      url,
      match: tokens.some((t) => lower.includes(t)) ? 'exact' : 'possible',
      excluded: false,
      sourceEndpoint: input.endpointUsed,
      fetchedAt: stamp,
      runId: input.runId,
      vaultId: input.vaultId,
      revision: 1,
      createdAt: stamp,
      updatedAt: stamp,
    });
  }
  return offers;
}
