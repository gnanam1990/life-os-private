import { useState } from 'react';
import type { EngineInput, ScenarioOutput } from '@lifeos/core';
import { buildPurchaseScenarios, buildScenarios } from '@lifeos/core';
import { Amount, majorUnitsText } from '../../components/ui/amount.js';
import { optionWord, toMinor } from '../../views/case/case-data.js';
import { ValueLabel } from '../../components/ui/value-label.js';
import { StateChip } from '../../components/ui/chip.js';

export type PlanTemplate = 'repair_or_replace' | 'buy_or_wait';

export interface PlanImpactProps {
  input: EngineInput;
  /** Which calculation the case runs; its options name every row and control. */
  template?: PlanTemplate;
  /** The owner's name for each trip component, by ID ("hotel upgrade"). */
  componentNames?: Readonly<Record<string, string>>;
  /** Called only if a model call happens; slider/toggle must never call it. */
  onModelCall?: () => void;
}

/** The trip parts a scenario may drop: optional (not locked) and switched on. */
function removableParts(input: EngineInput) {
  return input.trip.filter((c) => !c.locked && c.enabled);
}

function nameOf(id: string, names: Readonly<Record<string, string>>): string {
  return names[id] ?? id.replace(/_/g, ' ');
}

/** "Keep hotel upgrade", from the case's own optional part; one line for several. */
function keepLabel(input: EngineInput, names: Readonly<Record<string, string>>): string {
  const parts = removableParts(input);
  const only = parts[0];
  return parts.length === 1 && only !== undefined ? `Keep ${nameOf(only.id, names)}` : 'Keep the optional trip parts';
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

function scenarioRows(input: EngineInput, template: PlanTemplate, whatIfPriceMinor: number | null, keepUpgrade: boolean): readonly ScenarioOutput[] {
  let merged = input;
  if (whatIfPriceMinor !== null && input.replacement !== null) {
    merged = { ...input, replacement: { ...input.replacement, price: { ...input.replacement.price, value: { amountMinor: whatIfPriceMinor, currency: input.currency } } } };
  }
  if (template === 'buy_or_wait') return buildPurchaseScenarios(merged);
  const rows = buildScenarios(merged);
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

export function PlanImpact({ input, template = 'repair_or_replace', componentNames = {}, onModelCall }: PlanImpactProps) {
  void onModelCall;
  const [whatIfPriceMinor, setWhatIfPriceMinor] = useState<number | null>(null);
  const [keepUpgrade, setKeepUpgrade] = useState(true);
  // What the owner is typing in the price field, in whole units ("32,000"); null shows the
  // current figure. The engine still gets minor units.
  const [priceText, setPriceText] = useState<string | null>(null);
  const saved = scenarioRows(input, template, null, true);
  const rows = scenarioRows(input, template, whatIfPriceMinor, keepUpgrade);
  // The core leaves every remaining amount unknown when no budget is stored.
  const budgetMissing = input.envelope === null;
  // The core prices a replacement only with its delivery fee (T04); say which figure is missing.
  const deliveryMissing = template === 'repair_or_replace' && input.replacement !== null && input.replacement.price.value !== null && input.replacement.delivery.value === null;
  const canDropParts = template === 'repair_or_replace' && removableParts(input).length > 0;
  const priceWords = template === 'buy_or_wait' ? 'Price' : 'Replacement price';

  const observedPrice = input.replacement?.price.value?.amountMinor ?? null;
  const sliderMax = observedPrice !== null ? Math.round(observedPrice * 1.5) : 0;

  return (
    <section>
      <h1>Plan impact</h1>
      {budgetMissing && rows.length > 0 ? <BudgetMissingNote /> : null}
      {deliveryMissing && rows.length > 0 ? (
        <p className="m-0 flex flex-wrap items-center gap-2 text-small text-ink-2">
          <ValueLabel label="missing" />
          <span>{optionWord('replace')} is incomplete: the delivery fee is missing. Add it to the offer in Compare, 0 if delivery is free.</span>
        </p>
      ) : null}
      {rows.length === 0 && (
        <p>
          Add your envelope and your trip costs to see the effect. <button type="button">Go to Capture</button>
        </p>
      )}
      {rows.length > 0 && (
        <ul aria-label="Scenarios" className="lo-scenarios">
          {rows.map((row, i) => {
            const suffix = row.removedComponentIds.length > 0 ? `-${row.removedComponentIds.join('+')}` : '';
            const removed = row.removedComponentIds.map((id) => nameOf(id, componentNames)).join(' and ');
            return (
              <li key={`${row.optionId}-${i}`} className="scenario-bar">
                <span className="flex min-w-0 flex-col gap-1">
                  <span className="font-medium text-ink">
                    {optionWord(row.optionId)}
                    {removed !== '' ? <span className="font-normal text-ink-2"> without {removed}</span> : null}
                  </span>
                  <span data-testid={`scenario-${row.optionId}${suffix}-state`} className="flex flex-wrap items-center gap-2">
                    <StateChip state={row.state} />
                    {row.withdrawnReason !== null && (
                      <span className="text-small text-ink-2">
                        {row.withdrawnReason === 'refund_expired' ? `Withdrawn: the refund for ${removed} ended.` : `Withdrawn: no refund is confirmed for ${removed}.`}
                      </span>
                    )}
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
        {priceWords}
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
        {priceWords} ({input.currency})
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
      {canDropParts ? (
        <label>
          {keepLabel(input, componentNames)}
          <input type="checkbox" role="switch" checked={keepUpgrade} onChange={(e) => setKeepUpgrade(e.target.checked)} />
        </label>
      ) : null}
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
