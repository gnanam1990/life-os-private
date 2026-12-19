import { useState } from 'react';
import type { Offer as StoredOffer } from '@lifeos/contracts';
import { Compare, type CompareActionName, type Offer } from '../../features/first-case/compare.js';
import { apiPatch, apiPost, describeFailure, withRevision } from '../../api.js';
import { go } from '../../router.js';
import type { CaseTabProps } from './case-data.js';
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
    incomplete: [o.price, o.delivery, o.installation].some((m) => m.value === null),
    excluded: o.excluded,
    possibleVariantMatch: o.match === 'possible',
  };
}

type ScreenReply = { fallback: true; reason: string } | { fallback: false; program: string };

export function CompareTab(props: CaseTabProps) {
  const { transport, data, reload } = props;
  const [note, setNote] = useState<string | null>(null);
  const [program, setProgram] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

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
    const res = await apiPost<ScreenReply>(transport, `/v1/cases/${data.case.id}/screen`, {});
    setBusy(false);
    if (!res.ok) return setNote(describeFailure(res));
    if (res.data.fallback) return setNote(`No generated layout (${res.data.reason}). The standard table below shows the same facts.`);
    setProgram(res.data.program);
  };
  const onAction = (name: CompareActionName, params: Readonly<Record<string, unknown>>): void => {
    const offer = data.offers.find((o) => o.id === params['offerId'] || o.id === params['sourceId']);
    if (name === 'exclude_offer' && offer !== undefined) {
      void apiPatch(transport, withRevision(`/v1/cases/${data.case.id}/offers/${offer.id}`, offer.revision), { excluded: !offer.excluded }).then((res) =>
        res.ok ? reload() : setNote(describeFailure(res)),
      );
    } else if (name === 'open_evidence' && offer !== undefined) {
      window.open(offer.url, '_blank', 'noopener,noreferrer');
    } else if (name === 'refresh_lookup') {
      void lookup();
    } else if (name === 'decide') {
      go({ name: 'case', id: data.case.id, tab: 'decide' });
    }
  };

  return (
    <div className="lo-case-tab">
      <div>
        <button type="button" disabled={busy} onClick={() => void lookup()}>Look up prices</button>{' '}
        <button type="button" disabled={busy || data.offers.length === 0} onClick={() => void generate()}>Generate a layout</button>
      </div>
      {note !== null ? <p role="status">{note}</p> : null}
      <Compare
        offers={data.offers.map(toCompareOffer)}
        program={program}
        onAction={onAction}
        onLookup={() => void lookup()}
        onEnterFigure={() => document.getElementById('enter-offer')?.querySelector('input')?.focus()}
      />
      <OfferForm {...props} />
      <WatchForm {...props} />
    </div>
  );
}
