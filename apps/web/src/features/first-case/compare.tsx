import { Renderer, type ActionEvent } from '@openuidev/react-lang';
import { library } from '@lifeos/openui-lib';
import { filterStatements, validateProgram } from '@lifeos/openui-lib/server';
import { displayMoney } from '../../components/ui/amount.js';
import { Masked } from '../../components/ui/masked.js';
import { usePrivateDisplay } from '../../private-display.js';
import { timeOfDay } from '../../chat/format.js';
import { StandardNote } from '../../components/ui/standard-note.js';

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
  /** False for an owner-entered quote with no link; its source cannot be opened. */
  hasLink?: boolean;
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
  /**
   * The record IDs the program may name, the same set the server's pipeline allowed (the case,
   * its offers and watches, its options). Without it only the offer IDs are allowed.
   */
  allowedIds?: ReadonlySet<string>;
  /** "Look up prices" in the empty state. */
  onLookup?: () => void;
  /** "Enter a figure" in the empty state. */
  onEnterFigure?: () => void;
}

export function isAllowedAction(event: ActionEvent): event is ActionEvent & { type: CompareActionName } {
  return ALLOWED_ACTIONS.has(event.type);
}

/** The offers that rank, cheapest first. Disputed prices never rank; only like-for-like new offers do. */
function rankedOffers(offers: readonly Offer[], conflicts: readonly { offerA: string; offerB: string }[]): Offer[] {
  const disputed = new Set(conflicts.flatMap((c) => [c.offerA, c.offerB]));
  return offers
    .filter((o) => !o.incomplete && !o.excluded && !o.possibleVariantMatch && !disputed.has(o.id) && o.condition === 'new')
    .sort((a, b) => a.amountMinor - b.amountMinor);
}

function cheapestRankable(offers: readonly Offer[], conflicts: readonly { offerA: string; offerB: string }[]): Offer | null {
  return rankedOffers(offers, conflicts)[0] ?? null;
}

// The owner may leave the store out of a hand-entered offer; the record then holds this word.
// Kept equal to STORE_NOT_GIVEN in views/case/offer-form.tsx (a test checks the line).
const NO_STORE = 'Not given';

/** "Cheapest complete offer: Front loader 8 kg, 32,000.00 INR at Croma"; no store, no "at". */
function CheapestLine({ offer }: { offer: Offer }) {
  const store = offer.store.trim();
  const named = store !== '' && store !== NO_STORE;
  return (
    <p data-testid="cheapest">
      Cheapest complete offer:{' '}
      <Masked>{offer.model.trim() !== '' ? `${offer.model}, ` : ''}{displayMoney({ amountMinor: offer.amountMinor, currency: offer.currency })}</Masked>
      {named ? <> at <Masked>{store}</Masked></> : null}
    </p>
  );
}

function StandardCompare(props: CompareProps & { cheapest: Offer | null }) {
  return (
    <section>
      <StandardNote reason="The generated layout did not pass its checks. This fixed view shows the same facts." className="mb-4" />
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
    const verdict = validateProgram(filtered, new Set(props.allowedIds ?? offers.map((o) => o.id)), {});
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

/** The time the price was seen, on this device's clock (the stored value is UTC). */
function timeOf(iso: string): string {
  return Number.isNaN(Date.parse(iso)) ? iso.slice(11, 16) : timeOfDay(iso);
}

function OfferTable({
  offers,
  cheapest,
  conflicts,
  onAction,
  onLookup,
  onEnterFigure,
}: CompareProps & { cheapest: Offer | null; conflicts: readonly { offerA: string; offerB: string }[] }) {
  // A store is a counterparty: masked in button names too with private display on (04-UIUX-SPEC 12).
  const hidden = usePrivateDisplay();
  const storeOf = (o: Offer): string => (hidden ? 'this offer' : o.store);
  if (offers.length === 0) {
    return (
      <div className="lo-empty-note flex flex-col items-start gap-3">
        <p className="m-0">No offers yet. Run a price lookup, or enter a figure by hand.</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={onLookup}>Look up prices</button>
          <button type="button" onClick={onEnterFigure}>Enter a figure</button>
        </div>
      </div>
    );
  }
  const conflictIds = new Set(conflicts.flatMap((c) => [c.offerA, c.offerB]));
  const ranked = rankedOffers(offers, conflicts);
  const rankOf = (o: Offer): string => {
    const at = ranked.findIndex((r) => r.id === o.id);
    return at < 0 ? 'Not ranked' : `Rank ${at + 1} of ${ranked.length}`;
  };
  // Item, then the total with its completeness and rank, then where. The order keeps the narrow
  // layout in legacy.css (item bold, total right-aligned) reading the same way.
  return (
    <div>
      <table className="lo-offers-table">
        <thead>
          <tr>
            <th scope="col">Item</th>
            <th scope="col">Total (time seen), completeness, rank</th>
            <th scope="col">Store</th>
            <th scope="col">Condition</th>
            <th scope="col">Notes</th>
            {onAction !== undefined ? <th scope="col">Actions</th> : null}
          </tr>
        </thead>
        <tbody>
          {offers.map((o) => (
            <tr key={o.id} data-testid={conflictIds.has(o.id) ? `conflict-${o.id}` : `offer-${o.id}`}>
              <td>{o.model.trim() !== '' ? <Masked>{o.model}</Masked> : NO_STORE}</td>
              <td className="figures" data-testid={`total-${o.id}`}>
                <Masked className="whitespace-nowrap">{displayMoney({ amountMinor: o.amountMinor, currency: o.currency })}</Masked>{' '}
                <span className="whitespace-nowrap text-ink-2">({timeOf(o.observedAt)})</span>
                <span className="block text-small text-ink-2">
                  {o.incomplete ? 'Incomplete' : 'Complete'} · {rankOf(o)}
                </span>
              </td>
              <td><Masked>{o.store}</Masked></td>
              <td>{o.condition}</td>
              <td>
                {o.possibleVariantMatch && 'Different variant'}
                {o.excluded && 'Excluded'}
                {o.incomplete && 'Missing its delivered total.'}
              </td>
              {onAction !== undefined ? (
                <td>
                  <span className="flex flex-wrap gap-2">
                    {o.hasLink === false ? (
                      <span className="text-small text-ink-2">Entered by you</span>
                    ) : (
                      <button type="button" aria-label={`Open the source of ${storeOf(o)}`} onClick={() => onAction('open_evidence', { sourceId: o.id })}>
                        Source
                      </button>
                    )}
                    <button type="button" aria-label={o.excluded ? `Include ${storeOf(o)} again` : `Exclude ${storeOf(o)}`} onClick={() => onAction('exclude_offer', { offerId: o.id, excluded: !o.excluded })}>
                      {o.excluded ? 'Include' : 'Exclude'}
                    </button>
                  </span>
                </td>
              ) : null}
            </tr>
          ))}
        </tbody>
      </table>
      {cheapest !== null && <CheapestLine offer={cheapest} />}
    </div>
  );
}
