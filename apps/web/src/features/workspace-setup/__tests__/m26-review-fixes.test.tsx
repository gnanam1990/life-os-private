// @vitest-environment jsdom
// Regression tests for the PR #37 review findings.
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DeveloperWorkspaceScreen } from '../../workspaces/developer/developer-screen.js';
import { IndustryWorkspaceScreen } from '../../workspaces/industry/industry-screen.js';
import { TradingWorkspaceScreen } from '../../workspaces/trading/trading-screen.js';
import { WorkspaceSetupScreen, type WorkspaceCreatePayload } from '../workspace-setup-screen.js';

afterEach(cleanup);

const usd = (amountMinor: number) => ({ amountMinor, currency: 'USD' });
const fileMonitor = {
  name: 'workspace-file-import',
  lastImportAt: '2026-12-19T08:00:00.000Z',
  intervalDays: 7,
  nowIso: '2026-12-19T12:00:00.000Z',
};

function prepareOffice(): void {
  fireEvent.change(screen.getByLabelText('Workspace name'), { target: { value: 'Work' } });
  fireEvent.change(screen.getByLabelText('Closest template'), { target: { value: 'office' } });
  fireEvent.click(screen.getByRole('button', { name: 'Prepare proposal' }));
  for (const button of screen.getAllByRole('button', { name: 'Accept' })) fireEvent.click(button);
}

describe('workspace setup', () => {
  it('blocks creation after the visible name or template changes until a fresh proposal is prepared', async () => {
    const onCreate = vi.fn<(payload: WorkspaceCreatePayload) => Promise<void>>(async () => undefined);
    render(<WorkspaceSetupScreen status="success" onCreate={onCreate} />);
    prepareOffice();
    const createButton = screen.getByRole('button', { name: 'Create workspace' }) as HTMLButtonElement;
    // The kit button stays focusable when unavailable: aria-disabled, with the reason shown beside it.
    expect(createButton.getAttribute('aria-disabled')).toBeNull();

    fireEvent.change(screen.getByLabelText('Closest template'), { target: { value: 'personal' } });
    expect(screen.getByRole('button', { name: 'Create workspace' }).getAttribute('aria-disabled')).toBe(
      'true',
    );
    expect(screen.getByText(/Prepare the proposal again/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Create workspace' }));
    expect(onCreate).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Prepare proposal' }));
    fireEvent.click(screen.getByRole('button', { name: 'Create workspace' }));
    await screen.findByText('Workspace created. It is empty. Nothing is shared.');
    expect(onCreate.mock.calls[0]?.[0].template).toBe('personal');
    expect(onCreate.mock.calls[0]?.[0].name).toBe('Work');
  });

  it('Try again after a failed create restores the proposal and the grant decisions', async () => {
    const onCreate = vi.fn<(payload: WorkspaceCreatePayload) => Promise<void>>(async () => {
      throw new Error('disk full');
    });
    render(<WorkspaceSetupScreen status="success" onCreate={onCreate} />);
    prepareOffice();
    fireEvent.click(screen.getByRole('button', { name: 'Create workspace' }));
    await screen.findByRole('alert');

    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getAllByText('Accepted').length).toBe(2);
    expect((screen.getByLabelText('Workspace name') as HTMLInputElement).value).toBe('Work');
    expect(screen.getByRole('button', { name: 'Create workspace' }).getAttribute('aria-disabled')).toBeNull();
  });

  it('the empty state offers the starting form and a valid submission advances to the proposal', () => {
    render(<WorkspaceSetupScreen status="empty" onCreate={async () => undefined} />);
    expect(screen.getByText('Name the workspace and pick the closest template.')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Workspace name'), { target: { value: 'Home' } });
    fireEvent.click(screen.getByRole('button', { name: 'Prepare proposal' }));
    expect(screen.getByRole('region', { name: 'Proposed schema' })).toBeTruthy();
  });
});

describe('industry fit check', () => {
  it('shows Unknown fit, never Fits, before any measurement is entered', () => {
    render(
      <IndustryWorkspaceScreen
        monitor={fileMonitor}
        status="success"
        parts={[]}
        lossPerDay={null}
        downtimeDays={{ low: 1, base: 3, high: 7 }}
        axes={[]}
        maintenance={[]}
        signOff={null}
        nowIso="2026-12-19T12:00:00.000Z"
        readings={[]}
      />,
    );
    const card = screen.getByRole('region', { name: 'Numeric fit check' });
    expect(within(card).getByText('Unknown fit')).toBeTruthy();
    expect(within(card).queryByText('Fits')).toBeNull();
  });
});

describe('trading', () => {
  const holding = {
    symbol: 'ACME',
    quantity: 0.5,
    costBasis: usd(100),
    price: usd(101),
    priceLabel: 'observed' as const,
    priceSourceTime: '2026-12-18T15:00:00.000Z',
    commissions: usd(0),
    thesis: 'Debt falls.',
    conditions: [],
  };

  it('an alert shows the thesis from when it fired, not the edited one', () => {
    render(
      <TradingWorkspaceScreen
        monitor={fileMonitor}
        status="success"
        totalValue={usd(100000)}
        holdings={[holding]}
        journal={[]}
        alerts={[
          {
            holding: 'ACME',
            conditionsMet: ['Price threshold'],
            sourceTime: '2026-12-10T15:00:00.000Z',
            thesis: 'Margins recover.',
          },
        ]}
      />,
    );
    const alerts = screen.getByRole('region', { name: 'Journal and alerts' });
    expect(within(alerts).getByText('Margins recover.')).toBeTruthy();
    expect(within(alerts).queryByText('Debt falls.')).toBeNull();
  });

  it('a fractional position shows a whole minor-unit profit, never a broken amount', () => {
    render(
      <TradingWorkspaceScreen
        monitor={fileMonitor}
        status="success"
        totalValue={usd(100000)}
        holdings={[holding]}
        journal={[]}
        alerts={[]}
      />,
    );
    const text = screen.getByText(/Profit and loss:/).textContent ?? '';
    expect(text).not.toMatch(/\d\.\d+\.\d/);
    expect(text).toMatch(/0\.01/);
  });
});

describe('developer', () => {
  it('verdict buttons cannot record a verdict before the proposal is captured', () => {
    const onRecordVerdict = vi.fn();
    render(
      <DeveloperWorkspaceScreen
        status="success"
        repositoryChosen={true}
        diffFiles={[]}
        proposal={null}
        contradictions={[]}
        verdict={null}
        outcomeChecked={false}
        onRecordVerdict={onRecordVerdict}
      />,
    );
    const accept = screen.getByRole('button', { name: 'Record accept' }) as HTMLButtonElement;
    expect(accept.disabled).toBe(true);
    fireEvent.click(accept);
    expect(onRecordVerdict).not.toHaveBeenCalled();
    expect(screen.getByText('Capture the proposal before recording a verdict.')).toBeTruthy();
  });
});
