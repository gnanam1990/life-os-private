import type { ApiEnvelope, Episode } from '@lifeos/contracts';

// GET /v1/scorecard: rates computed from stored decision episodes. A measure
// that needs data this install does not hold (sealed predictions) reports
// null counts instead of a number, and the screen says it is incomplete.

const Z_95 = 1.96;

/** Wilson score interval for a proportion; null when there is nothing to rate. */
export function wilsonInterval(successes: number, total: number): { lower: number; upper: number } | null {
  if (total <= 0) return null;
  const p = successes / total;
  const z2 = Z_95 * Z_95;
  const centre = p + z2 / (2 * total);
  const margin = Z_95 * Math.sqrt((p * (1 - p)) / total + z2 / (4 * total * total));
  const denom = 1 + z2 / total;
  return { lower: Math.max(0, (centre - margin) / denom), upper: Math.min(1, (centre + margin) / denom) };
}

function measure(key: string, label: string, successes: number, total: number) {
  return {
    key,
    label,
    rate: total === 0 ? null : successes / total,
    rawCount: total,
    effectiveCount: total,
    interval: wilsonInterval(successes, total),
    abstentions: 0,
  };
}

export function scorecardFromEpisodes(episodes: readonly Episode[]) {
  const live = episodes.filter((ep) => ep.revokedAt === null && ep.permissions.evaluation);
  const bothChoices = live.filter((ep) => ep.firstChoice !== null && ep.finalChoice !== null);
  const changed = bothChoices.filter((ep) => ep.firstChoice !== ep.finalChoice).length;
  const decided = live.filter((ep) => ep.finalChoice !== null);
  const unresolved = decided.filter((ep) => ep.observedOutcome === null).length;
  return {
    families: [
      {
        family: 'decision',
        effectiveSealedJudgements: 0,
        measures: [
          {
            key: 'prediction_first_choice',
            label: 'Prediction against first choice',
            rate: null,
            rawCount: null,
            effectiveCount: null,
            interval: null,
            abstentions: null,
          },
          measure('final_choice_changes', 'Final-choice changes', changed, bothChoices.length),
          measure('unresolved_outcomes', 'Unresolved outcomes', unresolved, decided.length),
        ],
      },
    ],
  };
}

export function scorecardResponse(episodes: readonly Episode[]): ApiEnvelope {
  return { success: true, data: scorecardFromEpisodes(episodes), error: null, meta: {} } as ApiEnvelope;
}
