// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import axe from 'axe-core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DecisionsScreen, type DecisionRecordView } from '../decisions-screen.js';

afterEach(cleanup);

const DECISION: DecisionRecordView = {
  id: 'decision-1',
  caseId: 'case-1',
  title: 'Repair or replace the washer',
  firstChoice: 'repair',
  finalChoice: 'replace',
  reason: 'The repair did not protect the trip.',
  expectedOutcome: 'Replacement installed before travel.',
  observedOutcome: null,
  reviewDate: '2026-12-19',
  isException: false,
};

async function expectAxeClean(container: HTMLElement) {
  const results = await axe.run(container);
  expect(results.violations, JSON.stringify(results.violations)).toEqual([]);
}

describe('Decisions screen', () => {
  it('keeps first choice and final choice in separate fields', async () => {
    render(<DecisionsScreen status="success" decisions={[DECISION]} />);
    expect((await screen.findByTestId('first-choice-decision-1')).textContent).toBe('Repair');
    expect(screen.getByTestId('final-choice-decision-1').textContent).toBe('Replace');
    expect(screen.getByTestId('first-choice-decision-1')).not.toBe(screen.getByTestId('final-choice-decision-1'));
  });

  it('shows each record as a card with a short title, not the whole first message (QA 0.1.0)', async () => {
    const long = { ...DECISION, title: 'Our washing machine stopped draining. The repair shop quoted 6500 to replace the drain pump.', finalChoice: 'wait' };
    render(<DecisionsScreen status="success" decisions={[long]} />);
    const heading = await screen.findByRole('heading', { level: 2 });
    expect(heading.textContent).toBe('Our washing machine stopped draining');
    expect(heading.closest('.lo-card')).not.toBeNull();
    expect(screen.getByTestId('final-choice-decision-1').textContent).toBe('Wait');
    expect(screen.getByLabelText('Outcome for Our washing machine stopped draining')).toBeTruthy();
  });

  it('records an outcome as Verified, Owner-reported or Unknown', async () => {
    const onRecordOutcome = vi.fn();
    render(<DecisionsScreen status="success" decisions={[DECISION]} onRecordOutcome={onRecordOutcome} />);
    expect(await screen.findByText('What happened? Record the outcome.')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Outcome for Repair or replace the washer'), { target: { value: 'Owner-reported' } });
    expect(onRecordOutcome).toHaveBeenCalledWith('decision-1', 'Owner-reported');
  });

  it('keeps the exception switch and review date as separate controls', async () => {
    const onExceptionChange = vi.fn();
    const onReviewDateChange = vi.fn();
    render(
      <DecisionsScreen
        status="success"
        decisions={[DECISION]}
        onExceptionChange={onExceptionChange}
        onReviewDateChange={onReviewDateChange}
      />,
    );
    fireEvent.click(await screen.findByRole('checkbox', { name: 'This was an exception' }));
    expect(onExceptionChange).toHaveBeenCalledWith('decision-1', true);
    fireEvent.change(screen.getByLabelText('Review date'), { target: { value: '2027-01-19' } });
    expect(onReviewDateChange).toHaveBeenCalledWith('decision-1', '2027-01-19');
  });


  it('asks for a due outcome using the owner local calendar date', () => {
    const originalTimezone = process.env.TZ;
    process.env.TZ = 'Asia/Kolkata';
    const now = vi.spyOn(Date, 'now').mockReturnValue(new Date('2026-12-19T20:30:00Z').getTime());
    try {
      render(<DecisionsScreen status="success" decisions={[{ ...DECISION, reviewDate: '2026-12-20' }]} />);
      expect(screen.getByText('What happened? Record the outcome.')).toBeTruthy();
    } finally {
      now.mockRestore();
      if (originalTimezone === undefined) delete process.env.TZ;
      else process.env.TZ = originalTimezone;
    }
  });

  it('empty, loading, error and success states are present and pass axe', async () => {
    const empty = render(<DecisionsScreen status="empty" />);
    expect(screen.getByText('No decisions yet. A saved decision appears here.')).toBeTruthy();
    await expectAxeClean(empty.container);
    cleanup();

    const loading = render(<DecisionsScreen status="loading" />);
    expect(screen.getByText('Loading decisions')).toBeTruthy();
    await expectAxeClean(loading.container);
    cleanup();

    const failed = render(<DecisionsScreen status="error" />);
    expect(screen.getByText('Could not load your decisions. Your data is still on this device.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy();
    await expectAxeClean(failed.container);
    cleanup();

    const success = render(<DecisionsScreen status="success" decisions={[DECISION]} />);
    await screen.findByText('Repair or replace the washer');
    await expectAxeClean(success.container);
  });
});
