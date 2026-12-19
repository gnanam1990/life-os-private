// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { Renderer } from '@openuidev/react-lang';
import { DataClientContext } from '@lifeos/openui-lib';
import type { TemplateDataClient } from '../../../../../../packages/openui-lib/src/groups/data.js';
import { GROUP_EXAMPLE_PROGRAMS, type TemplateGroupName } from '../../../../../../packages/openui-lib/src/groups/examples.js';
import { GROUP_RUNTIME_LIBRARIES } from '../../../../../../packages/openui-lib/src/groups/runtime.js';

afterEach(cleanup);

const money = { amountMinor: 10000, currency: 'INR' };

function client(): TemplateDataClient {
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
      return { lossPerDay: money, low: money, base: money, high: money };
    },
    async fit() {
      return { axes: [{ axis: 'width', clearance: 4, unit: 'cm' }] };
    },
    async renewal() {
      return { renewalDate: '2027-01-01', price: money, term: 'year', usageEvidence: [{ id: 'ev-1', label: 'Usage email' }] };
    },
    async costTimeline() {
      return { horizon: 'one year', cost: money, nextRenewalDate: '2027-01-01', term: 'year' };
    },
    async officialLink() {
      return { url: 'https://provider.example/terms', linkLabel: 'Official terms' };
    },
    async ledgerMatch() {
      return {
        obligationLabel: 'Obligation',
        allocations: [{ id: 'allocation-1', label: 'Credit', amount: money }],
        candidates: [{ id: 'row-1', label: 'Ledger row', evidenceId: 'ev-1', referenceConfirmed: false, repeatedCharge: false }],
      };
    },
    async openAmount() {
      return { amountDue: money, allocatedCredits: money, openAmount: money, closure: 'open' };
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
      return { period: 'one month', availableCash: money, runwayMonths: 2, rows: [], outstandingInvoices: [] };
    },
    async openFollowUpDraft() {},
    async moveItineraryDay() {},
  };
}

const EXPECTED_TEXT: Record<TemplateGroupName, string | RegExp> = {
  repair_or_replace: 'Confirm the model number to continue.',
  buy_or_wait: /Washer W100/,
  renew_or_cancel: /Renews on 2027-01-01/,
  recover_money: 'Obligation',
  book_or_hold: 'Flight day',
  resolve_conflict: 'First commitment',
  review_judgement: 'Proposal text',
};

describe('template group runtime libraries', () => {
  it('renders every example program through its derived library', async () => {
    for (const name of Object.keys(GROUP_EXAMPLE_PROGRAMS) as TemplateGroupName[]) {
      render(
        <DataClientContext.Provider value={client()}>
          <Renderer library={GROUP_RUNTIME_LIBRARIES[name] as never} response={GROUP_EXAMPLE_PROGRAMS[name]} />
        </DataClientContext.Provider>,
      );
      expect(await screen.findByText(EXPECTED_TEXT[name]), name).toBeTruthy();
      cleanup();
    }
  });
});
