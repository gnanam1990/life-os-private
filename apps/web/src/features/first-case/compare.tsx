import { Renderer } from '@openuidev/react-lang';
import { library } from '@lifeos/openui-lib';
import { filterStatements, validateProgram } from '@lifeos/openui-lib/server';
import { formatMoney } from '@lifeos/core';

const ALLOWED_ACTIONS = new Set(['decide', 'open_evidence', 'mark_opinion_not_useful', 'refresh_lookup', 'exclude_offer']);

export interface Offer {
  id: string;
  store: string;
  condition: string;
  model: string;
  amountMinor: number;
  currency: string;
  observedAt: string;
  incomplete: boolean;
  excluded: boolean;
  possibleVariantMatch: boolean;
}

export interface CompareProps {
  offers: readonly Offer[];
  /** The model's program for this screen, or null when it has not run yet. */
  program: string | null;
  /** True when the program failed validation twice: the standard view takes over. */
  parseFailed?: boolean;
  /** Pairs of offers whose sources disagree on price. */
  conflicts?: readonly { offerA: string; offerB: string }[];
}

function cheapestRankable(offers: readonly Offer[], conflicts: readonly { offerA: string; offerB: string }[]): Offer | null {
  // Disputed prices are never preferred, and only like-for-like new offers rank.
  const disputed = new Set(conflicts.flatMap((c) => [c.offerA, c.offerB]));
  const rankable = offers.filter(
    (o) => !o.incomplete && !o.excluded && !o.possibleVariantMatch && !disputed.has(o.id) && o.condition === 'new',
  );
  if (rankable.length === 0) return null;
  let best = rankable[0]!;
  for (const o of rankable) if (o.amountMinor < best.amountMinor) best = o;
  return best;
}

export function Compare({ offers, program, parseFailed = false, conflicts = [] }: CompareProps) {
  const cheapest = cheapestRankable(offers, conflicts);

  if (parseFailed || program === null) {
    // A failed parse falls back to the standard view; the screen is never blank.
    if (parseFailed) {
      return (
        <main>
          <h1>Standard view</h1>
          <p>The generated layout could not be validated. This fixed view shows the same facts.</p>
          <OfferTable offers={offers} cheapest={cheapest} conflicts={conflicts} />
        </main>
      );
    }
  }

  if (program !== null) {
    const filtered = filterStatements(program);
    const verdict = validateProgram(filtered, new Set(offers.map((o) => o.id)), {});
    if (verdict.ok) {
      return (
        <main>
          <div data-testid="openui-renderer">
            <Renderer
              library={library}
              response={filtered}
              onAction={(event) => {
                if (event.type === 'custom_action' && !ALLOWED_ACTIONS.has(event.name)) return;
              }}
            />
          </div>
        </main>
      );
    }
    return (
      <main>
        <h1>Standard view</h1>
        <p>The generated layout could not be validated. This fixed view shows the same facts.</p>
        <OfferTable offers={offers} cheapest={cheapest} conflicts={conflicts} />
      </main>
    );
  }

  return (
    <main>
      <OfferTable offers={offers} cheapest={cheapest} conflicts={conflicts} />
    </main>
  );
}

function timeOf(iso: string): string {
  return iso.slice(11, 16);
}

function OfferTable({ offers, cheapest, conflicts }: { offers: readonly Offer[]; cheapest: Offer | null; conflicts: readonly { offerA: string; offerB: string }[] }) {
  if (offers.length === 0) {
    return (
      <p>
        No offers yet. Run a price lookup, or enter a figure by hand. <button type="button">Look up prices</button>{' '}
        <button type="button">Enter a figure</button>
      </p>
    );
  }
  const conflictIds = new Set(conflicts.flatMap((c) => [c.offerA, c.offerB]));
  return (
    <div>
      <table>
        <tbody>
          {offers.map((o) => (
            <tr key={o.id} data-testid={conflictIds.has(o.id) ? `conflict-${o.id}` : `offer-${o.id}`}>
              <td>{o.store}</td>
              <td>
                {formatMoney({ amountMinor: o.amountMinor, currency: o.currency })} ({timeOf(o.observedAt)})
              </td>
              <td>{o.condition}</td>
              <td>
                {o.possibleVariantMatch && 'Different variant'}
                {o.excluded && 'Excluded'}
                {o.incomplete && 'Incomplete — Not ranked'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {cheapest !== null && <p data-testid="cheapest">Cheapest complete offer: {cheapest.store}</p>}
    </div>
  );
}
