// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import axe from 'axe-core';
import { afterEach, describe, expect, it } from 'vitest';
import { applyGeneratedMoves, PlannerScreen, type PlannerDay } from '../planner-screen.js';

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
