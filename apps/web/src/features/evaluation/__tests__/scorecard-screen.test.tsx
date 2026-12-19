// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import axe from 'axe-core';
import { afterEach, describe, expect, it } from 'vitest';
import type { Transport } from '../../../transport.js';
import { ScorecardScreen } from '../scorecard-screen.js';

afterEach(cleanup);

function envelope(data: unknown) {
  return { success: true, data, error: null, meta: {} };
}

function measure(overrides: Record<string, unknown> = {}) {
  return {
    key: 'prediction_first_choice',
    label: 'Prediction against first choice',
    rate: 0.625,
    rawCount: 40,
    effectiveCount: 32,
    interval: { lower: 0.43, upper: 0.79 },
    abstentions: 3,
    ...overrides,
  };
}

function scorecard(overrides: Record<string, unknown> = {}) {
  return {
    families: [
      {
        family: 'repair_or_replace',
        effectiveSealedJudgements: 32,
        measures: [measure()],
      },
    ],
    ...overrides,
  };
}

function scorecardTransport(data: unknown, options: { fail?: boolean; hang?: boolean } = {}) {
  const transport: Transport = {
    async get(path: string) {
      if (options.hang === true) return new Promise(() => {});
      if (options.fail === true) return { ok: false as const, error: 'network' };
      if (path === '/v1/scorecard') return { ok: true as const, value: envelope(data) };
      return { ok: true as const, value: envelope(null) };
    },
    async patch() {
      return { ok: true as const, value: envelope({}) };
    },
    async post() {
      return { ok: true as const, value: envelope({}) };
    },
    async put() {
      return { ok: true as const, value: envelope({}) };
    },
  };
  return transport;
}

async function expectAxeClean(container: HTMLElement) {
  const results = await axe.run(container);
  expect(results.violations, JSON.stringify(results.violations)).toEqual([]);
}

describe('Scorecard', () => {
  it('never shows a rate without its raw count, effective count and interval', async () => {
    const data = scorecard({
      families: [
        {
          family: 'repair_or_replace',
          effectiveSealedJudgements: 32,
          measures: [measure({ rate: 0.75, rawCount: null })],
        },
      ],
    });
    render(<ScorecardScreen transport={scorecardTransport(data)} />);

    expect(await screen.findByText('Prediction against first choice')).toBeTruthy();
    expect(screen.queryByText(/75\.0%|75%/)).toBeNull();
    expect(screen.getByText('Not available: counts missing.')).toBeTruthy();
  });

  it('shows every rate with raw count, effective count, interval and abstentions beside accuracy', async () => {
    render(<ScorecardScreen transport={scorecardTransport(scorecard())} />);

    expect(await screen.findByText('62.5%')).toBeTruthy();
    expect(screen.getByText('Raw count 40')).toBeTruthy();
    expect(screen.getByText('Effective count 32')).toBeTruthy();
    expect(screen.getByText('Interval 43.0%–79.0%')).toBeTruthy();
    expect(screen.getByText('Abstentions 3')).toBeTruthy();
  });

  it('reads insufficient history under 30 effective sealed judgements in a family', async () => {
    const data = scorecard({
      families: [
        {
          family: 'repair_or_replace',
          effectiveSealedJudgements: 12,
          measures: [measure()],
        },
      ],
    });
    render(<ScorecardScreen transport={scorecardTransport(data)} />);

    expect(await screen.findByText('The scorecard needs 30 effective sealed judgements in a family. This family has 12.')).toBeTruthy();
    expect(screen.getAllByText('insufficient history').length).toBeGreaterThan(0);
    expect(screen.queryByText('62.5%')).toBeNull();
  });

  it('has empty, loading, error and success states and each passes axe', async () => {
    const emptyRender = render(<ScorecardScreen transport={scorecardTransport({ families: [] })} />);
    expect(await screen.findByText('The scorecard needs 30 effective sealed judgements in a family. This family has 0.')).toBeTruthy();
    expect(screen.getByText('insufficient history')).toBeTruthy();
    await expectAxeClean(emptyRender.container);
    cleanup();

    const loadingRender = render(<ScorecardScreen transport={scorecardTransport(null, { hang: true })} />);
    expect(await screen.findByText('Loading scorecard')).toBeTruthy();
    await expectAxeClean(loadingRender.container);
    cleanup();

    const errorRender = render(<ScorecardScreen transport={scorecardTransport(null, { fail: true })} />);
    expect(await screen.findByText('Could not load the scorecard.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy();
    await expectAxeClean(errorRender.container);
    cleanup();

    const successRender = render(<ScorecardScreen transport={scorecardTransport(scorecard())} />);
    expect(await screen.findByText('Prediction against first choice')).toBeTruthy();
    await expectAxeClean(successRender.container);
  });

  it('the evaluation mode switch is on the scorecard screen and persists on this device', async () => {
    window.localStorage.clear();
    render(<ScorecardScreen transport={scorecardTransport(scorecard())} />);
    const toggle = await screen.findByRole('switch', { name: 'Evaluation mode' });
    expect(toggle.getAttribute('aria-checked')).toBe('false');
    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-checked')).toBe('true');
    expect(window.localStorage.getItem('lifeos.evaluationMode')).toBe('on');
  });
});
