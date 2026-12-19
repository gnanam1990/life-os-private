import { useEffect, useState } from 'react';
import type { Transport } from '../../transport.js';
import { unwrapData } from '../../views/envelope.js';
import {
  MINIMUM_EFFECTIVE_SEALED_JUDGEMENTS,
  formatInterval,
  formatPercent,
  measureCountsComplete,
  measureLabel,
  normalizeScorecard,
  type ScorecardFamilyView,
  type ScorecardMeasureView,
  type ScorecardView,
} from './scorecard-utils.js';

const EVALUATION_MODE_KEY = 'lifeos.evaluationMode';

type LoadState = { status: 'loading' } | { status: 'error' } | { status: 'success'; scorecard: ScorecardView };

function ScorecardLoading() {
  return (
    <section aria-label="Scorecard" aria-busy="true">
      <h1 className="text-2xl font-semibold tracking-tight">Scorecard</h1>
      <span className="sr-only">Loading scorecard</span>
      <div data-testid="scorecard-skeleton" aria-hidden="true">
        <p />
        <p />
        <p />
      </div>
    </section>
  );
}

function ScorecardError({ onRetry }: { onRetry: () => void }) {
  return (
    <section aria-label="Scorecard">
      <h1 className="text-2xl font-semibold tracking-tight">Scorecard</h1>
      <p role="alert">Could not load the scorecard.</p>
      <button type="button" onClick={onRetry}>Try again</button>
    </section>
  );
}

function EvaluationModeSwitch() {
  const [enabled, setEnabled] = useState(() => {
    try {
      return typeof window !== 'undefined' && window.localStorage.getItem(EVALUATION_MODE_KEY) === 'on';
    } catch {
      return false;
    }
  });
  const [storageError, setStorageError] = useState<string | null>(null);

  function toggle(): void {
    const next = !enabled;
    try {
      window.localStorage.setItem(EVALUATION_MODE_KEY, next ? 'on' : 'off');
      setEnabled(next);
      setStorageError(null);
    } catch {
      setStorageError('Evaluation mode could not be saved on this device.');
    }
  }

  return (
    <section aria-label="Evaluation mode setting" className="grid gap-2">
      <h2 className="text-lg font-semibold">Evaluation mode</h2>
      {storageError !== null ? <p role="alert">{storageError}</p> : null}
      <button type="button" role="switch" aria-label="Evaluation mode" aria-checked={enabled} onClick={toggle} className="w-fit">
        Evaluation mode: {enabled ? 'On' : 'Off'}
      </button>
    </section>
  );
}

function MeasureRow({ measure }: { measure: ScorecardMeasureView }) {
  const complete = measureCountsComplete(measure);
  return (
    <tr>
      <th scope="row" className="border-t border-black/5 px-3 py-2">{measureLabel(measure.key, measure.label)}</th>
      <td className="border-t border-black/5 px-3 py-2">{complete && measure.rate !== null ? formatPercent(measure.rate) : 'Not available: counts missing.'}</td>
      <td className="border-t border-black/5 px-3 py-2">
        {measure.rawCount !== null ? <div>Raw count {measure.rawCount}</div> : null}
        {measure.effectiveCount !== null ? <div>Effective count {measure.effectiveCount}</div> : null}
        {!complete && measure.rawCount === null && measure.effectiveCount === null ? 'Counts missing' : null}
      </td>
      <td className="border-t border-black/5 px-3 py-2">{measure.interval !== null ? `Interval ${formatInterval(measure.interval)}` : 'Interval missing'}</td>
      <td className="border-t border-black/5 px-3 py-2">{measure.abstentions !== null ? `Abstentions ${measure.abstentions}` : 'Abstentions not reported'}</td>
    </tr>
  );
}

function FamilyScorecard({ family }: { family: ScorecardFamilyView }) {
  const insufficient = family.effectiveSealedJudgements < MINIMUM_EFFECTIVE_SEALED_JUDGEMENTS;
  return (
    <section aria-label={`Scorecard family ${family.family}`} className="overflow-hidden rounded-2xl border border-black/5 bg-[var(--lo-card)] shadow-sm">
      <h2 className="px-4 pt-4 text-lg font-semibold">{family.family}</h2>
      {insufficient ? (
        <div className="px-4 pb-4">
          <p>insufficient history</p>
          <p>
            The scorecard needs {MINIMUM_EFFECTIVE_SEALED_JUDGEMENTS} effective sealed judgements in a family. This family has {family.effectiveSealedJudgements}.
          </p>
        </div>
      ) : (
        <table className="w-full border-collapse text-left">
          <thead className="bg-black/[0.04]">
            <tr>
              <th scope="col" className="px-3 py-2">Measure</th>
              <th scope="col" className="px-3 py-2">Rate</th>
              <th scope="col" className="px-3 py-2">Counts</th>
              <th scope="col" className="px-3 py-2">Interval</th>
              <th scope="col" className="px-3 py-2">Abstentions</th>
            </tr>
          </thead>
          <tbody>
            {family.measures.map((measure) => (
              <MeasureRow key={measure.key} measure={measure} />
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

function EmptyScorecard() {
  return (
    <div>
      <p>insufficient history</p>
      <p>The scorecard needs {MINIMUM_EFFECTIVE_SEALED_JUDGEMENTS} effective sealed judgements in a family. This family has 0.</p>
    </div>
  );
}

export function ScorecardScreen({ transport }: { transport: Transport }) {
  const [loadState, setLoadState] = useState<LoadState>({ status: 'loading' });
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    let active = true;
    setLoadState({ status: 'loading' });
    async function load(): Promise<void> {
      const res = await transport.get('/v1/scorecard');
      if (!active) return;
      if (!res.ok) {
        setLoadState({ status: 'error' });
        return;
      }
      const scorecard = normalizeScorecard(unwrapData(res.value));
      setLoadState(scorecard === null ? { status: 'error' } : { status: 'success', scorecard });
    }
    load().catch(() => {
      if (active) setLoadState({ status: 'error' });
    });
    return () => {
      active = false;
    };
  }, [transport, retryCount]);

  if (loadState.status === 'loading') return <ScorecardLoading />;
  if (loadState.status === 'error') return <ScorecardError onRetry={() => setRetryCount((count) => count + 1)} />;

  return (
    <section aria-label="Scorecard" className="grid gap-5">
      <h1 className="text-2xl font-semibold tracking-tight">Scorecard</h1>
      <EvaluationModeSwitch />
      {loadState.scorecard.families.length === 0 ? <EmptyScorecard /> : null}
      {loadState.scorecard.families.map((family) => (
        <FamilyScorecard key={family.family} family={family} />
      ))}
    </section>
  );
}
