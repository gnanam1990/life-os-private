import type { DataClient } from '@lifeos/openui-lib';

type OfferRecord = NonNullable<Awaited<ReturnType<DataClient['offer']>>>;
type OptionRecord = Awaited<ReturnType<DataClient['caseOptions']>>[number];
import { apiPatch, withRevision } from '../../api.js';
import type { Transport } from '../../transport.js';
import { OWNER_ENTERED_SOURCE } from '@lifeos/contracts';
import { caseOptionIds, caseScenarios, offerIncomplete, optionWord, type CasePayload } from '../../views/case/case-data.js';

// The DataClient a generated board in the thread loads its figures from. Every value comes
// from the stored case the page already holds (GET /v1/cases/{id}) or is computed from it in
// code; the program only names IDs. A record the case does not hold answers null, and the
// component shows "Incomplete".

const label = optionWord;

// Where an offer with no link came from: the owner typed it (a shop's spoken quote).
const ENTERED_BY_YOU = 'Entered by you';

function offerRecord(o: CasePayload['offers'][number]): OfferRecord {
  const price = o.price.value;
  let source = o.url ?? ENTERED_BY_YOU;
  if (o.url !== null) {
    try {
      source = new URL(o.url).hostname;
    } catch {
      // A stored URL that does not parse is shown as stored.
    }
  }
  return {
    id: o.id,
    amountMinor: price?.amountMinor ?? 0,
    currency: price?.currency ?? '',
    store: o.seller,
    condition: o.condition,
    ...(o.rating !== undefined && o.rating !== null ? { rating: o.rating } : {}),
    observedAt: o.price.observedAt ?? o.fetchedAt,
    source,
    // The same rule as the Compare table and the engine: a missing price or delivery.
    incomplete: offerIncomplete(o),
    excluded: o.excluded,
    possibleVariantMatch: o.match !== 'exact',
  };
}

export function caseDataClient(payload: CasePayload, transport: Transport, reload: () => void): DataClient {
  const sameCase = (caseId: string) => caseId === payload.case.id;
  return {
    async evidence(id) {
      const offer = payload.offers.find((o) => o.id === id);
      if (offer === undefined) return null;
      const kind = offer.sourceEndpoint === OWNER_ENTERED_SOURCE ? 'owner_entered' : 'observed';
      return { id, kind, label: offer.title ?? offer.seller, source: offerRecord(offer).source, observedAt: offerRecord(offer).observedAt };
    },
    async caseOptions(caseId) {
      if (!sameCase(caseId)) return [];
      const scenarios = new Map(caseScenarios(payload).map((s) => [s.optionId, s]));
      return caseOptionIds(payload).map((id): OptionRecord => {
        const reason = scenarios.get(id)?.withdrawnReason ?? null;
        return reason === null ? { id, label: label(id), valid: true } : { id, label: label(id), valid: false, invalidReason: reason };
      });
    },
    async offer(id) {
      const offer = payload.offers.find((o) => o.id === id);
      return offer === undefined ? null : offerRecord(offer);
    },
    async repairShop() {
      return null;
    },
    async scenarios(caseId) {
      if (!sameCase(caseId)) return [];
      return caseScenarios(payload).map((s) => ({
        id: s.optionId,
        label: label(s.optionId),
        ...(s.remaining !== null ? { remainingMinor: s.remaining.amountMinor, currency: s.remaining.currency } : {}),
        state: s.state,
        ...(s.withdrawnReason !== null ? { withdrawnReason: s.withdrawnReason } : {}),
      }));
    },
    async tripComponents(caseId) {
      if (!sameCase(caseId)) return [];
      return payload.tripComponents.map((c) => ({
        id: c.id,
        label: c.name,
        locked: c.locked,
        ...(c.refundableUntil !== null ? { refundEndDate: c.refundableUntil.slice(0, 10) } : {}),
      }));
    },
    async timelineEvents(caseId) {
      if (!sameCase(caseId)) return [];
      return [
        { id: payload.case.id, date: payload.case.createdAt.slice(0, 10), label: 'Case opened' },
        ...payload.documents.map((d) => ({ id: d.id, date: d.createdAt.slice(0, 10), label: 'Document added' })),
        ...(payload.decision !== null ? [{ id: payload.decision.id, date: payload.decision.createdAt.slice(0, 10), label: 'Decision recorded' }] : []),
      ];
    },
    async watch(id) {
      const w = payload.watches.find((x) => x.id === id);
      if (w === undefined) return null;
      return {
        id: w.id,
        subject: w.subject.modelNumber,
        targetMinor: w.target.amountMinor,
        currency: w.target.currency,
        state: w.state,
        trackingSince: w.createdAt.slice(0, 10),
        observations: [],
      };
    },
    async excludeOffer(offerId, excluded) {
      const offer = payload.offers.find((o) => o.id === offerId);
      if (offer === undefined) return;
      const res = await apiPatch(transport, withRevision(`/v1/cases/${payload.case.id}/offers/${offer.id}`, offer.revision), { excluded });
      if (!res.ok) throw new Error(res.message);
      reload();
    },
    async refreshLookup() {
      // A lookup spends money and needs the owner's cap; it runs from the Compare board, never from here.
    },
  };
}
