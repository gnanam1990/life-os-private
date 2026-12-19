// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { HealthWorkspaceScreen } from '../../workspaces/health/health-screen.js';
import { WorkspaceSetupScreen, type WorkspaceCreatePayload } from '../workspace-setup-screen.js';
import { TradingWorkspaceScreen } from '../../workspaces/trading/trading-screen.js';
import { IndustryWorkspaceScreen } from '../../workspaces/industry/industry-screen.js';

afterEach(cleanup);

const usd = (amountMinor: number) => ({ amountMinor, currency: 'USD' });
const fileMonitor = { name: 'workspace-file-import', lastImportAt: '2026-12-19T08:00:00.000Z', intervalDays: 7, nowIso: '2026-12-19T12:00:00.000Z' };

describe('M26 required UI checks', () => {
  it('W17: a health screen is fixed only and contains no generated screen or generate control', () => {
    render(
      <HealthWorkspaceScreen
        status="success"
        appointments={[{ id: 'appt-1', title: 'Clinic appointment', at: '2026-12-21T09:00:00.000Z' }]}
        documents={[{ id: 'doc-1', label: 'Referral letter', done: false }]}
        reminders={[{ id: 'rem-1', label: 'Bring the referral letter', at: '2026-12-21T08:00:00.000Z', done: false }]}
      />,
    );

    expect(screen.getByTestId('health-fixed-view')).toBeTruthy();
    expect(screen.getByText('Health uses no model and no outside lookup.')).toBeTruthy();
    expect(screen.queryByTestId('openui-renderer')).toBeNull();
    expect(screen.queryByRole('button', { name: /generate/i })).toBeNull();
  });

  it('W18: workspace setup grants nothing by default and decides each grant one at a time', async () => {
    const onCreate = vi.fn<(payload: WorkspaceCreatePayload) => Promise<void>>(async () => undefined);
    render(<WorkspaceSetupScreen status="success" onCreate={onCreate} />);

    fireEvent.change(screen.getByLabelText('Workspace name'), { target: { value: 'Rental flat, second floor' } });
    fireEvent.change(screen.getByLabelText('Closest template'), { target: { value: 'office' } });
    fireEvent.click(screen.getByRole('button', { name: 'Prepare proposal' }));

    expect(screen.getByText('Nothing is granted by default.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /accept all/i })).toBeNull();
    const pendingBefore = screen.getAllByText('Pending decision');
    expect(pendingBefore.length).toBeGreaterThan(0);

    fireEvent.click(screen.getAllByRole('button', { name: 'Accept' })[0]!);
    expect(screen.getAllByText('Accepted').length).toBe(1);
    expect(screen.getAllByText('Pending decision').length).toBe(pendingBefore.length - 1);

    fireEvent.click(screen.getAllByRole('button', { name: 'Refuse' })[1]!);
    expect(screen.getAllByText('Refused').length).toBe(1);
    expect(screen.queryByText('Pending decision')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Create workspace' }));
    await screen.findByText('Workspace created. It is empty. Nothing is shared.');
    const payload = onCreate.mock.calls[0]?.[0];
    if (payload === undefined) throw new Error('workspace create payload missing');
    expect(payload.grants.map((grant) => grant.accepted)).toEqual([true, false]);
  });

  it('W21: trading shows thesis, source time and met conditions, with no order control or buy/sell wording', () => {
    render(
      <TradingWorkspaceScreen monitor={fileMonitor}
        status="success"
        totalValue={usd(100000)}
        holdings={[
          {
            symbol: 'ACME',
            quantity: 2,
            costBasis: usd(10000),
            price: usd(13900),
            priceLabel: 'observed',
            priceSourceTime: '2026-12-18T15:00:00.000Z',
            commissions: usd(0),
            thesis: 'Margins recover after the plant restart.',
            conditions: [
              { text: 'Price at or below the review threshold', met: true },
              { text: 'No profit-warning announcement', met: false },
            ],
          },
        ]}
        journal={[{ id: 'journal-1', text: 'Margins recover after the plant restart.', at: '2026-12-01T10:00:00.000Z' }]}
        alerts={[{ holding: 'ACME', conditionsMet: ['Price at or below the review threshold'], sourceTime: '2026-12-18T15:00:00.000Z', thesis: 'Margins recover after the plant restart.' }]}
      />,
    );

    expect(screen.getAllByText('Margins recover after the plant restart.').length).toBeGreaterThan(0);
    expect(screen.getAllByText(/2026-12-18T15:00:00\.000Z/).length).toBeGreaterThan(0);
    expect(screen.getByText('Met')).toBeTruthy();
    expect(screen.getByText('Not met')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /order|trade/i })).toBeNull();
    expect(screen.queryByRole('link', { name: /order|broker/i })).toBeNull();
    const text = screen.getByTestId('trading-workspace').textContent ?? '';
    expect(text).not.toMatch(/\bbuy\b|\bsell\b/i);
  });

  it('W11: an industry reading with a stale time or wrong unit is shown as uncertain', () => {
    const base = {
      status: 'success' as const,
      parts: [],
      lossPerDay: null,
      downtimeDays: { low: 1, base: 3, high: 7 },
      axes: [],
      maintenance: [],
      signOff: null,
      nowIso: '2026-12-19T12:00:00.000Z',
    };
    render(
      <IndustryWorkspaceScreen monitor={fileMonitor}
        {...base}
        readings={[
          {
            id: 'reading-stale',
            label: 'Hydraulic pressure',
            value: 42,
            unit: 'bar',
            expectedUnit: 'bar',
            observedAt: '2026-12-18T08:00:00.000Z',
          },
          {
            id: 'reading-unit',
            label: 'Bearing temperature',
            value: 81,
            unit: 'fahrenheit',
            expectedUnit: 'celsius',
            observedAt: '2026-12-19T11:59:00.000Z',
          },
        ]}
      />,
    );

    expect(screen.getAllByText('Uncertain reading. Ask for an inspection.').length).toBe(2);
    expect(screen.getByText(/stale time/i)).toBeTruthy();
    expect(screen.getByText(/wrong unit/i)).toBeTruthy();
  });
});
