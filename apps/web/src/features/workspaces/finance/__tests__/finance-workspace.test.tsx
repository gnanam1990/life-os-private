// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import axe from 'axe-core';
import { afterEach, describe, expect, it } from 'vitest';
import { FinanceWorkspace, type FinanceData } from '../finance-workspace.js';

afterEach(cleanup);

const INR = 'INR';
const money = (amountMinor: number) => ({ amountMinor, currency: INR });

const baseData: FinanceData = {
  monitor: { name: 'Refund', lastImportAt: '2026-11-01', intervalDays: 14, nowIso: '2026-12-19T09:00:00Z' },
  importPreview: {
    fileName: 'statement.csv',
    columns: ['Date', 'Description', 'Money out', 'Money in'],
    rows: [
      ['2026-12-01', 'merchant refund', '', '2000'],
      ['2026-12-02', 'merchant card', '5000', ''],
    ],
  },
  obligation: {
    id: 'obligation-refund',
    counterparty: 'merchant',
    due: money(500000),
    openAmount: money(300000),
    expectedDate: '2026-12-15',
    state: 'open',
    closure: null,
    closureEvidence: { matchedAmount: true, providerConfirmed: true, ownerConfirmed: false },
  },
  timeline: [
    { at: '2026-12-01', label: 'Refund promised' },
    { at: '2026-12-12', label: 'Partial credit posted' },
  ],
  ledgerEntries: [
    { id: 'entry-posted', description: 'merchant refund', amount: money(200000), direction: 'credit', state: 'posted', at: '2026-12-12', hasReceipt: true },
    { id: 'entry-pending', description: 'merchant adjustment', amount: money(100000), direction: 'credit', state: 'pending', at: '2026-12-13', hasReceipt: false },
    { id: 'entry-reversed', description: 'reversed credit', amount: money(50000), direction: 'credit', state: 'reversed', at: '2026-12-10', hasReceipt: true },
    { id: 'entry-refunded', description: 'provider refund', amount: money(25000), direction: 'credit', state: 'refunded', at: '2026-12-09', hasReceipt: true },
  ],
  possibleDuplicates: [
    { id: 'dup-1', firstEntryId: 'entry-posted', secondEntryId: 'entry-pending', reason: 'same merchant and nearby time' },
  ],
  followUpDraft: 'Please confirm the remaining refund and its expected posting date.',
};

describe('Finance and recovery workspace', () => {
  it('W26: an old import shows its date and asks for a newer file, never all clear', () => {
    render(<FinanceWorkspace state="ready" data={baseData} />);
    const chip = screen.getByTestId('monitor-chip-Refund');
    expect(chip.textContent).toContain('Last import: 2026-11-01');
    expect(chip.textContent).toContain('This import is from 2026-11-01. Add a newer file to check again.');
    expect(chip.textContent).not.toContain('all clear');
  });

  it('statement import cannot continue until money out and currency are confirmed', () => {
    const confirmations: { moneyOutColumn: string; currency: string }[] = [];
    render(<FinanceWorkspace state="ready" data={baseData} onConfirmImport={(confirmation) => confirmations.push(confirmation)} />);
    const continueButton = screen.getByRole('button', { name: 'Continue import' }) as HTMLButtonElement;
    expect(screen.getByText('Confirm which column is money out, and the currency.')).toBeTruthy();
    expect(continueButton.disabled).toBe(true);

    fireEvent.change(screen.getByLabelText('Money out column'), { target: { value: 'Money out' } });
    fireEvent.change(screen.getByLabelText('Currency'), { target: { value: 'INR' } });
    expect(continueButton.disabled).toBe(true);

    fireEvent.click(screen.getByRole('checkbox', { name: 'I confirm the money-out column and currency' }));
    expect(continueButton.disabled).toBe(false);
    fireEvent.click(continueButton);
    expect(confirmations).toEqual([{ moneyOutColumn: 'Money out', currency: 'INR' }]);
  });

  it('keeps pending, posted, reversed and refunded entries apart', () => {
    render(<FinanceWorkspace state="ready" data={baseData} />);
    for (const state of ['Pending', 'Posted', 'Reversed', 'Refunded']) {
      expect(screen.getByRole('heading', { name: state })).toBeTruthy();
    }
    expect(screen.getByTestId('ledger-state-pending').textContent).toContain('merchant adjustment');
    expect(screen.getByTestId('ledger-state-posted').textContent).toContain('merchant refund');
    expect(screen.getByTestId('ledger-state-reversed').textContent).toContain('reversed credit');
    expect(screen.getByTestId('ledger-state-refunded').textContent).toContain('provider refund');
  });

  it('calls a similar charge a possible duplicate and never uses the forbidden accusation', () => {
    render(<FinanceWorkspace state="ready" data={baseData} />);
    expect(screen.getByText('Possible duplicate')).toBeTruthy();
    expect(screen.getByText(/same merchant and nearby time/)).toBeTruthy();
    expect(document.body.textContent?.toLowerCase()).not.toContain('fraud');
  });

  it('shows open reconciliation and explains that a matching amount alone cannot close the case', () => {
    render(<FinanceWorkspace state="ready" data={baseData} />);
    expect(screen.getByTestId('open-amount').textContent).toContain('3,000.00 INR');
    expect(screen.getByText('A matching amount alone cannot close a case.')).toBeTruthy();
    expect(screen.getByText('A refund is never promised.')).toBeTruthy();
  });

  it('hands off the follow-up draft without sending it', () => {
    const handedOff: string[] = [];
    render(<FinanceWorkspace state="ready" data={baseData} onHandoffFollowUp={(text) => handedOff.push(text)} />);
    expect(screen.getByText('Please confirm the remaining refund and its expected posting date.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Hand off follow-up draft' }));
    expect(handedOff).toEqual(['Please confirm the remaining refund and its expected posting date.']);
  });

  it('verified closure is unavailable until the amount is matched', () => {
    const closures: string[] = [];
    const data = {
      ...baseData,
      obligation: {
        ...baseData.obligation,
        closureEvidence: { matchedAmount: false, providerConfirmed: true, ownerConfirmed: false },
      },
    } as FinanceData;
    render(<FinanceWorkspace state="ready" data={data} onCloseCase={(closure) => closures.push(closure)} />);
    fireEvent.change(screen.getByLabelText('Closure state'), { target: { value: 'verified' } });
    expect((screen.getByRole('button', { name: 'Close the case' }) as HTMLButtonElement).disabled).toBe(true);
    expect(closures).toEqual([]);
  });

  it('changing the column or currency after confirmation requires confirmation again', () => {
    render(<FinanceWorkspace state="ready" data={baseData} />);
    fireEvent.change(screen.getByLabelText('Money out column'), { target: { value: 'Money out' } });
    fireEvent.change(screen.getByLabelText('Currency'), { target: { value: 'INR' } });
    fireEvent.click(screen.getByRole('checkbox', { name: 'I confirm the money-out column and currency' }));
    const continueButton = screen.getByRole('button', { name: 'Continue import' }) as HTMLButtonElement;
    expect(continueButton.disabled).toBe(false);
    fireEvent.change(screen.getByLabelText('Currency'), { target: { value: 'USD' } });
    expect(continueButton.disabled).toBe(true);
  });

  it('only posted credits are offered as matches', () => {
    render(<FinanceWorkspace state="ready" data={baseData} />);
    expect(screen.getAllByRole('button', { name: 'Match this credit' })).toHaveLength(1);
  });

  it('duplicate review shows both transaction details before the owner decides', () => {
    render(<FinanceWorkspace state="ready" data={baseData} />);
    const duplicate = screen.getByTestId('duplicate-dup-1');
    expect(duplicate.textContent).toContain('merchant refund');
    expect(duplicate.textContent).toContain('merchant adjustment');
    expect(duplicate.textContent).toContain('2,000.00 INR');
    expect(duplicate.textContent).toContain('1,000.00 INR');
  });

  it('closes only through a named closure state supported by evidence', () => {
    const closures: string[] = [];
    render(<FinanceWorkspace state="ready" data={baseData} onCloseCase={(closure) => closures.push(closure)} />);
    fireEvent.change(screen.getByLabelText('Closure state'), { target: { value: 'verified' } });
    fireEvent.click(screen.getByRole('button', { name: 'Close the case' }));
    expect(closures).toEqual(['verified']);
  });

  it('each of the four states passes axe at 375 px', async () => {
    Object.defineProperty(window, 'innerWidth', { value: 375, configurable: true });
    for (const state of ['loading', 'empty', 'error', 'ready'] as const) {
      const { container } = render(
        <FinanceWorkspace state={state} data={state === 'ready' ? baseData : undefined} errorMessage="The workspace could not be read." />,
      );
      const results = await axe.run(container);
      expect(results.violations, `${state}: ${JSON.stringify(results.violations)}`).toEqual([]);
      cleanup();
    }
  });
});
