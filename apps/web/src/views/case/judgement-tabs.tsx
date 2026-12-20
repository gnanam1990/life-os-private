import { advisorStance, buildPurchaseScenarios, buildScenarios, challengerStance, NOTHING_TO_CHALLENGE, type EngineInput, type ScenarioOutput } from '@lifeos/core';
import { PlanImpact } from '../../features/first-case/plan-impact.js';
import { Opinions, type OpinionInput } from '../../features/first-case/opinions.js';
import { CALCULATED_TEMPLATES, engineInputFor, type CasePayload, type CaseTabProps } from './case-data.js';

// Plan impact and opinions are computed here, in the page, from the stored
// inputs: moving a slider or flipping a toggle never calls a model.

const EXPIRY_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

export function scenariosFor(data: CasePayload, input: EngineInput): readonly ScenarioOutput[] {
  return data.case.template === 'buy_or_wait' ? buildPurchaseScenarios(input) : buildScenarios(input);
}

function NotCalculated({ template }: { template: string }) {
  return <p role="status">No calculation is implemented for {template.replace(/_/g, ' ')} cases yet. The figures you entered are stored.</p>;
}

export function PlanTab({ data }: CaseTabProps) {
  if (!CALCULATED_TEMPLATES.has(data.case.template)) return <NotCalculated template={data.case.template} />;
  const names = Object.fromEntries(data.tripComponents.map((c) => [c.id, c.name]));
  return <PlanImpact input={engineInputFor(data)} template={data.case.template === 'buy_or_wait' ? 'buy_or_wait' : 'repair_or_replace'} componentNames={names} />;
}

function missingFigures(data: CasePayload, input: EngineInput): string[] {
  const missing: string[] = [];
  if (data.envelope === null) missing.push('budget');
  if (data.case.template === 'repair_or_replace' && input.repairQuote === null) missing.push('repair_quote');
  if (input.replacement === null || input.replacement.price.value === null) missing.push('replacement_price');
  // The core needs delivery to price a replacement (T04): a known price with no delivery fee
  // leaves replace incomplete, so the Challenger asks for that fee (test plan: missing fee first).
  else if (input.replacement.delivery.value === null) missing.push('delivery_fee');
  return missing;
}

function expiringTerms(data: CasePayload, nowMs: number): string[] {
  const soon = (iso: string | null): boolean => iso !== null && Date.parse(iso) - nowMs < EXPIRY_WINDOW_MS && Date.parse(iso) >= nowMs;
  const terms = data.tripComponents.filter((c) => soon(c.refundableUntil)).map((c) => `${c.name}_refund`);
  if (data.quote !== null && soon(data.quote.validUntil)) terms.unshift('repair_quote');
  return terms;
}

const STANCES = new Set(['repair', 'replace', 'wait']);

export function opinionsFor(data: CasePayload, nowIso = new Date().toISOString()): { mirror: OpinionInput; advisor: OpinionInput; challenger: OpinionInput } {
  const input = engineInputFor(data, nowIso);
  const locked = data.tripComponents.filter((c) => c.locked).map((c) => c.id);
  const advice = advisorStance(scenariosFor(data, input), locked);
  const challenge = challengerStance({ missing: missingFigures(data, input), expiringTerms: expiringTerms(data, Date.parse(nowIso)), conflictingEvidence: [], ruleOfThumbGap: false });
  // The service computes the Mirror from the owner's confirmed past decisions (app-core mirror.ts);
  // it abstains only when fewer comparable decisions exist than the owner's threshold.
  const mirror = (data.opinions ?? []).find((o) => o.kind === 'mirror');
  return {
    mirror: mirror === undefined || mirror.abstained
      ? { status: 'no_history', ...(mirror !== undefined ? { reasons: mirror.reasons } : {}) }
      : { stance: STANCES.has(mirror.stance) ? (mirror.stance as 'repair' | 'replace' | 'wait') : 'question', reasons: mirror.reasons },
    advisor: advice.abstained ? { reasons: advice.reasons } : { stance: STANCES.has(advice.stance) ? (advice.stance as 'repair' | 'replace' | 'wait') : 'question', reasons: advice.reasons },
    challenger:
      challenge.stance === NOTHING_TO_CHALLENGE
        ? { status: 'clear', reasons: challenge.reasons }
        : challenge.abstained
          ? { reasons: challenge.reasons }
          : { stance: 'question', reasons: challenge.reasons },
  };
}

export function OpinionsTab({ data }: CaseTabProps) {
  if (!CALCULATED_TEMPLATES.has(data.case.template)) return <NotCalculated template={data.case.template} />;
  return <Opinions {...opinionsFor(data)} />;
}
