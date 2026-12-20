import type { Opinion } from '@lifeos/contracts';
import type { ScenarioOutput } from '../engine/engine.js';

export interface OpinionInput {
  caseId: string;
  vaultId: string;
}

export interface AdvisorResult {
  stance: string;
  reasons: string[];
  abstained: boolean;
}

// Advisor rules (plan §07, in order):
// 1. remove options that are incomplete or stale
// 2. remove options that touch a locked item
// 3. if the objective is to keep a protected goal unchanged, prefer an option that fits without changing it
// 4. among the rest prefer the larger remaining amount
// 5. if nothing remains the stance is `wait` with the reason
export function advisorStance(
  scenarios: readonly ScenarioOutput[],
  lockedComponentIds: readonly string[],
): AdvisorResult {
  // 'wait' is the fallback stance itself, never a candidate option.
  const viable = scenarios.filter(
    (s) => s.optionId !== 'wait' && s.state !== 'incomplete' && s.state !== 'stale',
  );
  const withoutLocked = viable.filter(
    (s) => !s.removedComponentIds.some((id) => lockedComponentIds.includes(id)),
  );
  if (withoutLocked.length === 0) {
    const reasons: string[] = [];
    const dropped = scenarios.filter(
      (s) => s.optionId !== 'wait' && (s.state === 'incomplete' || s.state === 'stale'),
    );
    for (const s of dropped) reasons.push(`${s.optionId} is ${s.state}`);
    if (viable.length > 0) reasons.push('every remaining option touches a locked item');
    if (viable.length === 0 && dropped.length === 0) reasons.push('no options exist');
    // A wait caused by missing or stale evidence is an abstention: the advisor
    // does not recommend waiting, it declines because it cannot compare.
    return { stance: 'wait', reasons, abstained: dropped.length > 0 && viable.length === 0 };
  }
  const fitsUnchanged = withoutLocked.filter(
    (s) => (s.state === 'fits' || s.state === 'fits_tight') && s.removedComponentIds.length === 0,
  );
  const pool = fitsUnchanged.length > 0 ? fitsUnchanged : withoutLocked;
  let best = pool[0] as ScenarioOutput;
  for (const s of pool) {
    const bestRemaining = best.remaining?.amountMinor ?? Number.NEGATIVE_INFINITY;
    const sRemaining = s.remaining?.amountMinor ?? Number.NEGATIVE_INFINITY;
    if (sRemaining > bestRemaining) best = s;
  }
  const reasons = [`${best.optionId} leaves the largest remaining amount`];
  if (best.state === 'shortfall') reasons.push('even the best option is a shortfall');
  return { stance: best.optionId, reasons, abstained: false };
}

// Challenger ranking (plan §07):
// 1. a missing figure that could flip a state
// 2. a term that could expire
// 3. stored evidence that conflicts with an assumption
// 4. the gap between the rule of thumb and the plan
// With none of these the Challenger abstains (02-TDD 7.4), and its stance says why: there is
// nothing to challenge. That is not "not enough evidence", which would contradict its reason.
export const NOTHING_TO_CHALLENGE = 'nothing_to_challenge';

export function challengerStance(input: {
  missing: readonly string[];
  expiringTerms: readonly string[];
  conflictingEvidence: readonly string[];
  ruleOfThumbGap: boolean;
}): AdvisorResult {
  if (input.missing.length > 0) {
    return {
      stance: `ask_${input.missing[0]}`,
      reasons: [`${input.missing[0]} is missing and could flip a state`],
      abstained: false,
    };
  }
  if (input.expiringTerms.length > 0) {
    return {
      stance: `check_${input.expiringTerms[0]}`,
      reasons: [`${input.expiringTerms[0]} could expire`],
      abstained: false,
    };
  }
  if (input.conflictingEvidence.length > 0) {
    return {
      stance: 'resolve_conflict',
      reasons: ['stored evidence conflicts with an assumption'],
      abstained: false,
    };
  }
  if (input.ruleOfThumbGap) {
    return {
      stance: 'review_judgement',
      reasons: ['the rule of thumb and the plan disagree'],
      abstained: false,
    };
  }
  return { stance: NOTHING_TO_CHALLENGE, reasons: ['nothing is missing and nothing conflicts'], abstained: true };
}

export interface ComparableDecision {
  type: string;
  urgencyBand: string;
  priceToBudgetBand: string;
  choice: string;
  confirmed: boolean;
}

export interface MirrorResult {
  status: 'insufficient_history' | 'ok';
  stance: string;
  comparableCount: number;
  abstained: boolean;
}

export function mirrorStance(
  past: readonly ComparableDecision[],
  query: { type: string; urgencyBand: string; priceToBudgetBand: string },
  minComparable: number,
): MirrorResult {
  const comparable = past.filter(
    (d) =>
      d.confirmed &&
      d.type === query.type &&
      d.urgencyBand === query.urgencyBand &&
      d.priceToBudgetBand === query.priceToBudgetBand,
  );
  if (comparable.length < minComparable) {
    return { status: 'insufficient_history', stance: 'abstain', comparableCount: comparable.length, abstained: true };
  }
  const counts = new Map<string, number>();
  for (const d of comparable) counts.set(d.choice, (counts.get(d.choice) ?? 0) + 1);
  let bestChoice = '';
  let bestCount = -1;
  for (const [choice, count] of counts) {
    if (count > bestCount) {
      bestChoice = choice;
      bestCount = count;
    }
  }
  return { status: 'ok', stance: bestChoice, comparableCount: comparable.length, abstained: false };
}

export function opinionRecord(
  input: OpinionInput,
  kind: Opinion['kind'],
  stance: string,
  reasons: string[],
  abstained: boolean,
  comparableCount: number,
  evidenceIds: readonly string[] = [],
): Opinion {
  return {
    caseId: input.caseId,
    kind,
    stance,
    reasons: reasons.slice(0, 3),
    evidenceIds: [...evidenceIds],
    abstained,
    comparableCount,
    vaultId: input.vaultId,
  };
}
