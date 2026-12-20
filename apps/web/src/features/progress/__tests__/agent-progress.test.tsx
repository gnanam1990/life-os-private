// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { AgentProgress, type AgentProgressStep } from '../agent-progress.js';

afterEach(cleanup);

function step(overrides: Partial<AgentProgressStep> = {}): AgentProgressStep {
  return {
    id: 'step_lookup',
    step: 'Check the current public price',
    owner: 'price watch',
    source: 'Monid public listing lookup',
    checkedAt: '2026-12-19T11:30:00Z',
    cost: { amountMinor: 2, currency: 'USD' },
    status: 'done',
    blockedReason: null,
    safeRead: true,
    missingField: null,
    ...overrides,
  };
}

describe('agent progress', () => {
  it('shows only step, owner, source, checked time, cost and blocked reason; scratch work never renders', () => {
    const withScratch = {
      ...step({ status: 'blocked', blockedReason: 'model number is missing', missingField: 'model number' }),
      scratchWork: 'private chain-of-thought draft',
    };
    render(<AgentProgress steps={[withScratch as AgentProgressStep]} />);

    expect(screen.getByText('Check the current public price')).toBeTruthy();
    expect(screen.getByText('price watch')).toBeTruthy();
    expect(screen.getByText('Monid public listing lookup')).toBeTruthy();
    expect(screen.getByText('2026-12-19T11:30:00Z')).toBeTruthy();
    expect(screen.getByText('0.02 USD')).toBeTruthy();
    expect(screen.getByText('Blocked: model number is missing')).toBeTruthy();
    expect(screen.queryByText(/chain-of-thought|scratch/i)).toBeNull();
  });

  it('only a safe read can be retried', () => {
    const retries: string[] = [];
    render(
      <AgentProgress
        steps={[
          step({ id: 'safe', status: 'blocked', blockedReason: 'source timed out', safeRead: true }),
          step({
            id: 'write',
            step: 'Send the message',
            status: 'blocked',
            blockedReason: 'approval expired',
            safeRead: false,
          }),
        ]}
        onRetry={(s) => retries.push(s.id)}
      />,
    );

    const retryButtons = screen.getAllByRole('button', { name: 'Retry' });
    expect(retryButtons).toHaveLength(1);
    fireEvent.click(retryButtons[0]!);
    expect(retries).toEqual(['safe']);
  });

  it('a blocked step can offer Add the missing field', () => {
    const supplied: string[] = [];
    render(
      <AgentProgress
        steps={[
          step({ status: 'blocked', blockedReason: 'model number is missing', missingField: 'model number' }),
        ]}
        onSupplyMissingField={(s) => supplied.push(s.missingField ?? '')}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Add the missing field' }));
    expect(supplied).toEqual(['model number']);
  });

  it('an unknown state reads exactly and offers no retry', () => {
    render(<AgentProgress steps={[step({ status: 'unknown', safeRead: true })]} onRetry={() => {}} />);
    expect(screen.getByText('Result unknown. Checking by reference.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull();
  });

  it('empty, loading and error states read exactly', () => {
    render(<AgentProgress steps={[]} />);
    expect(screen.getByText('No work is in progress.')).toBeTruthy();
    cleanup();

    render(<AgentProgress loading={true} steps={[]} />);
    expect(screen.getByText('Loading progress')).toBeTruthy();
    cleanup();

    render(<AgentProgress error={true} steps={[]} onReload={() => {}} />);
    expect(screen.getByText('Could not load progress.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy();
  });
});

describe('agent progress phone layout', () => {
  it('uses one card per step instead of the desktop table', () => {
    const original = window.matchMedia;
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      value: () => ({
        matches: true,
        addEventListener: () => {},
        removeEventListener: () => {},
      }),
    });
    try {
      render(<AgentProgress steps={[step()]} />);
      expect(screen.getByTestId('progress-card-step_lookup')).toBeTruthy();
      expect(screen.queryByRole('table')).toBeNull();
    } finally {
      Object.defineProperty(window, 'matchMedia', { configurable: true, value: original });
    }
  });
});

// Video round: a long endpoint URL in the Step column ran over "local_model" in the Owner column,
// because the case tab's table styles keep header cells on one line. The step text now wraps
// anywhere and carries the full text as its title.
describe('agent progress with a long step', () => {
  it('wraps the step text and keeps the full text in a title', () => {
    const url = 'http://127.0.0.1:11434/v1/chat/completions?model=lifeos-screen&reasoning=none';
    render(<AgentProgress steps={[step({ step: url, owner: 'local_model' })]} />);
    const cell = screen.getByRole('rowheader', { name: url });
    expect(cell.getAttribute('title')).toBe(url);
    expect(cell.className).toContain('whitespace-normal');
    expect(cell.className).toContain('[overflow-wrap:anywhere]');
    expect(screen.getByText('local_model')).toBeTruthy();
  });
});
