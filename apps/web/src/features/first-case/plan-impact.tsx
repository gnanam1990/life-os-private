import { useState } from 'react';
import type { EngineInput, ScenarioOutput } from '@lifeos/core';
import { preview } from '@lifeos/core';
import { Amount, majorUnitsText } from '../../components/ui/amount.js';
import { shownScenario, toMinor } from '../../views/case/case-data.js';
import { ValueLabel } from '../../components/ui/value-label.js';
import { StateChip } from '../../components/ui/chip.js';

export interface PlanImpactProps {
  input: EngineInput;
  /** Called only if a model call happens; slider/toggle must never call it. */
  onModelCall?: () => void;
  /** No budget is stored: remaining amounts are unknown, not a shortfall. */
  budgetMissing?: boolean;
}

/** Said wherever remaining amounts are shown for a case with no budget. */
export function BudgetMissingNote() {
  return (
    <p className="m-0 flex flex-wrap items-center gap-2 text-small text-ink-2">
      <ValueLabel label="missing" />
      <span>No budget is set, so what each option leaves is unknown. Add it in Capture.</span>
    </p>
  );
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
    const variants = rows.filter((r) => r.optionId === 'replace' && r.removedComponentIds.length > 0);
    if (variants.length > 0) {
      // The replace bar becomes the strongest refund-adjusted scenario; other
      // refund alternatives stay visible, and the substituted one is not
      // repeated.
      const best = variants.reduce((a, b) => {
        const ar = a.remaining?.amountMinor ?? Number.NEGATIVE_INFINITY;
        const br = b.remaining?.amountMinor ?? Number.NEGATIVE_INFINITY;
        return br > ar ? b : a;
      });
      return rows
        .filter((r) => r !== best)
        .map((r) => (r.optionId === 'replace' && r.removedComponentIds.length === 0 ? { ...best, removedComponentIds: [] } : r));
    }
  }
  return rows;
}

export function PlanImpact({ input, onModelCall, budgetMissing = false }: PlanImpactProps) {
  void onModelCall;
  const [whatIfPriceMinor, setWhatIfPriceMinor] = useState<number | null>(null);
  const [keepUpgrade, setKeepUpgrade] = useState(true);
  // What the owner is typing in the price field, in whole units ("32,000"); null shows the
  // current figure. The engine still gets minor units.
  const [priceText, setPriceText] = useState<string | null>(null);
  const saved = scenarioRows(input, null, true);
  const rows = scenarioRows(input, whatIfPriceMinor, keepUpgrade).map((r) => shownScenario(r, budgetMissing));

  const observedPrice = input.replacement?.price.value?.amountMinor ?? null;
  const sliderMax = observedPrice !== null ? Math.round(observedPrice * 1.5) : 0;

  return (
    <section>
      <h1>Plan impact</h1>
      {budgetMissing && rows.length > 0 ? <BudgetMissingNote /> : null}
      {rows.length === 0 && (
        <p>
          Add your envelope and your trip costs to see the effect. <button type="button">Go to Capture</button>
        </p>
      )}
      {rows.length > 0 && (
        <ul aria-label="Scenarios" className="lo-scenarios">
          {rows.map((row, i) => {
            const suffix = row.removedComponentIds.length > 0 ? `-${row.removedComponentIds.join('+')}` : '';
            const name = row.optionId.charAt(0).toUpperCase() + row.optionId.slice(1);
            return (
              <li key={`${row.optionId}-${i}`} className="scenario-bar">
                <span className="flex min-w-0 flex-col gap-1">
                  <span className="font-medium text-ink">
                    {name}
                    {row.removedComponentIds.length > 0 ? <span className="font-normal text-ink-2"> without {row.removedComponentIds.join(' and ')}</span> : null}
                  </span>
                  <span data-testid={`scenario-${row.optionId}${suffix}-state`} className="flex flex-wrap items-center gap-2">
                    <StateChip state={row.state} />
                    {row.withdrawnReason !== null && <span className="text-small text-ink-2">Withdrawn: the upgrade refund ended.</span>}
                  </span>
                </span>
                <span data-testid={`scenario-${row.optionId}${suffix}-remaining`} className="text-right">
                  {row.remaining === null ? <span className="text-ink-2">Unknown</span> : <Amount value={row.remaining} size="card" />}
                </span>
              </li>
            );
          })}
        </ul>
      )}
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
          onChange={(e) => {
            setPriceText(null);
            setWhatIfPriceMinor(Number(e.target.value));
          }}
        />
      </label>
      <label>
        Replacement price ({input.currency})
        <input
          type="text"
          inputMode="decimal"
          autoComplete="off"
          className="figures"
          value={priceText ?? majorUnitsText(whatIfPriceMinor ?? observedPrice ?? 0)}
          onChange={(e) => {
            setPriceText(e.target.value);
            const minor = toMinor(e.target.value);
            if (minor !== null) setWhatIfPriceMinor(minor);
          }}
          onBlur={() => setPriceText(null)}
        />
      </label>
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
          setPriceText(null);
          setKeepUpgrade(true);
        }}
      >
        Undo
      </button>
      <output hidden>{saved.length}</output>
    </section>
  );
}
