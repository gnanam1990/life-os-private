// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import axe from 'axe-core';
import { afterEach, describe, expect, it } from 'vitest';
import { SubscriptionsWorkspace, type SubscriptionsData } from '../subscriptions-workspace.js';

afterEach(cleanup);

const INR = 'INR';
const money = (amountMinor: number) => ({ amountMinor, currency: INR });

const baseData: SubscriptionsData = {
  subscriptionName: 'Music plan',
  renewalDate: '2026-12-20',
  price: money(19900),
  periodsInHorizon: 12,
  cancellationUrl: 'https://provider.example/account/cancel',
  monitor: { name: 'Renewal', lastImportAt: '2026-12-18', intervalDays: 7, nowIso: '2026-12-19T09:00:00Z' },
  timeline: [
    { date: '2026-10-20', amount: money(19900), state: 'posted' },
    { date: '2026-11-20', amount: money(19900), state: 'posted' },
    { date: '2026-12-20', amount: money(19900), state: 'pending' },
  ],
  alternatives: [
    { id: 'alt-downgrade', name: 'Lower tier', price: money(9900), term: 'monthly' },
    { id: 'alt-annual', name: 'Annual tier', price: money(199000), term: 'yearly' },
  ],
};

describe('Subscriptions workspace', () => {
  it('shows the cost timeline and integer horizon cost', () => {
    render(<SubscriptionsWorkspace state="ready" data={baseData} />);
    expect(screen.getByTestId('subscription-horizon-cost').textContent).toContain('2,388.00 INR');
    expect(screen.getByText('2026-10-20')).toBeTruthy();
    expect(screen.getByText('pending')).toBeTruthy();
  });

  it('uses only the owner-supplied official cancellation link and cancels nothing itself', () => {
    render(<SubscriptionsWorkspace state="ready" data={baseData} />);
    const link = screen.getByRole('link', { name: "Open the provider's cancellation page" }) as HTMLAnchorElement;
    expect(link.href).toBe('https://provider.example/account/cancel');
    expect(link.target).toBe('_blank');
    expect(screen.getByText('The app opens the provider page. It cancels nothing itself.')).toBeTruthy();
    expect(screen.getByText('Email silence does not prove the plan is unused.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^cancel/i })).toBeNull();
  });

  it('without the official link the cancellation action is honestly not set up', () => {
    render(<SubscriptionsWorkspace state="ready" data={{ ...baseData, cancellationUrl: null }} />);
    expect(screen.getByText('Official cancellation link missing. Add the provider page before acting.')).toBeTruthy();
    expect(screen.queryByRole('link', { name: "Open the provider's cancellation page" })).toBeNull();
  });

  it('a non-HTTPS cancellation URL is not rendered as a link', () => {
    render(<SubscriptionsWorkspace state="ready" data={{ ...baseData, cancellationUrl: 'javascript:alert(1)' }} />);
    expect(screen.queryByRole('link', { name: "Open the provider's cancellation page" })).toBeNull();
    expect(screen.getByText('Cancellation link is not a secure HTTPS page.')).toBeTruthy();
  });

  it('adds only a secure owner-supplied cancellation link', () => {
    const urls: string[] = [];
    render(<SubscriptionsWorkspace state="ready" data={{ ...baseData, cancellationUrl: null }} onAddCancellationUrl={(url) => urls.push(url)} />);
    fireEvent.change(screen.getByLabelText('Official cancellation URL'), { target: { value: 'javascript:alert(1)' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save cancellation link' }));
    expect(urls).toEqual([]);
    expect(screen.getByRole('alert').textContent).toContain('secure HTTPS');

    fireEvent.change(screen.getByLabelText('Official cancellation URL'), { target: { value: 'https://provider.example/account/cancel' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save cancellation link' }));
    expect(urls).toEqual(['https://provider.example/account/cancel']);
  });

  it('records the owner choice and reminder through callbacks only', () => {
    const choices: string[] = [];
    const reminders: string[] = [];
    render(
      <SubscriptionsWorkspace
        state="ready"
        data={baseData}
        onChoose={(choice) => choices.push(choice)}
        onSetReminder={(date) => reminders.push(date)}
      />,
    );
    fireEvent.click(screen.getByRole('radio', { name: 'Downgrade' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save subscription choice' }));
    expect(choices).toEqual(['downgrade']);
    fireEvent.change(screen.getByLabelText('Reminder date'), { target: { value: '2026-12-19' } });
    fireEvent.click(screen.getByRole('button', { name: 'Set reminder' }));
    expect(reminders).toEqual(['2026-12-19']);
  });

  it('accepts the renewal notice and provider confirmation as files chosen by the owner', () => {
    const notices: string[] = [];
    const confirmations: string[] = [];
    render(
      <SubscriptionsWorkspace
        state="ready"
        data={baseData}
        onAddRenewalNotice={(file) => notices.push(file.name)}
        onAttachConfirmation={(file) => confirmations.push(file.name)}
      />,
    );
    fireEvent.change(screen.getByLabelText('Renewal notice file'), { target: { files: [new File(['notice'], 'renewal.pdf', { type: 'application/pdf' })] } });
    fireEvent.change(screen.getByLabelText('Provider confirmation file'), { target: { files: [new File(['confirm'], 'confirmation.pdf', { type: 'application/pdf' })] } });
    expect(notices).toEqual(['renewal.pdf']);
    expect(confirmations).toEqual(['confirmation.pdf']);
  });

  it('each of the four states passes axe at 375 px', async () => {
    Object.defineProperty(window, 'innerWidth', { value: 375, configurable: true });
    for (const state of ['loading', 'empty', 'error', 'ready'] as const) {
      const { container } = render(
        <SubscriptionsWorkspace state={state} data={state === 'ready' ? baseData : undefined} errorMessage="The workspace could not be read." />,
      );
      const results = await axe.run(container);
      expect(results.violations, `${state}: ${JSON.stringify(results.violations)}`).toEqual([]);
      cleanup();
    }
  });
});
