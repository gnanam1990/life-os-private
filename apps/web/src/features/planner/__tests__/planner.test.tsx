// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import axe from 'axe-core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { applyGeneratedMoves, PlannerScreen, type CheckInMove, type PlannerDay } from '../planner-screen.js';

afterEach(cleanup);

const DAYS: PlannerDay[] = [
  {
    id: 'day-flight',
    date: '2026-12-20',
    label: 'Flight day',
    locked: true,
    items: ['Flight north'],
    conflictMarkers: [],
  },
  {
    id: 'day-hotel',
    date: '2026-12-21',
    label: 'Hotel day',
    locked: false,
    items: ['Hotel check-in'],
    conflictMarkers: ['Conflicts with a school event'],
  },
];

async function expectAxeClean(container: HTMLElement) {
  const results = await axe.run(container);
  expect(results.violations, JSON.stringify(results.violations)).toEqual([]);
}

describe('planner generated placement rules', () => {
  it('a locked planner day stays put when a generated suggestion tries to move it', () => {
    const result = applyGeneratedMoves(DAYS, [{ dayId: 'day-flight', toDate: '2026-12-22', reason: 'generated' }]);
    expect(result.days.find((d) => d.id === 'day-flight')?.date).toBe('2026-12-20');
    expect(result.rejectedLockedIds).toEqual(['day-flight']);
    expect(DAYS.find((d) => d.id === 'day-flight')?.date).toBe('2026-12-20');
  });

  it('an unlocked day moves without mutating the input plan', () => {
    const result = applyGeneratedMoves(DAYS, [{ dayId: 'day-hotel', toDate: '2026-12-22', reason: 'generated' }]);
    expect(result.days.find((d) => d.id === 'day-hotel')?.date).toBe('2026-12-22');
    expect(DAYS.find((d) => d.id === 'day-hotel')?.date).toBe('2026-12-21');
  });

  it('the rendered planner marks the locked day and does not apply its suggested move', async () => {
    render(
      <PlannerScreen
        status="success"
        days={DAYS}
        generatedMoves={[{ dayId: 'day-flight', toDate: '2026-12-22', reason: 'generated' }]}
        changeHistory={['Plan created']}
      />,
    );
    const card = await screen.findByTestId('planner-day-day-flight');
    expect(card.textContent).toContain('2026-12-20');
    expect(card.textContent).toContain('Locked');
    expect(screen.getByText('A locked day was not moved by a suggestion.')).toBeTruthy();
  });


  it('the standard fallback keeps available planner days visible', () => {
    render(<PlannerScreen status="error" days={DAYS} changeHistory={['Plan created']} />);
    expect(screen.getByText('Standard view')).toBeTruthy();
    expect(screen.getByTestId('planner-day-day-flight').textContent).toContain('Flight day');
    expect(screen.getByText('Plan created')).toBeTruthy();
  });
});

describe('Planner screen states and accessibility', () => {
  it('empty, loading, error and success states are present and pass axe', async () => {
    const empty = render(<PlannerScreen status="empty" />);
    expect(screen.getByText('No plan yet. Add dates to a case to start one.')).toBeTruthy();
    await expectAxeClean(empty.container);
    cleanup();

    const loading = render(<PlannerScreen status="loading" />);
    expect(screen.getByText('Loading planner')).toBeTruthy();
    await expectAxeClean(loading.container);
    cleanup();

    const failed = render(<PlannerScreen status="error" />);
    expect(screen.getByText('Standard view')).toBeTruthy();
    await expectAxeClean(failed.container);
    cleanup();

    const success = render(<PlannerScreen status="success" days={DAYS} changeHistory={['Plan created']} />);
    await screen.findByTestId('planner-day-day-flight');
    expect(screen.getByText('Conflicts with a school event')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Move Flight day earlier' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Move Flight day later' })).toBeTruthy();
    await expectAxeClean(success.container);
  });
});

// A day as the Plans route sends it: the label is the date, one item is a check-in that can move.
const SERVER_DAY: PlannerDay = {
  id: 'day_2027-01-20',
  date: '2027-01-20',
  label: '2027-01-20',
  locked: false,
  items: ['Check-in: Fridge repair', 'Repair quote ends: Fridge repair'],
  checkIns: [{ decisionId: 'dec_1', revision: 3, text: 'Check-in: Fridge repair' }],
  conflictMarkers: [],
};

describe('moving a planner day', () => {
  it('the preview lists each item with its old and new date', () => {
    render(<PlannerScreen status="success" days={[SERVER_DAY]} onSaveMoves={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Move 2027-01-20 later' }));
    const preview = screen.getByRole('region', { name: 'Move preview' });
    expect(preview.textContent).toContain('Check-in: Fridge repair: 2027-01-20 -> 2027-01-21');
    expect(preview.textContent).toContain('Repair quote ends: Fridge repair: stays on 2027-01-20');
  });

  it('Apply saves each check-in move and the header and buttons then show the new date', async () => {
    const onSaveMoves = vi.fn(async (_moves: readonly CheckInMove[]) => ({ ok: true as const }));
    render(<PlannerScreen status="success" days={[SERVER_DAY]} onSaveMoves={onSaveMoves} />);
    fireEvent.click(screen.getByRole('button', { name: 'Move 2027-01-20 later' }));
    fireEvent.click(screen.getByRole('button', { name: 'Apply' }));
    await waitFor(() => expect(screen.queryByRole('region', { name: 'Move preview' })).toBeNull());
    expect(onSaveMoves).toHaveBeenCalledWith([{ decisionId: 'dec_1', revision: 3, fromDate: '2027-01-20', toDate: '2027-01-21' }]);
    const card = screen.getByTestId('planner-day-day_2027-01-20');
    expect(card.querySelector('h2')?.textContent).toBe('2027-01-21');
    expect(screen.getByRole('button', { name: 'Move 2027-01-21 later' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Move 2027-01-20 later' })).toBeNull();
    expect(screen.getByRole('region', { name: 'Change history' }).textContent).toContain('Check-in moved from 2027-01-20 to 2027-01-21');
  });

  it('a failed save shows the reason and keeps the preview and the old date', async () => {
    const onSaveMoves = vi.fn(async () => ({ ok: false as const, message: 'Someone changed this first. Reload and try again.' }));
    render(<PlannerScreen status="success" days={[SERVER_DAY]} onSaveMoves={onSaveMoves} />);
    fireEvent.click(screen.getByRole('button', { name: 'Move 2027-01-20 earlier' }));
    fireEvent.click(screen.getByRole('button', { name: 'Apply' }));
    expect((await screen.findByRole('alert')).textContent).toContain('Someone changed this first');
    expect(screen.getByRole('region', { name: 'Move preview' })).toBeTruthy();
    expect(screen.getByTestId('planner-day-day_2027-01-20').querySelector('h2')?.textContent).toBe('2027-01-20');
  });

  it('a day with only fixed deadlines cannot be applied', () => {
    const fixed: PlannerDay = { ...SERVER_DAY, items: ['Repair quote ends: Fridge repair'], checkIns: [] };
    const onSaveMoves = vi.fn();
    render(<PlannerScreen status="success" days={[fixed]} onSaveMoves={onSaveMoves} />);
    fireEvent.click(screen.getByRole('button', { name: 'Move 2027-01-20 later' }));
    expect(screen.getByText('Nothing on this day can move: its dates are fixed deadlines.')).toBeTruthy();
    expect((screen.getByRole('button', { name: 'Apply' }) as HTMLButtonElement).disabled).toBe(true);
    expect(onSaveMoves).not.toHaveBeenCalled();
  });
});
