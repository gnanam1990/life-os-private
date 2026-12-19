import { CaseDescriptionSchema, type CaseDescription } from '@lifeos/contracts';

// The only thing a model ever receives: states, IDs, labels, rating bands and
// untrusted review themes. No amounts, no names, no account data.

export interface CaseDescriptionInput {
  caseId: string;
  type: CaseDescription['case']['type'];
  market: string;
  asset: { kind: string; brand: string; model: string };
  options: readonly { id: string; state: 'fits' | 'fits_tight' | 'shortfall' | 'incomplete' | 'stale' }[];
  ruleOfThumb?: string;
  watch?: { id: string; state: 'active' | 'paused' | 'stopped' | 'capped' | 'target_met' };
  offers: readonly { id: string; source: string; match: 'exact' | 'possible'; label: 'observed' | 'owner_entered' | 'estimated' | 'missing' | 'stale' }[];
  shops: readonly { id: string; ratingBand: string }[];
  evidence: readonly { id: string; kind: CaseDescription['evidence'][number]['kind']; text: string; untrusted: boolean }[];
  missing: readonly string[];
  locked: readonly string[];
  mirrorStatus: string;
  advisorStance: string;
  challengerStance: string;
}

export function buildCaseDescription(input: CaseDescriptionInput): CaseDescription {
  const candidate = {
    case: { id: input.caseId, type: input.type, market: input.market, asset: input.asset },
    options: input.options.map((o) => ({ id: o.id, state: o.state })),
    ...(input.ruleOfThumb !== undefined ? { rule_of_thumb: input.ruleOfThumb } : {}),
    ...(input.watch !== undefined ? { watch: { id: input.watch.id, state: input.watch.state } } : {}),
    offers: input.offers.map((o) => ({ id: o.id, source: o.source, match: o.match, label: o.label })),
    shops: input.shops.map((s) => ({ id: s.id, rating_band: s.ratingBand })),
    evidence: input.evidence.map((e) => ({ id: e.id, kind: e.kind, text: e.text, untrusted: e.untrusted })),
    missing: [...input.missing],
    locked: [...input.locked],
    mirror: { status: input.mirrorStatus },
    advisor: { stance: input.advisorStance },
    challenger: { stance: input.challengerStance },
  };
  return CaseDescriptionSchema.parse(candidate);
}

const MONEYISH_KEY = /amount|price|cost|fee|total|balance|minor|currency|usd|eur|inr/i;

export function deepScanForLeaks(value: unknown, path: string[] = []): string[] {
  const leaks: string[] = [];
  if (value !== null && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) {
      if (MONEYISH_KEY.test(k)) leaks.push([...path, k].join('.'));
      leaks.push(...deepScanForLeaks(v, [...path, k]));
    }
    return leaks;
  }
  if (typeof value === 'number' && !Number.isNaN(value)) {
    leaks.push([...path, String(value)].join('.'));
  }
  return leaks;
}
