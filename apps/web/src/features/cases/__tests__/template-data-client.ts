import type { TemplateDataClient } from '../../../../../../packages/openui-lib/src/groups/data.js';

export const templateMoney = { amountMinor: 10000, currency: 'INR' };

export function templateDataClient(): TemplateDataClient {
  return {
    async evidence(id) {
      return { id, kind: 'observed', label: 'Observed', source: 'owner file' };
    },
    async caseOptions() {
      return [
        { id: 'opt-1', label: 'First option', valid: true },
        { id: 'opt-2', label: 'Second option', valid: true },
      ];
    },
    async offer(id) {
      return {
        id,
        amountMinor: 55000,
        currency: 'INR',
        store: 'Store One',
        condition: 'new',
        observedAt: '2026-12-19T08:00:00Z',
        source: 'listing',
        incomplete: false,
        excluded: false,
        possibleVariantMatch: false,
      };
    },
    async repairShop(id) {
      return { id, name: 'Shop One' };
    },
    async scenarios() {
      return [{ id: 'scenario-1', label: 'Protected plan', state: 'intact' }];
    },
    async tripComponents() {
      return [{ id: 'component-1', label: 'Flight', locked: true }];
    },
    async timelineEvents() {
      return [];
    },
    async watch(id) {
      return { id, subject: 'Washer W100', targetMinor: 55000, currency: 'INR', state: 'active', trackingSince: '2026-12-19', observations: [] };
    },
    async excludeOffer() {},
    async refreshLookup() {},
    async asset() {
      return { brand: 'Brand', modelNumber: 'W100', purchaseDate: '2024-01-10', evidenceId: 'ev-1', confirmed: false };
    },
    async downtime() {
      return { lossPerDay: templateMoney, low: templateMoney, base: templateMoney, high: templateMoney };
    },
    async fit() {
      return { axes: [{ axis: 'width', clearance: 4, unit: 'cm' }] };
    },
    async renewal() {
      return { renewalDate: '2027-01-01', price: templateMoney, term: 'year', usageEvidence: [{ id: 'ev-1', label: 'Usage email' }] };
    },
    async costTimeline() {
      return { horizon: 'one year', cost: templateMoney, nextRenewalDate: '2027-01-01', term: 'year' };
    },
    async officialLink() {
      return { url: 'https://provider.example/terms', linkLabel: 'Official terms' };
    },
    async ledgerMatch() {
      return {
        obligationLabel: 'Obligation',
        allocations: [{ id: 'allocation-1', label: 'Credit', amount: templateMoney }],
        candidates: [{ id: 'row-1', label: 'Ledger row', evidenceId: 'ev-1', referenceConfirmed: false, repeatedCharge: false }],
      };
    },
    async openAmount() {
      return { amountDue: templateMoney, allocatedCredits: templateMoney, openAmount: templateMoney, closure: 'open' };
    },
    async followUpDraft() {
      return { state: 'draft' };
    },
    async itinerary() {
      return {
        days: [{ id: 'day-1', date: '2026-12-20', label: 'Flight day', locked: true, itemCount: 1, conflicts: [] }],
        changeHistory: ['Plan created'],
      };
    },
    async refundTerms() {
      return { terms: 'Refundable before departure', refundEndDate: null, sourceId: 'ev-1' };
    },
    async conflict() {
      return {
        firstCommitment: 'First commitment',
        firstEvidenceId: 'ev-1',
        secondCommitment: 'Second commitment',
        secondEvidenceId: 'ev-2',
        affected: [],
        lockedSide: 'first',
      };
    },
    async busyBlocks() {
      return { calendarImported: true, sharedFromAnotherWorkspace: true, blocks: [{ id: 'block-1', startsAt: '09:00', endsAt: '10:00' }] };
    },
    async diffSummary() {
      return { repositoryChosen: true, proposal: 'Proposal text', evidenceId: 'ev-1', changedFiles: ['src/file.ts'] };
    },
    async contradictions() {
      return { pairs: [{ id: 'pair-1', firstEvidenceId: 'ev-1', secondEvidenceId: 'ev-2', label: 'Prices disagree' }] };
    },
    async thesis() {
      return { thesis: 'Written thesis', conditions: [{ id: 'condition-1', label: 'Condition', met: true, sourceTime: '2026-12-19', evidenceId: 'ev-1' }] };
    },
    async cashScenario() {
      return { period: 'one month', availableCash: templateMoney, runwayMonths: 2, rows: [], outstandingInvoices: [] };
    },
    async openFollowUpDraft() {},
    async moveItineraryDay() {},
  };
}

