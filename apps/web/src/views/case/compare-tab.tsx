import { DataClientContext, MaskContext } from '@lifeos/openui-lib';
import { usePrivateDisplay } from '../../private-display.js';
import { caseDataClient } from '../../chat/parts/case-data-client.js';
import { Button } from '../../components/ui/button.js';
import { useMemo, useState } from 'react';
import type { Offer as StoredOffer } from '@lifeos/contracts';
import { Compare, type CompareActionName, type Offer } from '../../features/first-case/compare.js';
import { apiPatch, apiPost, describeFailure, withRevision } from '../../api.js';
import { go } from '../../router.js';
import { boardIds, offerIncomplete, type CaseTabProps } from './case-data.js';
import { FALLBACK_REASONS, lookup as copyFor } from '../../chat/copy.js';
import { OfferForm } from './offer-form.js';
import { WatchForm } from './watch-form.js';

export function toCompareOffer(o: StoredOffer): Offer {
  return {
    id: o.id,
    store: o.seller,
    condition: o.condition,
    model: o.title,
    amountMinor: o.price.value?.amountMinor ?? 0,
    currency: o.price.value?.currency ?? 'XXX',
    observedAt: o.price.observedAt ?? o.fetchedAt,
    // The same rule as the engine: price and delivery are needed; installation and discount
    // count as nothing when left out.
    incomplete: offerIncomplete(o),
    excluded: o.excluded,
    possibleVariantMatch: o.match === 'possible',
    hasLink: o.url !== null,
  };
}

type ScreenReply = { fallback: true; reason: string } | { fallback: false; program: string };

export function CompareTab(props: CaseTabProps) {
  const { transport, data, reload } = props;
  const [note, setNote] = useState<string | null>(null);
  const [program, setProgram] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const client = useMemo(() => caseDataClient(data, transport, reload), [data, transport, reload]);
  const hidden = usePrivateDisplay();

  const lookup = async (): Promise<void> => {
    setBusy(true);
    setNote('Looking up prices…');
    const res = await apiPost(transport, `/v1/cases/${data.case.id}/lookups/price`, {});
    setBusy(false);
    if (res.ok) {
      setNote('Prices looked up. Every call is listed in the receipt.');
      reload();
    } else {
      setNote(res.code === 'NOT_SET_UP' ? 'Price lookup is not set up: add a Monid key in Settings, or enter an offer below.' : describeFailure(res));
    }
  };
  const generate = async (): Promise<void> => {
    setBusy(true);
    setNote('Generating a layout…');
    const res = await apiPost<ScreenReply>(transport, `/v1/cases/${data.case.id}/screen`, {});
    setBusy(false);
    if (!res.ok) return setNote(describeFailure(res));
    setNote(null);
    if (res.data.fallback) return setNote(`No generated layout. ${copyFor(FALLBACK_REASONS, res.data.reason)} The standard table below shows the same facts.`);
    setProgram(res.data.program);
  };
  const onAction = (name: CompareActionName, params: Readonly<Record<string, unknown>>): void => {
    const offer = data.offers.find((o) => o.id === params['offerId'] || o.id === params['sourceId']);
    if (name === 'exclude_offer' && offer !== undefined) {
      void apiPatch(transport, withRevision(`/v1/cases/${data.case.id}/offers/${offer.id}`, offer.revision), { excluded: !offer.excluded }).then((res) =>
        res.ok ? reload() : setNote(describeFailure(res)),
      );
    } else if (name === 'open_evidence' && offer !== undefined) {
      if (offer.url !== null) window.open(offer.url, '_blank', 'noopener,noreferrer');
      else setNote(`${offer.seller} was entered by you and has no link.`);
    } else if (name === 'refresh_lookup') {
      void lookup();
    } else if (name === 'decide') {
      go({ name: 'case', id: data.case.id, tab: 'decide' });
    }
  };

  return (
    <div className="lo-case-tab">
      {/* With no offers the empty state carries both choices; the bar appears once there is something to refresh. */}
      {data.offers.length > 0 ? (
        <div className="mb-4 flex flex-wrap gap-2">
          <Button size="sm" disabled={busy} onClick={() => void lookup()}>
            Look up prices
          </Button>
          <Button size="sm" disabled={busy} onClick={() => void generate()}>
            Generate a layout
          </Button>
        </div>
      ) : null}
      {note !== null ? <p role="status">{note}</p> : null}
      {/* The generated components read their figures from the stored case, as in the thread. */}
      <MaskContext.Provider value={hidden}>
        <DataClientContext.Provider value={client}>
          <Compare
            offers={data.offers.map(toCompareOffer)}
            program={program}
            allowedIds={boardIds(data)}
            onAction={onAction}
            onLookup={() => void lookup()}
            onEnterFigure={() => document.getElementById('enter-offer')?.querySelector('input')?.focus()}
          />
        </DataClientContext.Provider>
      </MaskContext.Provider>
      <OfferForm {...props} formId="enter-offer" />
      <WatchForm {...props} />
    </div>
  );
}
