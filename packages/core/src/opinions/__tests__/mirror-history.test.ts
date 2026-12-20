import { describe, expect, it } from 'vitest';
import { comparableDecision, mirrorQuery, priceToBudgetBand, urgencyBand, type MirrorCaseFacts } from '../mirror-history.js';
import { mirrorStance } from '../opinions.js';

// QA 0.1.0: the Mirror was always handed an empty history. These bands let it compare a
// case with the owner's confirmed past decisions (M11 step 3, D-mirror-bands).

const AT = '2026-12-20T10:00:00Z';

function facts(over: Partial<MirrorCaseFacts> = {}): MirrorCaseFacts {
  return { template: 'repair_or_replace', budgetMinor: 4000000, optionCostsMinor: [650000, 3200000], deadlines: [], atIso: AT, ...over };
}

describe('urgencyBand', () => {
  it('is now within 7 days, soon within 30, later beyond, none without a date', () => {
    expect(urgencyBand(['2026-12-25T00:00:00Z'], AT)).toBe('now');
    expect(urgencyBand(['2027-01-10T00:00:00Z'], AT)).toBe('soon');
    expect(urgencyBand(['2027-03-01T00:00:00Z'], AT)).toBe('later');
    expect(urgencyBand([], AT)).toBe('none');
  });
  it('uses the nearest date still ahead and ignores dates already past', () => {
    expect(urgencyBand(['2026-12-01T00:00:00Z', '2027-03-01T00:00:00Z', '2026-12-22T00:00:00Z'], AT)).toBe('now');
    expect(urgencyBand(['2026-12-01T00:00:00Z'], AT)).toBe('none');
  });
});

describe('priceToBudgetBand', () => {
  it('bands the cheapest option against the budget', () => {
    expect(priceToBudgetBand(650000, 4000000)).toBe('small');
    expect(priceToBudgetBand(2000000, 4000000)).toBe('medium');
    expect(priceToBudgetBand(3600000, 4000000)).toBe('large');
    expect(priceToBudgetBand(4500000, 4000000)).toBe('over');
  });
  it('is unknown without a price or a budget', () => {
    expect(priceToBudgetBand(null, 4000000)).toBe('unknown');
    expect(priceToBudgetBand(650000, null)).toBe('unknown');
    expect(priceToBudgetBand(650000, 0)).toBe('unknown');
  });
});

describe('Mirror over real history', () => {
  it('counts only confirmed past decisions in the same bands and returns their usual choice', () => {
    const query = mirrorQuery(facts());
    expect(query).toEqual({ type: 'repair_or_replace', urgencyBand: 'none', priceToBudgetBand: 'small' });
    const past = [
      comparableDecision(facts(), 'repair', 'Verified'),
      comparableDecision(facts(), 'repair', 'Owner-reported'),
      comparableDecision(facts(), 'replace', 'Verified'),
      comparableDecision(facts(), 'repair', null),
      comparableDecision(facts(), 'repair', 'Unknown'),
      comparableDecision(facts({ budgetMinor: 700000 }), 'repair', 'Verified'),
    ];
    const result = mirrorStance(past, query, 3);
    expect(result).toEqual({ status: 'ok', stance: 'repair', comparableCount: 3, abstained: false });
  });

  it('says insufficient history when fewer confirmed decisions match than the threshold', () => {
    const past = [comparableDecision(facts(), 'repair', 'Verified'), comparableDecision(facts(), 'repair', 'Verified')];
    expect(mirrorStance(past, mirrorQuery(facts()), 3)).toMatchObject({ status: 'insufficient_history', comparableCount: 2 });
  });
});
