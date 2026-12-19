// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import axe from 'axe-core';
import { afterEach, describe, expect, it } from 'vitest';
import { FamilyWorkspace, type FamilyData } from '../family-workspace.js';

afterEach(cleanup);

const INR = 'INR';
const money = (amountMinor: number) => ({ amountMinor, currency: INR });

const baseData: FamilyData = {
  monitor: { name: 'Household', lastImportAt: '2026-12-18', intervalDays: 7, nowIso: '2026-12-19T09:00:00Z' },
  viewer: { person: 'owner', canSeeAmounts: true, isChild: false },
  needs: [
    { id: 'need-fee', name: 'School fee', amount: money(400000), neededBy: '2026-12-31' },
  ],
  wants: [
    { id: 'want-game', name: 'Game console', amount: money(250000), neededBy: null },
  ],
  contributions: [
    { id: 'contrib-a', person: 'Asha', promised: money(500000), received: money(200000), verified: true },
    { id: 'contrib-b', person: 'Ravi', promised: money(300000), received: null, verified: false },
  ],
  visibility: [
    { person: 'Asha', canSeeAmounts: true, canSeeDetails: true },
    { person: 'Ravi', canSeeAmounts: false, canSeeDetails: false },
  ],
  shortlist: [
    { id: 'wish-1', member: 'Asha', item: 'School shoes', targetPrice: money(250000) },
    { id: 'wish-2', member: 'Ravi', item: 'Game console', targetPrice: money(250000) },
  ],
};

describe('Family workspace', () => {
  it('W16: promised and received money stay apart and only received money raises available funds', () => {
    render(<FamilyWorkspace state="ready" data={baseData} />);
    expect(screen.getByTestId('promised-total').textContent).toContain('8,000.00 INR');
    expect(screen.getByTestId('received-total').textContent).toContain('2,000.00 INR');
    expect(screen.getByTestId('available-funds').textContent).toContain('2,000.00 INR');
    expect(screen.getByTestId('available-funds').textContent).not.toContain('8,000.00 INR');
    expect(screen.getByText('Only received money raises the available figure.')).toBeTruthy();
  });

  it('unverified received money does not raise available funds', () => {
    const data: FamilyData = {
      ...baseData,
      contributions: [
        baseData.contributions[0]!,
        { ...baseData.contributions[1]!, received: money(300000), verified: false },
      ],
    };
    render(<FamilyWorkspace state="ready" data={data} />);
    expect(screen.getByTestId('received-total').textContent).toContain('5,000.00 INR');
    expect(screen.getByTestId('available-funds').textContent).toContain('2,000.00 INR');
    expect(screen.getByTestId('available-funds').textContent).not.toContain('5,000.00 INR');
  });

  it('shows needs against wants and the shopping shortlist', () => {
    render(<FamilyWorkspace state="ready" data={baseData} />);
    expect(screen.getByRole('heading', { name: 'Needs against wants' })).toBeTruthy();
    expect(screen.getByTestId('needs-list').textContent).toContain('School fee');
    expect(screen.getByTestId('wants-list').textContent).toContain('Game console');
    expect(screen.getByTestId('shopping-shortlist').textContent).toContain('School shoes');
  });

  it('per-person visibility hides amounts without permission', () => {
    const data: FamilyData = { ...baseData, viewer: { person: 'Ravi', canSeeAmounts: false, isChild: false } };
    render(<FamilyWorkspace state="ready" data={data} />);
    expect(screen.getAllByText('Amount hidden').length).toBeGreaterThan(0);
    expect(screen.getByTestId('promised-total').textContent).toContain('Amount hidden');
    expect(screen.getByTestId('received-total').textContent).toContain('Amount hidden');
    expect(screen.getByTestId('available-funds').textContent).toContain('Amount hidden');
    expect(screen.getByTestId('promised-total').textContent).not.toContain('8,000.00 INR');
    expect(screen.getByTestId('shopping-shortlist').textContent).not.toContain('2,500.00 INR');
    expect(screen.getByText('Only permitted details are shared.')).toBeTruthy();
  });

  it('a child profile has no financial control and no outside action', () => {
    const data: FamilyData = { ...baseData, viewer: { person: 'child', canSeeAmounts: false, isChild: true } };
    render(<FamilyWorkspace state="ready" data={data} />);
    expect(screen.getByText('A child profile has no financial control and no outside action.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Add contribution' })).toBeNull();
    expect(screen.queryByRole('button', { name: /checkout|purchase|send/i })).toBeNull();
    for (const checkbox of screen.getAllByRole('checkbox')) expect((checkbox as HTMLInputElement).disabled).toBe(true);
  });

  it('adds a contribution through the owner action callback', () => {
    const added: { person: string; promisedMinor: number }[] = [];
    render(<FamilyWorkspace state="ready" data={baseData} onAddContribution={(person, promisedMinor) => added.push({ person, promisedMinor })} />);
    fireEvent.change(screen.getByLabelText('Contribution person'), { target: { value: 'Asha' } });
    fireEvent.change(screen.getByLabelText('Promised amount in minor units'), { target: { value: '100000' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add contribution' }));
    expect(added).toEqual([{ person: 'Asha', promisedMinor: 100000 }]);
  });

  it('each of the four states passes axe at 375 px', async () => {
    Object.defineProperty(window, 'innerWidth', { value: 375, configurable: true });
    for (const state of ['loading', 'empty', 'error', 'ready'] as const) {
      const { container } = render(
        <FamilyWorkspace state={state} data={state === 'ready' ? baseData : undefined} errorMessage="The workspace could not be read." />,
      );
      const results = await axe.run(container);
      expect(results.violations, `${state}: ${JSON.stringify(results.violations)}`).toEqual([]);
      cleanup();
    }
  });
});
