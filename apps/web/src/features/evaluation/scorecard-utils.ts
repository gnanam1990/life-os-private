export interface ScoreInterval {
  lower: number;
  upper: number;
}

export interface ScorecardMeasureView {
  key: string;
  label: string;
  rate: number | null;
  rawCount: number | null;
  effectiveCount: number | null;
  interval: ScoreInterval | null;
  abstentions: number | null;
}

export interface ScorecardFamilyView {
  family: string;
  effectiveSealedJudgements: number;
  measures: ScorecardMeasureView[];
}

export interface ScorecardView {
  families: ScorecardFamilyView[];
}

export const MINIMUM_EFFECTIVE_SEALED_JUDGEMENTS = 30;

function numberOrNull(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function stringOrNull(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null;
}

function parseInterval(value: unknown): ScoreInterval | null {
  if (typeof value !== 'object' || value === null) return null;
  const interval = value as { lower?: unknown; upper?: unknown };
  const lower = numberOrNull(interval.lower);
  const upper = numberOrNull(interval.upper);
  if (lower === null || upper === null) return null;
  return { lower, upper };
}

function parseMeasure(value: unknown): ScorecardMeasureView | null {
  if (typeof value !== 'object' || value === null) return null;
  const measure = value as Record<string, unknown>;
  const key = stringOrNull(measure['key']);
  const label = stringOrNull(measure['label']);
  if (key === null || label === null) return null;
  return {
    key,
    label,
    rate: numberOrNull(measure['rate']),
    rawCount: numberOrNull(measure['rawCount']),
    effectiveCount: numberOrNull(measure['effectiveCount']),
    interval: parseInterval(measure['interval']),
    abstentions: numberOrNull(measure['abstentions']),
  };
}

function parseFamily(value: unknown): ScorecardFamilyView | null {
  if (typeof value !== 'object' || value === null) return null;
  const family = value as Record<string, unknown>;
  const name = stringOrNull(family['family']);
  const effective = numberOrNull(family['effectiveSealedJudgements']);
  if (name === null || effective === null || !Array.isArray(family['measures'])) return null;
  const measures = family['measures'].map(parseMeasure);
  if (measures.some((measure) => measure === null)) return null;
  return { family: name, effectiveSealedJudgements: effective, measures: measures as ScorecardMeasureView[] };
}

export function normalizeScorecard(data: unknown): ScorecardView | null {
  if (typeof data !== 'object' || data === null || !Array.isArray((data as { families?: unknown }).families)) return null;
  const families = (data as { families: unknown[] }).families.map(parseFamily);
  if (families.some((family) => family === null)) return null;
  return { families: families as ScorecardFamilyView[] };
}

export function measureCountsComplete(measure: ScorecardMeasureView): boolean {
  return measure.rawCount !== null && measure.effectiveCount !== null && measure.interval !== null;
}

export function formatPercent(value: number): string {
  return `${(value * 100).toFixed(1)}%`;
}

export function formatInterval(interval: ScoreInterval): string {
  return `${formatPercent(interval.lower)}–${formatPercent(interval.upper)}`;
}

export function measureLabel(key: string, fallback: string): string {
  const labels: Record<string, string> = {
    prediction_first_choice: 'Prediction against first choice',
    final_choice_changes: 'Final-choice changes',
    unresolved_outcomes: 'Unresolved outcomes',
    useful_disagreement: 'Useful disagreement',
    unanswered_cases: 'Unanswered cases',
    time_spent: 'Time spent',
    lookup_time: 'Lookup time',
  };
  return labels[key] ?? fallback;
}
