// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import axe from 'axe-core';
import { afterEach, describe, expect, it } from 'vitest';
import type { Transport } from '../../../transport.js';
import { EvaluationMode } from '../evaluation-mode.js';

afterEach(cleanup);

function envelope(data: unknown) {
  return { success: true, data, error: null, meta: {} };
}

const EPISODE_ID = `ep_${'1'.repeat(26)}`;
const OPTIONS = [
  { id: 'repair', label: 'Repair', valid: true },
  { id: 'replace', label: 'Replace', valid: true },
  { id: 'wait', label: 'Wait', valid: true },
];

function evaluationTransport(options: { failPost?: boolean; hangPost?: boolean; envelopeFailPost?: boolean } = {}) {
  const posts: { path: string; body: unknown }[] = [];
  const transport: Transport = {
    async get() {
      return { ok: true as const, value: envelope(null) };
    },
    async patch() {
      return { ok: true as const, value: envelope({}) };
    },
    async post(path: string, body: unknown) {
      if (options.hangPost === true) return new Promise(() => {});
      posts.push({ path, body });
      if (options.failPost === true) return { ok: false as const, error: 'network' };
      if (options.envelopeFailPost === true) return { ok: true as const, value: { success: false, data: null, error: { code: 'VALIDATION_FAILED', message: 'bad', fields: {} }, meta: {} } };
      return { ok: true as const, value: envelope({ episode: {}, evaluation: { scored: true } }) };
    },
    async put() {
      return { ok: true as const, value: envelope({}) };
    },
  };
  return { transport, posts };
}

const OPINIONS = (
  <div>
    <h2>Mirror</h2>
    <p>Based on 4 of your past decisions.</p>
    <h2>Advisor</h2>
    <p>Repair keeps the plan intact.</p>
    <h2>Challenger</h2>
    <p>What changes if the part fails again?</p>
  </div>
);

async function expectAxeClean(container: HTMLElement) {
  const results = await axe.run(container);
  expect(results.violations, JSON.stringify(results.violations)).toEqual([]);
}

describe('Evaluation mode', () => {
  it('W02: a prediction revealed before the first choice earns no credit, and the screen says so', () => {
    const { transport } = evaluationTransport();
    render(
      <EvaluationMode
        transport={transport}
        episodeId={EPISODE_ID}
        options={OPTIONS}
        prediction={{ status: 'leaked', revealedBeforeChoice: true }}
        opinions={OPINIONS}
      />,
    );

    expect(screen.getByText('No credit: the prediction was shown before your choice.')).toBeTruthy();
    expect(screen.queryByText('Prediction revealed.')).toBeNull();
  });

  it('seals first, shows Decide next, and opens the three opinions only after the first choice is saved', async () => {
    const { transport, posts } = evaluationTransport();
    render(
      <EvaluationMode
        transport={transport}
        episodeId={EPISODE_ID}
        options={OPTIONS}
        prediction={{ status: 'sealed' }}
        opinions={OPINIONS}
      />,
    );

    expect(screen.getByText('A prediction is sealed. Choose first. The opinions appear after your first choice.')).toBeTruthy();
    expect(screen.getByRole('group', { name: 'First choice' })).toBeTruthy();
    expect(screen.getByText('Opinions are closed until your first choice is saved.')).toBeTruthy();
    expect(screen.queryByText('Based on 4 of your past decisions.')).toBeNull();

    fireEvent.click(screen.getByRole('radio', { name: 'Repair' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save first choice' }));

    await waitFor(() => expect(posts).toEqual([{ path: `/v1/decisions/${EPISODE_ID}/first-choice`, body: { firstChoice: 'repair' } }]));
    expect(await screen.findByText('Prediction revealed.')).toBeTruthy();
    expect(screen.getByText('Based on 4 of your past decisions.')).toBeTruthy();
    expect(screen.getByText('Repair keeps the plan intact.')).toBeTruthy();
    expect(screen.getByText('What changes if the part fails again?')).toBeTruthy();
  });

  it.each([
    ['skipped', 'Not scored: skipped.'],
    ['late', 'Not scored: late.'],
    ['leaked', 'Not scored: leaked.'],
  ] as const)('reports %s predictions separately', (status, text) => {
    const { transport } = evaluationTransport();
    render(<EvaluationMode transport={transport} episodeId={EPISODE_ID} options={OPTIONS} prediction={{ status }} opinions={OPINIONS} />);
    expect(screen.getByText(text)).toBeTruthy();
  });

  it('never makes the owner wait when no prediction was sealed', () => {
    const { transport } = evaluationTransport();
    render(<EvaluationMode transport={transport} episodeId={EPISODE_ID} options={OPTIONS} prediction={null} opinions={OPINIONS} />);
    expect(screen.getByText('Not scored: skipped.')).toBeTruthy();
    expect(screen.getByRole('group', { name: 'First choice' })).toBeTruthy();
  });

  it('does not open opinions when the first-choice response envelope fails', async () => {
    const failing = evaluationTransport({ envelopeFailPost: true });
    render(<EvaluationMode transport={failing.transport} episodeId={EPISODE_ID} options={OPTIONS} prediction={{ status: 'sealed' }} opinions={OPINIONS} />);
    fireEvent.click(screen.getByRole('radio', { name: 'Repair' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save first choice' }));

    expect(await screen.findByText('Could not save the first choice. Try again.')).toBeTruthy();
    expect(screen.getByText('Opinions are closed until your first choice is saved.')).toBeTruthy();
    expect(screen.queryByText('Prediction revealed.')).toBeNull();
  });

  it('empty, saving, error and success states are accessible', async () => {
    const empty = evaluationTransport();
    const emptyRender = render(<EvaluationMode transport={empty.transport} episodeId={EPISODE_ID} options={[]} prediction={{ status: 'sealed' }} opinions={OPINIONS} />);
    expect(screen.getByText('No option is ready. Add a quote or an offer first.')).toBeTruthy();
    await expectAxeClean(emptyRender.container);
    cleanup();

    const hanging = evaluationTransport({ hangPost: true });
    const savingRender = render(<EvaluationMode transport={hanging.transport} episodeId={EPISODE_ID} options={OPTIONS} prediction={{ status: 'sealed' }} opinions={OPINIONS} />);
    fireEvent.click(screen.getByRole('radio', { name: 'Repair' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save first choice' }));
    expect(await screen.findByRole('button', { name: 'Saving…' })).toHaveProperty('disabled', true);
    await expectAxeClean(savingRender.container);
    cleanup();

    const failing = evaluationTransport({ failPost: true });
    const errorRender = render(<EvaluationMode transport={failing.transport} episodeId={EPISODE_ID} options={OPTIONS} prediction={{ status: 'sealed' }} opinions={OPINIONS} />);
    fireEvent.click(screen.getByRole('radio', { name: 'Repair' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save first choice' }));
    expect(await screen.findByText('Could not save the first choice. Try again.')).toBeTruthy();
    await expectAxeClean(errorRender.container);
    cleanup();

    const success = evaluationTransport();
    const successRender = render(<EvaluationMode transport={success.transport} episodeId={EPISODE_ID} options={OPTIONS} prediction={{ status: 'sealed' }} opinions={OPINIONS} />);
    fireEvent.click(screen.getByRole('radio', { name: 'Replace' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save first choice' }));
    expect(await screen.findByText('Prediction revealed.')).toBeTruthy();
    await expectAxeClean(successRender.container);
  });
});
