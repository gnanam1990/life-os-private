// The Mirror's history (M11 step 3, D-mirror-bands): a case is described by its type, how soon
// its nearest deadline is (urgency band) and how its cheapest option compares with its budget
// (price-to-budget band). A past decision counts only when its outcome was confirmed
// (Verified or Owner-reported). Bands, never amounts, are compared.
import type { ComparableDecision } from './opinions.js';

export type UrgencyBand = 'now' | 'soon' | 'later' | 'none';
export type PriceToBudgetBand = 'small' | 'medium' | 'large' | 'over' | 'unknown';

const DAY_MS = 86_400_000;
const NOW_DAYS = 7;
const SOON_DAYS = 30;
const SMALL_SHARE = 0.25;
const MEDIUM_SHARE = 0.75;
const CONFIRMED_OUTCOMES = ['Verified', 'Owner-reported'] as const;

export interface MirrorCaseFacts {
  template: string;
  budgetMinor: number | null;
  /** The cost of each option that has one (a repair quote, an offer with its delivery). */
  optionCostsMinor: readonly number[];
  /** Dates that make the case urgent: a quote's valid-until, a refund window. */
  deadlines: readonly (string | null)[];
  /** When the case is judged: now for the open case, the decision time for a past one. */
  atIso: string;
}

export function urgencyBand(deadlines: readonly (string | null)[], atIso: string): UrgencyBand {
  const at = Date.parse(atIso);
  const ahead = deadlines
    .filter((d): d is string => d !== null)
    .map((d) => Date.parse(d) - at)
    .filter((ms) => Number.isFinite(ms) && ms >= 0);
  if (ahead.length === 0) return 'none';
  const days = Math.min(...ahead) / DAY_MS;
  if (days <= NOW_DAYS) return 'now';
  if (days <= SOON_DAYS) return 'soon';
  return 'later';
}

export function priceToBudgetBand(priceMinor: number | null, budgetMinor: number | null): PriceToBudgetBand {
  if (priceMinor === null || budgetMinor === null || budgetMinor <= 0) return 'unknown';
  const share = priceMinor / budgetMinor;
  if (share < SMALL_SHARE) return 'small';
  if (share < MEDIUM_SHARE) return 'medium';
  if (share <= 1) return 'large';
  return 'over';
}

export function mirrorQuery(facts: MirrorCaseFacts): { type: string; urgencyBand: UrgencyBand; priceToBudgetBand: PriceToBudgetBand } {
  const cheapest = facts.optionCostsMinor.length > 0 ? Math.min(...facts.optionCostsMinor) : null;
  return { type: facts.template, urgencyBand: urgencyBand(facts.deadlines, facts.atIso), priceToBudgetBand: priceToBudgetBand(cheapest, facts.budgetMinor) };
}

/** A recorded outcome counts when it starts with a confirmed kind ("Verified", "Owner-reported: ..."). */
function confirmedOutcome(outcome: string | null): boolean {
  return outcome !== null && CONFIRMED_OUTCOMES.some((k) => outcome === k || outcome.startsWith(`${k}: `));
}

export function comparableDecision(facts: MirrorCaseFacts, choice: string, outcome: string | null): ComparableDecision {
  const q = mirrorQuery(facts);
  return { type: q.type, urgencyBand: q.urgencyBand, priceToBudgetBand: q.priceToBudgetBand, choice, confirmed: confirmedOutcome(outcome) };
}
