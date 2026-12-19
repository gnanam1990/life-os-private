// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import axe from 'axe-core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { DataClient } from '@lifeos/openui-lib';
import { GROUP_EXAMPLE_PROGRAMS } from '../../../../../../packages/openui-lib/src/groups/examples.js';
import { GROUP_RUNTIME_LIBRARIES } from '../../../../../../packages/openui-lib/src/groups/runtime.js';
import { CasesScreen, countsByState, visibleCases, type CaseListItem } from '../cases-screen.js';
import { GeneratedCaseScreen, dependentResultIds } from '../case-screen.js';
import { templateDataClient } from './template-data-client.js';

afterEach(cleanup);

const visibleWorkspace = 'ws-visible';
const hiddenWorkspace = 'ws-hidden';

function row(overrides: Partial<CaseListItem>): CaseListItem {
  return {
    id: 'case-visible',
    workspaceId: visibleWorkspace,
    role: 'owner',
    state: 'open',
    title: 'Repair or replace the washer',
    deadline: null,
    updatedAt: '2026-12-19T09:00:00Z',
    ...overrides,
  };
}

const CASES: CaseListItem[] = [
  row({}),
  row({ id: 'case-hidden', workspaceId: hiddenWorkspace, state: 'waiting', title: 'Payroll follow-up' }),
  row({ id: 'case-done', state: 'done', title: 'Mixer refund' }),
];

async function expectAxeClean(container: HTMLElement) {
  const results = await axe.run(container);
  expect(results.violations, JSON.stringify(results.violations)).toEqual([]);
}

describe('W08 in the UI: Cases visibility and counts', () => {
  it('cases and counts exclude workspaces the current role cannot see', () => {
    const visible = visibleCases(CASES, [visibleWorkspace]);
    expect(visible.map((c) => c.id)).toEqual(['case-visible', 'case-done']);
    expect(visible.some((c) => c.workspaceId === hiddenWorkspace)).toBe(false);
    expect(countsByState(visible)).toEqual({ open: 1, done: 1 });
  });

  it('the rendered list and count badges contain no hidden row or hidden count', async () => {
    render(<CasesScreen loadCases={async () => CASES} visibleWorkspaceIds={[visibleWorkspace]} />);
    expect(await screen.findByText('Repair or replace the washer')).toBeTruthy();
    expect(screen.queryByText('Payroll follow-up')).toBeNull();
    expect(screen.getByTestId('count-open').textContent).toBe('Open 1');
    expect(screen.getByTestId('count-done').textContent).toBe('Done 1');
    expect(screen.getByTestId('count-waiting').textContent).toBe('Waiting 0');
  });

  it('filters by state after visibility is applied', async () => {
    render(<CasesScreen loadCases={async () => CASES} visibleWorkspaceIds={[visibleWorkspace]} />);
    await screen.findByText('Repair or replace the washer');
    fireEvent.change(screen.getByLabelText('State'), { target: { value: 'done' } });
    expect(screen.queryByText('Repair or replace the washer')).toBeNull();
    expect(screen.getByText('Mixer refund')).toBeTruthy();
    expect(screen.queryByText('Payroll follow-up')).toBeNull();
  });
});

describe('Cases screen states and accessibility', () => {
  it('empty, loading, error and success states are present and pass axe', async () => {
    const empty = render(<CasesScreen loadCases={async () => []} visibleWorkspaceIds={[visibleWorkspace]} />);
    expect(await screen.findByText('No cases yet. Add one.')).toBeTruthy();
    await expectAxeClean(empty.container);
    cleanup();

    const never = new Promise<readonly CaseListItem[]>(() => {});
    const loading = render(<CasesScreen loadCases={() => never} visibleWorkspaceIds={[visibleWorkspace]} />);
    expect(screen.getByText('Loading cases')).toBeTruthy();
    await expectAxeClean(loading.container);
    cleanup();

    const failed = render(
      <CasesScreen loadCases={async () => Promise.reject(new Error('unavailable'))} visibleWorkspaceIds={[visibleWorkspace]} />,
    );
    expect(await screen.findByText('Could not load your cases. Your data is still on this device.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy();
    await expectAxeClean(failed.container);
    cleanup();

    const success = render(<CasesScreen loadCases={async () => CASES} visibleWorkspaceIds={[visibleWorkspace]} />);
    await screen.findByText('Repair or replace the washer');
    await expectAxeClean(success.container);
  });
});

const BUY_OR_WAIT_PROGRAM = `mirrorOp = Opinion("buy", ["Envelope intact while watching"], ["ev-1"])
advisorOp = Opinion("buy", ["Target is within reach"], ["ev-2"])
challengerOp = Opinion("wait", ["Price still falling"], [])
columns = OpinionColumns(mirrorOp, advisorOp, challengerOp)
envelope = BudgetEnvelope("case-1")
offer = OfferCard("offer-1")
watch = WatchCard("watch-1")
bar = DecisionBar("case-1", ["opt-1", "opt-2"])
root = Screen("Buy now or wait", [columns, envelope, offer, watch, bar])
`;

function dataClient(): DataClient {
  return {
    async evidence(id: string) {
      return { id, kind: 'observed', label: 'Observed', source: 'owner file' };
    },
    async caseOptions() {
      return [
        { id: 'opt-1', label: 'Buy', valid: true },
        { id: 'opt-2', label: 'Wait', valid: true },
      ];
    },
    async offer(id: string) {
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
    async repairShop() {
      return null;
    },
    async scenarios() {
      return [{ id: 'scenario-1', label: 'Travel envelope', state: 'intact' }];
    },
    async tripComponents() {
      return [];
    },
    async timelineEvents() {
      return [];
    },
    async watch(id: string) {
      return {
        id,
        subject: 'Washer W100',
        targetMinor: 55000,
        currency: 'INR',
        state: 'active',
        trackingSince: '2026-12-19',
        observations: [],
      };
    },
    async excludeOffer() {},
    async refreshLookup() {},
  };
}

describe('Generated case screen', () => {
  it('a second case type, buy_or_wait, renders end to end', async () => {
    render(
      <GeneratedCaseScreen
        status="success"
        title="Buy now or wait"
        program={BUY_OR_WAIT_PROGRAM}
        library={GROUP_RUNTIME_LIBRARIES.buy_or_wait}
        dataClient={dataClient()}
      />,
    );
    expect(await screen.findByText('Buy now or wait')).toBeTruthy();
    expect(await screen.findByText(/Store One/)).toBeTruthy();
    expect(await screen.findByText(/Washer W100/)).toBeTruthy();
    expect(await screen.findByRole('button', { name: 'Buy' })).toBeTruthy();
    expect(screen.queryByText('Standard view')).toBeNull();
  });

  it('generated blocks wear the kit: compact tiles, state words, the source of each price', async () => {
    const client: DataClient = {
      ...dataClient(),
      async scenarios() {
        return [{ id: 'replace', label: 'Replace', state: 'fits_tight' }, { id: 'repair', label: 'Repair', state: 'incomplete' }];
      },
    };
    const { container } = render(
      <GeneratedCaseScreen status="success" title="Buy now or wait" program={BUY_OR_WAIT_PROGRAM} library={GROUP_RUNTIME_LIBRARIES.buy_or_wait} dataClient={client} />,
    );
    expect(await screen.findByText('Fits, tight')).toBeTruthy();
    expect(screen.getByText('Incomplete')).toBeTruthy();
    expect(await screen.findByText('listing')).toBeTruthy();
    expect(container.querySelector('main[data-generated]')).not.toBeNull();
    const offer = container.querySelector('[data-offer-id="offer-1"]');
    expect(offer?.className).toContain('lo-card');
    expect(offer?.getAttribute('data-size')).toBe('compact');
    expect(offer?.getAttribute('style')).toBeNull();
  });


  it('forwards an open_evidence action from a source button', async () => {
    const onOpenEvidence = vi.fn();
    render(
      <GeneratedCaseScreen
        status="success"
        title="Repair or replace"
        program={GROUP_EXAMPLE_PROGRAMS.repair_or_replace}
        library={GROUP_RUNTIME_LIBRARIES.repair_or_replace}
        dataClient={templateDataClient()}
        onOpenEvidence={onOpenEvidence}
      />,
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Open source' }));
    await waitFor(() => expect(onOpenEvidence).toHaveBeenCalledWith('ev-1'));
  });

  it('the standard fallback keeps the case title and available results visible', () => {
    render(
      <GeneratedCaseScreen
        status="error"
        title="Buy now or wait"
        fallbackReason="invalid_twice"
        correction={{
          fields: [{ id: 'price', label: 'Price', value: 'confirmed' }],
          results: [{ id: 'landed-cost', label: 'Landed cost', text: 'complete', dependsOn: ['price'] }],
          onCorrectField: () => undefined,
        }}
      />,
    );
    expect(screen.getByText('Buy now or wait')).toBeTruthy();
    expect(screen.getByText('Landed cost: complete')).toBeTruthy();
  });

  it('correcting one field refreshes only the results that depend on it', async () => {
    const results = [
      { id: 'landed-cost', label: 'Landed cost', text: 'complete', dependsOn: ['price'] },
      { id: 'watch-advice', label: 'Watch advice', text: 'keep watching', dependsOn: ['target-price'] },
      { id: 'envelope-impact', label: 'Envelope impact', text: 'intact', dependsOn: ['price', 'target-price'] },
    ];
    expect(dependentResultIds('price', results)).toEqual(['landed-cost', 'envelope-impact']);
    const onCorrectField = vi.fn();
    render(
      <GeneratedCaseScreen
        status="success"
        title="Buy now or wait"
        program={BUY_OR_WAIT_PROGRAM}
        library={GROUP_RUNTIME_LIBRARIES.buy_or_wait}
        dataClient={dataClient()}
        correction={{
          fields: [{ id: 'price', label: 'Price', value: 'confirmed' }],
          results,
          onCorrectField,
        }}
      />,
    );
    fireEvent.change(screen.getByLabelText('Field'), { target: { value: 'price' } });
    fireEvent.change(screen.getByLabelText('Corrected value'), { target: { value: 'confirmed by invoice' } });
    fireEvent.click(screen.getByRole('button', { name: 'Correct field' }));
    expect(await screen.findByText('Updated 2 results that depend on this field.')).toBeTruthy();
    expect(screen.getByTestId('result-landed-cost').dataset.refresh).toBe('updated');
    expect(screen.getByTestId('result-envelope-impact').dataset.refresh).toBe('updated');
    expect(screen.getByTestId('result-watch-advice').dataset.refresh).toBe('unchanged');
    expect(onCorrectField).toHaveBeenCalledWith('price', 'confirmed by invoice');
  });

  it('empty, loading, error and success states pass axe', async () => {
    const empty = render(<GeneratedCaseScreen status="empty" title="Case" />);
    expect(screen.getByText('This case has no evidence yet. Add a file or a figure.')).toBeTruthy();
    await expectAxeClean(empty.container);
    cleanup();

    const loading = render(<GeneratedCaseScreen status="loading" title="Case" />);
    expect(screen.getByText('Preparing this view…')).toBeTruthy();
    await expectAxeClean(loading.container);
    cleanup();

    const failed = render(<GeneratedCaseScreen status="error" title="Case" fallbackReason="invalid_twice" />);
    expect(screen.getByText('Standard view')).toBeTruthy();
    expect(screen.getByText('The reply could not be used.')).toBeTruthy();
    await expectAxeClean(failed.container);
    cleanup();

    const success = render(
      <GeneratedCaseScreen
        status="success"
        title="Buy now or wait"
        program={BUY_OR_WAIT_PROGRAM}
        library={GROUP_RUNTIME_LIBRARIES.buy_or_wait}
        dataClient={dataClient()}
      />,
    );
    await screen.findByText(/Store One/);
    await expectAxeClean(success.container);
  });
});
