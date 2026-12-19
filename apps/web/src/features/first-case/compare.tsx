import { Renderer, type ActionEvent } from '@openuidev/react-lang';
import { library } from '@lifeos/openui-lib';
import { filterStatements, validateProgram } from '@lifeos/openui-lib/server';
import { formatMoney } from '@lifeos/core';

// The five action names a generated program may raise (TDD 6.1). Anything
// else from the renderer is ignored.
export type CompareActionName = 'decide' | 'open_evidence' | 'mark_opinion_not_useful' | 'refresh_lookup' | 'exclude_offer';
const ALLOWED_ACTIONS: ReadonlySet<string> = new Set<CompareActionName>([
  'decide',
  'open_evidence',
  'mark_opinion_not_useful',
  'refresh_lookup',
  'exclude_offer',
]);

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
  /** One of the five allowed actions, raised by the generated layout or a fixed control. */
  onAction?: (name: CompareActionName, params: Readonly<Record<string, unknown>>) => void;
  /** "Look up prices" in the empty state. */
  onLookup?: () => void;
  /** "Enter a figure" in the empty state. */
  onEnterFigure?: () => void;
}

export function isAllowedAction(event: ActionEvent): event is ActionEvent & { type: CompareActionName } {
  return ALLOWED_ACTIONS.has(event.type);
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

function StandardCompare(props: CompareProps & { cheapest: Offer | null }) {
  return (
    <section>
      <h1>Standard view</h1>
      <p>The generated layout could not be validated. This fixed view shows the same facts.</p>
      <OfferTable {...props} conflicts={props.conflicts ?? []} />
    </section>
  );
}

export function Compare(props: CompareProps) {
  const { offers, program, parseFailed = false, conflicts = [], onAction } = props;
  const cheapest = cheapestRankable(offers, conflicts);

  // A failed parse falls back to the standard view; the screen is never blank.
  if (parseFailed) return <StandardCompare {...props} cheapest={cheapest} />;

  if (program !== null) {
    const filtered = filterStatements(program);
    const verdict = validateProgram(filtered, new Set(offers.map((o) => o.id)), {});
    if (!verdict.ok) return <StandardCompare {...props} cheapest={cheapest} />;
    return (
      <section>
        <div data-testid="openui-renderer">
          <Renderer
            library={library}
            response={filtered}
            onAction={(event) => {
              if (isAllowedAction(event)) onAction?.(event.type, event.params ?? {});
            }}
          />
        </div>
      </section>
    );
  }

  return (
    <section>
      <OfferTable {...props} cheapest={cheapest} conflicts={conflicts} />
    </section>
  );
}

function timeOf(iso: string): string {
  return iso.slice(11, 16);
}

function OfferTable({
  offers,
  cheapest,
  conflicts,
  onAction,
  onLookup,
  onEnterFigure,
}: CompareProps & { cheapest: Offer | null; conflicts: readonly { offerA: string; offerB: string }[] }) {
  if (offers.length === 0) {
    return (
      <p>
        No offers yet. Run a price lookup, or enter a figure by hand.{' '}
        <button type="button" onClick={onLookup}>Look up prices</button>{' '}
        <button type="button" onClick={onEnterFigure}>Enter a figure</button>
      </p>
    );
  }
  const conflictIds = new Set(conflicts.flatMap((c) => [c.offerA, c.offerB]));
  return (
    <div>
      <table>
        <thead>
          <tr>
            <th scope="col">Store</th>
            <th scope="col">Price (time seen)</th>
            <th scope="col">Condition</th>
            <th scope="col">Notes</th>
            {onAction !== undefined ? <th scope="col">Actions</th> : null}
          </tr>
        </thead>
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
              {onAction !== undefined ? (
                <td>
                  <button type="button" onClick={() => onAction('open_evidence', { sourceId: o.id })}>
                    Open the source of {o.store}
                  </button>
                  <button type="button" onClick={() => onAction('exclude_offer', { offerId: o.id, excluded: !o.excluded })}>
                    {o.excluded ? `Include ${o.store} again` : `Exclude ${o.store}`}
                  </button>
                </td>
              ) : null}
            </tr>
          ))}
        </tbody>
      </table>
      {cheapest !== null && <p data-testid="cheapest">Cheapest complete offer: {cheapest.store}</p>}
    </div>
  );
}
