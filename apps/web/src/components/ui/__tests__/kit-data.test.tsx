// @vitest-environment jsdom
import './dom-setup.js';
import { act, cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import axe from 'axe-core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PrivateDisplayContext } from '../../../private-display.js';
import { BudgetEnvelope, envelopeScale, type EnvelopeRow } from '../budget-envelope.js';
import { DataTable, type DataColumn } from '../data-table.js';
import { Checking, EmptyState, ErrorState, Loading, NotSetUp, Skeleton } from '../feedback.js';
import { Progress, Steps } from '../progress.js';
import { Button } from '../button.js';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const inr = (amountMinor: number) => ({ amountMinor, currency: 'INR' });

const ROWS: EnvelopeRow[] = [
  { id: 'repair', name: 'Repair', remaining: inr(78000), state: 'fits' },
  { id: 'replace', name: 'Replace', remaining: inr(-15000), state: 'shortfall', whatIf: true },
  { id: 'resale', name: 'Sell and replace', remaining: null, state: 'incomplete' },
];

describe('BudgetEnvelope', () => {
  it('puts zero where the largest shortfall and the largest remaining meet', () => {
    const scale = envelopeScale(ROWS);
    expect(scale.negMax).toBe(15000);
    expect(scale.posMax).toBe(78000);
    expect(scale.zero).toBeCloseTo((15000 / 93000) * 100);
    expect(envelopeScale([]).zero).toBe(0);
  });

  it('each row shows its name, figure with the true minus, and the state word', () => {
    render(<BudgetEnvelope rows={ROWS} />);
    const list = screen.getByRole('list', { name: 'Budget envelope' });
    const items = within(list).getAllByRole('listitem');
    expect(items).toHaveLength(3);
    expect(items[1]?.textContent).toContain('Replace');
    expect(items[1]?.textContent).toContain('\u2212150.00 INR');
    expect(items[1]?.textContent).toContain('Shortfall');
    expect(items[1]?.textContent).toContain('What-if price');
    expect(items[2]?.textContent).toContain('Incomplete');
  });

  it('says under every figure that it is what is left of the budget (QA: bare amounts)', () => {
    render(<BudgetEnvelope rows={ROWS} />);
    const items = within(screen.getByRole('list')).getAllByRole('listitem');
    for (const item of items) expect(item.textContent).toContain('Left of budget after this');
  });

  it('draws the bar with scaleX from the zero line, never width', () => {
    const { container } = render(<BudgetEnvelope rows={ROWS} />);
    const scaled = Array.from(container.querySelectorAll<SVGRectElement>('rect[style]'));
    expect(scaled.length).toBeGreaterThan(0);
    for (const rect of scaled) expect(rect.style.transform).toMatch(/^scaleX\(/);
  });

  it('announces new figures politely after a pause, not on every step', () => {
    vi.useFakeTimers();
    const { rerender, container } = render(<BudgetEnvelope rows={ROWS} />);
    const live = container.querySelector('[aria-live="polite"]');
    expect(live?.textContent).toBe('');
    rerender(<BudgetEnvelope rows={[{ ...ROWS[0]!, remaining: inr(70000) }]} />);
    rerender(<BudgetEnvelope rows={[{ ...ROWS[0]!, remaining: inr(60000) }]} />);
    expect(live?.textContent).toBe('');
    act(() => vi.advanceTimersByTime(800));
    expect(live?.textContent).toBe('Repair, remaining 600.00 INR, Fits');
  });

  it('private display hides the figures but keeps the state words', () => {
    render(
      <PrivateDisplayContext.Provider value={true}>
        <BudgetEnvelope rows={ROWS} />
      </PrivateDisplayContext.Provider>,
    );
    expect(document.body.textContent).not.toContain('780.00');
    expect(screen.getByText('Fits')).toBeTruthy();
  });
});

interface Row {
  id: string;
  title: string;
  amount: string;
  endpoint: string;
}
const COLUMNS: readonly DataColumn<Row>[] = [
  { id: 'title', header: 'Case', cell: (r) => r.title },
  { id: 'endpoint', header: 'Endpoint', cell: (r) => r.endpoint, mono: true },
  { id: 'amount', header: 'Amount', cell: (r) => r.amount, align: 'end' },
];
const DATA: readonly Row[] = [
  { id: 'a', title: 'Washer', amount: '640.00 INR', endpoint: 'GET /v1/lookup' },
  { id: 'b', title: 'Broadband', amount: '90.00 INR', endpoint: 'GET /v1/plans' },
];

describe('DataTable', () => {
  it('renders a captioned table with headers and cells', () => {
    render(<DataTable caption="Cases" columns={COLUMNS} data={DATA} getRowId={(r) => r.id} />);
    const table = screen.getByRole('table', { name: 'Cases' });
    expect(within(table).getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Case', 'Endpoint', 'Amount']);
    expect(within(table).getByText('GET /v1/lookup').className).toMatch(/font-mono/);
    expect(within(table).getByText('640.00 INR').className).toMatch(/figures/);
  });

  it('opens a row from its button and marks the selected row', async () => {
    const open = vi.fn();
    render(
      <DataTable
        caption="Cases"
        columns={COLUMNS}
        data={DATA}
        getRowId={(r) => r.id}
        onOpenRow={open}
        openLabel={(r) => `Open ${r.title}`}
        selectedRowId="b"
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Open Washer' }));
    expect(open).toHaveBeenCalledWith(DATA[0]);
    expect(screen.getByText(', selected').closest('tr')?.getAttribute('data-selected')).toBe('true');
  });

  it('shows the empty state when there are no rows', () => {
    render(
      <DataTable caption="Watchlist" columns={COLUMNS} data={[]} getRowId={(r) => r.id} empty={<EmptyState title="Nothing is being watched." />} />,
    );
    expect(screen.queryByRole('table')).toBeNull();
    expect(screen.getByText('Nothing is being watched.')).toBeTruthy();
  });
});

describe('states', () => {
  it('empty, error, not set up, loading and checking say what they are in words', async () => {
    const retry = vi.fn();
    render(
      <>
        <EmptyState title="No open decisions. Add one." action={<Button>Add a decision</Button>} />
        <ErrorState message="Source timed out. Enter a figure by hand." onRetry={retry} />
        <NotSetUp message="Price lookup is not set up." actions={<Button>Enter a figure by hand</Button>} />
        <Loading label="Loading your decisions" visibleLabel="Preparing this view…">
          <Skeleton />
        </Loading>
        <Checking />
      </>,
    );
    expect(screen.getByRole('alert').textContent).toContain('Source timed out.');
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(retry).toHaveBeenCalledOnce();
    expect(screen.getByText('Loading your decisions')).toBeTruthy();
    expect(screen.getByText('Checking…')).toBeTruthy();
    expect(screen.getByText('Price lookup is not set up.')).toBeTruthy();
  });

  it('progress and steps carry their values in words', () => {
    render(
      <>
        <Progress label="Backup" value={3} max={5} valueText="3 of 5 files" />
        <Steps
          label="Agent progress"
          steps={[
            { id: '1', label: 'Read the quote', state: 'done' },
            { id: '2', label: 'Look up prices', state: 'current' },
            { id: '3', label: 'Check the warranty', state: 'failed', detail: 'Source timed out' },
          ]}
        />
      </>,
    );
    const bar = screen.getByRole('progressbar', { name: 'Backup' });
    expect(bar.getAttribute('aria-valuetext')).toBe('3 of 5 files');
    expect(screen.getByText('In progress').closest('li')?.getAttribute('aria-current')).toBe('step');
    expect(screen.getByText(/Failed · Source timed out/)).toBeTruthy();
  });
});

describe('accessibility', () => {
  it('axe finds no violation in data and state components', async () => {
    const { container } = render(
      <main>
        <BudgetEnvelope rows={ROWS} />
        <DataTable caption="Cases" columns={COLUMNS} data={DATA} getRowId={(r) => r.id} onOpenRow={() => undefined} openLabel={(r) => `Open ${r.title}`} />
        <ErrorState message="Source timed out. Enter a figure by hand." onRetry={() => undefined} />
        <Progress label="Backup" value={1} max={2} valueText="1 of 2 files" />
        <Steps label="Agent progress" steps={[{ id: '1', label: 'Read the quote', state: 'done' }]} />
      </main>,
    );
    const results = await axe.run(container);
    expect(results.violations, JSON.stringify(results.violations, null, 2)).toEqual([]);
  });
});
