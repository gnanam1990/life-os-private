import { useState } from 'react';
import type { EngineInput, ScenarioOutput } from '@lifeos/core';
import { preview, formatMoney } from '@lifeos/core';

export interface PlanImpactProps {
  input: EngineInput;
  /** Called only if a model call happens; slider/toggle must never call it. */
  onModelCall?: () => void;
}

function scenarioRows(input: EngineInput, whatIfPriceMinor: number | null, keepUpgrade: boolean): readonly ScenarioOutput[] {
  const overrides: Partial<EngineInput> = {};
  if (whatIfPriceMinor !== null && input.replacement !== null) {
    overrides.replacement = { ...input.replacement, price: { ...input.replacement.price, value: { amountMinor: whatIfPriceMinor, currency: input.currency } } };
  }
  if (!keepUpgrade) {
    overrides.trip = input.trip.map((c) => (c.locked ? c : { ...c, enabled: c.enabled }));
  }
  const rows = preview(input, overrides);
  if (!keepUpgrade) {
    const variant = rows.find((r) => r.optionId === 'replace' && r.removedComponentIds.length > 0);
    if (variant !== undefined) {
      // The replace bar becomes the refund-adjusted scenario; the duplicate
      // removal row is dropped so the two never show the same balance.
      return rows
        .filter((r) => !(r.optionId === 'replace' && r.removedComponentIds.length > 0))
        .map((r) => (r.optionId === 'replace' ? { ...variant, removedComponentIds: [] } : r));
    }
  }
  return rows;
}

export function PlanImpact({ input, onModelCall }: PlanImpactProps) {
  void onModelCall;
  const [whatIfPriceMinor, setWhatIfPriceMinor] = useState<number | null>(null);
  const [keepUpgrade, setKeepUpgrade] = useState(true);
  const saved = scenarioRows(input, null, true);
  const rows = scenarioRows(input, whatIfPriceMinor, keepUpgrade);

  const observedPrice = input.replacement?.price.value?.amountMinor ?? null;
  const sliderMax = observedPrice !== null ? Math.round(observedPrice * 1.5) : 0;

  return (
    <main>
      <h1>Plan impact</h1>
      {rows.length === 0 && (
        <p>
          Add your envelope and your trip costs to see the effect. <button type="button">Go to Capture</button>
        </p>
      )}
      {rows.map((row, i) => {
        const suffix = row.removedComponentIds.length > 0 ? `-${row.removedComponentIds.join('+')}` : '';
        return (
          <div key={`${row.optionId}-${i}`} className="scenario-bar">
            <span data-testid={`scenario-${row.optionId}${suffix}-state`}>
              {row.optionId}: {row.state}
              {row.withdrawnReason !== null && ` — Withdrawn: the upgrade refund ended.`}
            </span>
            <span data-testid={`scenario-${row.optionId}${suffix}-remaining`}>
              {row.remaining === null ? 'unknown' : formatMoney(row.remaining)}
            </span>
          </div>
        );
      })}
      {input.repairQuote !== null && input.repairQuote.validUntil !== null && input.repairQuote.validUntil < input.now && (
        <p>
          Stale — The quote ended on {input.repairQuote.validUntil}.
        </p>
      )}
      <label>
        Replacement price
        <input
          type="range"
          role="slider"
          min={0}
          max={sliderMax}
          step={100}
          value={whatIfPriceMinor ?? observedPrice ?? 0}
          onChange={(e) => setWhatIfPriceMinor(Number(e.target.value))}
        />
      </label>
      <input
        type="number"
        aria-label="Replacement price number"
        value={whatIfPriceMinor ?? observedPrice ?? 0}
        onChange={(e) => setWhatIfPriceMinor(Number(e.target.value))}
      />
      {whatIfPriceMinor !== null && whatIfPriceMinor !== observedPrice && <p>What-if price</p>}
      <label>
        Keep the upgrade
        <input type="checkbox" role="switch" checked={keepUpgrade} onChange={(e) => setKeepUpgrade(e.target.checked)} />
      </label>
      {input.trip.some((c) => c.locked) && <p>Lock trip dates — locked parts of the trip are never removed by a suggestion.</p>}
      <button
        type="button"
        onClick={() => {
          setWhatIfPriceMinor(null);
          setKeepUpgrade(true);
        }}
      >
        Undo
      </button>
      <output hidden>{saved.length}</output>
    </main>
  );
}
